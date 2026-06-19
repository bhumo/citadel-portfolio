"use client"

import { useRef, useMemo, useState, useEffect, Suspense } from "react"
import type { MutableRefObject } from "react"
import { Canvas, useFrame, useThree, useLoader } from "@react-three/fiber"
import {
  KeyboardControls,
  useKeyboardControls,
} from "@react-three/drei"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { VRMLoaderPlugin, type VRM } from "@pixiv/three-vrm"
import type { KeyboardControlsEntry } from "@react-three/drei"
import * as THREE from "three"
import { CompanionBot3D, pushPlayerPos, getZoneId } from "./Companion"
import { SkillCard } from "./SkillCard"
import { InfoPanel } from "./InfoPanel"
import { Compass } from "./Compass"
import { Portal, tickCameraShake, cameraShake } from "./Portal"
import { ZoneNPCs } from "./ZoneNPC"
import { ZoneParticles } from "./ZoneParticles"
import { NorthCodeTerminals } from "./CodeTerminal"

// ---------------------------------------------------------------------------
// Shared geometry — module-level, one GPU allocation shared by all instances
// ---------------------------------------------------------------------------
const PILLAR_GEO = new THREE.CylinderGeometry(0.6, 0.6, 3, 6)
const EDGES_GEO  = new THREE.EdgesGeometry(PILLAR_GEO)
const RING_GEO   = new THREE.RingGeometry(0.9, 1.7, 48)

const RIPPLE_RADIUS = 4.5
const LIFT_AMOUNT   = 0.7
const LERP_FACTOR   = 0.09

// Zone boundary constants — match Companion.tsx zone tests exactly
const Z_NORTH =  -4.5
const Z_SOUTH =   4.5
const X_EAST  =   7.0
const X_WEST  =  -7.0

// ---------------------------------------------------------------------------
// Mouse joystick — module-level so Avatar's useFrame can read it zero-alloc.
// The container registers pointer events; Avatar blends this with keyboard.
// ---------------------------------------------------------------------------
const MOUSE_FULL = 90          // px of drag = full speed (1.0)
const mouse = {
  down:   false,
  startX: 0,
  startY: 0,
  dx:     0,   // –1…1  left/right
  dz:     0,   // –1…1  forward/back  (+1 = backward)
}

// ---------------------------------------------------------------------------
// Zone helpers
// ---------------------------------------------------------------------------
function getZoneEdgeColor(x: number, z: number): string {
  if (z < Z_NORTH) return "#8b5cf6"   // north — purple  (Experience)
  if (z > Z_SOUTH) return "#f97316"   // south — orange  (Projects)
  if (x > X_EAST)  return "#22c55e"   // east  — green   (Contact)
  if (x < X_WEST)  return "#eab308"   // west  — yellow  (Education)
  return "#00ffff"                     // center — cyan
}

function getZoneBodyColor(x: number, z: number): string {
  if (z < Z_NORTH) return "#160d2e"
  if (z > Z_SOUTH) return "#1f1008"
  if (x > X_EAST)  return "#081a0e"
  if (x < X_WEST)  return "#1a1a06"
  return "#1e293b"
}

// ---------------------------------------------------------------------------
// Keyboard map
// ---------------------------------------------------------------------------
const enum Controls {
  Forward  = "forward",
  Backward = "backward",
  Left     = "left",
  Right    = "right",
}

const KEY_MAP: KeyboardControlsEntry<Controls>[] = [
  { name: Controls.Forward,  keys: ["ArrowUp",    "KeyW"] },
  { name: Controls.Backward, keys: ["ArrowDown",  "KeyS"] },
  { name: Controls.Left,     keys: ["ArrowLeft",  "KeyA"] },
  { name: Controls.Right,    keys: ["ArrowRight", "KeyD"] },
]

// ---------------------------------------------------------------------------
// Grid — 14 × 8 = 112 staggered hex pillars
// ---------------------------------------------------------------------------
function buildHexGrid(): [number, number, number][] {
  const positions: [number, number, number][] = []
  const cols = 14, rows = 8
  const spacingX = 1.7, spacingZ = 1.5
  const originX = ((cols - 1) * spacingX) / 2
  const originZ = ((rows - 1) * spacingZ) / 2

  for (let r = 0; r < rows; r++) {
    const xOff = r % 2 === 1 ? spacingX / 2 : 0
    for (let c = 0; c < cols; c++) {
      positions.push([
        c * spacingX + xOff - originX,
        -1.5,
        r * spacingZ - originZ,
      ])
    }
  }
  return positions
}

// ---------------------------------------------------------------------------
// HexPillar — zone-colored, animated hex column
// ---------------------------------------------------------------------------
type HexPillarProps = {
  basePos: [number, number, number]
  playerPos: MutableRefObject<THREE.Vector3>
}

function HexPillar({ basePos, playerPos }: HexPillarProps) {
  const groupRef = useRef<THREE.Group>(null)
  const yLift    = useRef(0)
  const edgeColor = getZoneEdgeColor(basePos[0], basePos[2])
  const bodyColor = getZoneBodyColor(basePos[0], basePos[2])

  useFrame(() => {
    const group = groupRef.current
    if (!group) return
    const dx   = playerPos.current.x - basePos[0]
    const dz   = playerPos.current.z - basePos[2]
    const dist = Math.sqrt(dx * dx + dz * dz)
    const target = dist < RIPPLE_RADIUS
      ? LIFT_AMOUNT * Math.pow(1 - dist / RIPPLE_RADIUS, 2)
      : 0
    yLift.current    = THREE.MathUtils.lerp(yLift.current, target, LERP_FACTOR)
    group.position.y = basePos[1] + yLift.current
  })

  return (
    <group ref={groupRef} position={basePos}>
      <mesh geometry={PILLAR_GEO}>
        <meshStandardMaterial color={bodyColor} roughness={0.7} metalness={0.3} />
      </mesh>
      <lineSegments geometry={EDGES_GEO}>
        <lineBasicMaterial color={edgeColor} />
      </lineSegments>
    </group>
  )
}

// ---------------------------------------------------------------------------
// NeuralConnections — glowing lines between nearby lifted pillars
// Creates a "neural network firing" visual as you walk across the grid.
// ---------------------------------------------------------------------------
const MAX_CONN = 250
const _connArr = new Float32Array(MAX_CONN * 6)  // pre-allocated, zero-copy update

function NeuralConnections({
  playerPos,
  pillars,
}: {
  playerPos: MutableRefObject<THREE.Vector3>
  pillars: [number, number, number][]
}) {
  const lsRef = useRef<THREE.LineSegments>(null)

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_CONN * 6), 3))
    return g
  }, [])

  useFrame(() => {
    const ls = lsRef.current
    if (!ls) return

    const pp   = playerPos.current
    const attr = geo.attributes.position as THREE.BufferAttribute
    const arr  = attr.array as Float32Array
    let count  = 0

    // collect pillars inside ripple zone
    const active: [number, number, number][] = []
    for (const p of pillars) {
      const dx = pp.x - p[0], dz = pp.z - p[2]
      if (dx * dx + dz * dz < RIPPLE_RADIUS * RIPPLE_RADIUS) active.push(p)
    }

    // connect pairs that are less than ~2.5 world-units apart (hex neighbors)
    loop: for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        if (count >= MAX_CONN) break loop
        const a = active[i], b = active[j]
        const ddx = a[0] - b[0], ddz = a[2] - b[2]
        if (ddx * ddx + ddz * ddz > 7.5) continue
        const base = count * 6
        arr[base]     = a[0]; arr[base + 1] = a[1] + 1.7; arr[base + 2] = a[2]
        arr[base + 3] = b[0]; arr[base + 4] = b[1] + 1.7; arr[base + 5] = b[2]
        count++
      }
    }

    arr.fill(0, count * 6, MAX_CONN * 6)
    attr.needsUpdate = true
    geo.setDrawRange(0, count * 2)

    // tint lines to the current zone's color
    const ec = getZoneEdgeColor(pp.x, pp.z)
    ;(ls.material as THREE.LineBasicMaterial).color.set(ec)
  })

  return (
    <lineSegments ref={lsRef} geometry={geo}>
      <lineBasicMaterial color="#00ffff" transparent opacity={0.45} />
    </lineSegments>
  )
}

// ---------------------------------------------------------------------------
// Avatar — GLB model, WASD movement, directional rotation, glow ring
// ---------------------------------------------------------------------------
const AVATAR_SPEED = 5

type CharRefs = {
  pos: MutableRefObject<THREE.Vector3>
  yaw: MutableRefObject<number>
}

function Avatar({ pos, yaw }: CharRefs) {
  const gltf = useLoader(GLTFLoader, "/models/AvatarSample_B.vrm", (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser))
  })

  const vrm         = gltf.userData.vrm as VRM
  const vrmRef      = useRef<VRM | null>(null)
  vrmRef.current    = vrm

  const groupRef    = useRef<THREE.Group>(null)
  const ringRef     = useRef<THREE.Mesh>(null)
  const walkBlend   = useRef(0)
  const [, getKeys] = useKeyboardControls<Controls>()

  useFrame(({ clock }, delta) => {
    const group = groupRef.current
    if (!group) return

    // ── Movement ─────────────────────────────────────────────────────────────
    const { forward, backward, left, right } = getKeys()
    let dx = 0, dz = 0
    if (forward)  dz -= 1
    if (backward) dz += 1
    if (left)     dx -= 1
    if (right)    dx += 1
    if (mouse.down) { dx += mouse.dx; dz += mouse.dz }

    const len = Math.sqrt(dx * dx + dz * dz)
    let speed = 0
    if (len > 0.04) {
      speed = Math.min(len, 1)
      const nx = dx / len, nz = dz / len
      pos.current.x += nx * speed * AVATAR_SPEED * delta
      pos.current.z += nz * speed * AVATAR_SPEED * delta
      yaw.current    = Math.atan2(nx, nz)
    }

    group.position.copy(pos.current)

    let diff = yaw.current - group.rotation.y
    if (diff >  Math.PI) diff -= Math.PI * 2
    if (diff < -Math.PI) diff += Math.PI * 2
    group.rotation.y += diff * 0.12

    pushPlayerPos(pos.current.x, pos.current.z)

    // ── Walk/idle blend ───────────────────────────────────────────────────────
    walkBlend.current = THREE.MathUtils.lerp(
      walkBlend.current, speed > 0.04 ? 1 : 0, delta * 6,
    )

    // ── Procedural bone animation ─────────────────────────────────────────────
    const v = vrmRef.current
    if (v) {
      const t     = clock.getElapsedTime()
      const w     = walkBlend.current
      const phase = t * 2.5 * Math.PI * 2   // 2.5 strides/sec

      // Hips: vertical bob + lateral sway
      const hips = v.humanoid.getNormalizedBoneNode("hips")
      if (hips) {
        hips.position.y = Math.abs(Math.sin(phase)) * 0.04 * w
        hips.rotation.z = Math.sin(phase) * 0.04 * w
      }

      // Upper legs: opposing swing
      const lul = v.humanoid.getNormalizedBoneNode("leftUpperLeg")
      const rul = v.humanoid.getNormalizedBoneNode("rightUpperLeg")
      if (lul) lul.rotation.x = Math.sin(phase)           * 0.6 * w
      if (rul) rul.rotation.x = Math.sin(phase + Math.PI) * 0.6 * w

      // Lower legs: knee bends on back-swing only
      const lll = v.humanoid.getNormalizedBoneNode("leftLowerLeg")
      const rll = v.humanoid.getNormalizedBoneNode("rightLowerLeg")
      if (lll) lll.rotation.x = Math.max(0, -Math.sin(phase))           * 0.5 * w
      if (rll) rll.rotation.x = Math.max(0, -Math.sin(phase + Math.PI)) * 0.5 * w

      // Arms: opposite phase to legs
      const lua = v.humanoid.getNormalizedBoneNode("leftUpperArm")
      const rua = v.humanoid.getNormalizedBoneNode("rightUpperArm")
      if (lua) {
        lua.rotation.x = Math.sin(phase + Math.PI) * 0.35 * w
        lua.rotation.z = -0.3   // slightly below T-pose horizontal
      }
      if (rua) {
        rua.rotation.x = Math.sin(phase) * 0.35 * w
        rua.rotation.z = -0.3
      }

      // Idle breathing: spine + chest
      const spine   = v.humanoid.getNormalizedBoneNode("spine")
      const chest   = v.humanoid.getNormalizedBoneNode("chest")
      const breathe = Math.sin(t * 0.8) * 0.015
      if (spine) spine.rotation.x = breathe * (1 - w * 0.7)
      if (chest) chest.rotation.x = 0.02 + breathe * (1 - w * 0.7)

      // Spring bones: hair / cloth physics
      v.update(delta)
    }

    // ── Ground ring pulse ─────────────────────────────────────────────────────
    if (ringRef.current) {
      const t    = clock.getElapsedTime()
      const beat = 0.88 + Math.sin(t * 3.5) * 0.12
      ringRef.current.scale.set(beat, beat, beat)
      ;(ringRef.current.material as THREE.MeshBasicMaterial).opacity =
        0.18 + Math.sin(t * 3.5) * 0.1
    }
  })

  return (
    <group ref={groupRef}>
      {vrm && (
        <group scale={1.6}>
          <primitive object={vrm.scene} />
        </group>
      )}

      <mesh
        ref={ringRef}
        geometry={RING_GEO}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.04, 0]}
      >
        <meshBasicMaterial color="#00ffff" transparent opacity={0.22} side={THREE.DoubleSide} />
      </mesh>

      <pointLight color="#00ffff" intensity={5} distance={6} decay={2} />
      <pointLight color="#ffffff" intensity={2} distance={4} decay={2} position={[0, 2, 0]} />
    </group>
  )
}

// ---------------------------------------------------------------------------
// FollowCamera — smooth third-person: 6 behind, 5 above, camera shake support
// ---------------------------------------------------------------------------
const _camTarget  = new THREE.Vector3()
const _lookTarget = new THREE.Vector3()

function FollowCamera({ pos, yaw }: CharRefs) {
  useFrame(({ camera }, dt) => {
    tickCameraShake(dt)

    _camTarget.set(
      pos.current.x - Math.sin(yaw.current) * 4,
      pos.current.y + 2.4,
      pos.current.z - Math.cos(yaw.current) * 4,
    )

    // cameraShake is a live ES module export — reads the current decayed value
    const shake = cameraShake
    if (shake > 0.001) {
      _camTarget.x += (Math.random() - 0.5) * shake * 0.55
      _camTarget.y += (Math.random() - 0.5) * shake * 0.3
      _camTarget.z += (Math.random() - 0.5) * shake * 0.55
    }

    camera.position.lerp(_camTarget, 0.08)
    // look at upper chest / face level of the scaled avatar
    _lookTarget.set(pos.current.x, pos.current.y + 0.8, pos.current.z)
    camera.lookAt(_lookTarget)
  })
  return null
}

// ---------------------------------------------------------------------------
// ZoneEnvironment — smoothly lerps scene bg, fog, and ambient light
// per zone so each section of the portfolio has its own visual identity
// ---------------------------------------------------------------------------
const ENV = {
  center: { bg: "#010206", fog: "#010206", density: 0.055, ambient: 0.15 },
  north:  { bg: "#060012", fog: "#060012", density: 0.062, ambient: 0.12 }, // purple nebula
  south:  { bg: "#140400", fog: "#140400", density: 0.065, ambient: 0.12 }, // dark ember
  east:   { bg: "#001308", fog: "#001308", density: 0.060, ambient: 0.12 }, // matrix green
  west:   { bg: "#110d00", fog: "#110d00", density: 0.060, ambient: 0.12 }, // amber void
  far:    { bg: "#020202", fog: "#020202", density: 0.090, ambient: 0.05 }, // deep void
} as const

const _bgTarget  = new THREE.Color()
const _fogTarget = new THREE.Color()

function ZoneEnvironment() {
  const { scene } = useThree()
  const ambRef    = useRef<THREE.AmbientLight>(null)

  useFrame(() => {
    // Lazy-init scene props on first frame (safe: useFrame never runs during SSG)
    if (!(scene.background instanceof THREE.Color)) {
      scene.background = new THREE.Color(ENV.center.bg)
    }
    if (!(scene.fog instanceof THREE.FogExp2)) {
      scene.fog = new THREE.FogExp2(ENV.center.fog, ENV.center.density)
    }

    const z   = getZoneId() as keyof typeof ENV
    const env = ENV[z] ?? ENV.center
    _bgTarget.set(env.bg)
    _fogTarget.set(env.fog)

    if (scene.background instanceof THREE.Color) scene.background.lerp(_bgTarget, 0.028)
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(_fogTarget, 0.028)
      scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, env.density, 0.028)
    }
    if (ambRef.current) {
      ambRef.current.intensity = THREE.MathUtils.lerp(ambRef.current.intensity, env.ambient, 0.028)
    }
  })

  return <ambientLight ref={ambRef} intensity={0.15} />
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------
function Scene() {
  const charPos = useRef(new THREE.Vector3(0, 0.4, 0))
  const charYaw = useRef(0)
  const pillars = useMemo(buildHexGrid, [])

  return (
    <>
      {/* Dynamic zone environment — bg/fog/ambient all lerp per zone */}
      <ZoneEnvironment />

      <pointLight position={[0, 8, 0]}  intensity={3}   color="#00ffff" distance={20} decay={2} />
      <pointLight position={[0, -5, 0]} intensity={1.2} color="#0033ff" distance={14} decay={2} />

      {/* Zone accent lights — positioned near each portal */}
      <pointLight position={[0,  3, -10]} intensity={2.5} color="#8b5cf6" distance={12} decay={2} />
      <pointLight position={[0,  3,  10]} intensity={2.5} color="#f97316" distance={12} decay={2} />
      <pointLight position={[12, 3,   0]} intensity={2.5} color="#22c55e" distance={12} decay={2} />
      <pointLight position={[-12,3,   0]} intensity={2.5} color="#eab308" distance={12} decay={2} />

      {/* Avatar writes pos/yaw — mount first */}
      <Avatar pos={charPos} yaw={charYaw} />

      {/* Camera — registered after Avatar */}
      <FollowCamera pos={charPos} yaw={charYaw} />

      {/* Companion — registered after camera */}
      <CompanionBot3D charPos={charPos} charYaw={charYaw} />

      {/* Glowing portal rings — deep in each zone so player must walk toward them */}
      <Portal position={[0,   1.6, -10]} color="#8b5cf6" axis="z" charPos={charPos} />
      <Portal position={[0,   1.6,  10]} color="#f97316" axis="z" charPos={charPos} />
      <Portal position={[ 12, 1.6,   0]} color="#22c55e" axis="x" charPos={charPos} />
      <Portal position={[-12, 1.6,   0]} color="#eab308" axis="x" charPos={charPos} />

      {/* Code terminals flanking the Experience zone entrance */}
      <NorthCodeTerminals />

      {/* NPC guardian characters beside each portal */}
      <ZoneNPCs charPos={charPos} />

      {/* Zone-specific particle atmospheres */}
      <ZoneParticles />

      {/* Neural connection lines between nearby lifted pillars */}
      <NeuralConnections playerPos={charPos} pillars={pillars} />

      {/* Hex pillars — registered last (read charPos) */}
      {pillars.map((p, i) => (
        <HexPillar key={i} basePos={p} playerPos={charPos} />
      ))}
    </>
  )
}

// VRM loaded via useLoader — no separate preload needed

// ---------------------------------------------------------------------------
// LoadingScreen — shown until the 3D scene is ready
// ---------------------------------------------------------------------------
function LoadingScreen() {
  const [dots, setDots] = useState(1)
  useEffect(() => {
    const id = setInterval(() => setDots((d) => (d % 3) + 1), 420)
    return () => clearInterval(id)
  }, [])
  return (
    <div
      className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black"
      aria-live="polite"
    >
      {/* Pulsing hex ring */}
      <div className="relative mb-10 flex h-24 w-24 items-center justify-center">
        <div
          className="absolute inset-0 animate-ping rounded-full opacity-20"
          style={{ background: "radial-gradient(circle, #00ffff 0%, transparent 70%)" }}
        />
        <svg viewBox="0 0 64 64" className="h-20 w-20" aria-hidden>
          <polygon
            points="32,4 58,18 58,46 32,60 6,46 6,18"
            fill="none"
            stroke="#00ffff"
            strokeWidth="1.5"
            opacity="0.7"
          />
          <polygon
            points="32,13 51,23.5 51,40.5 32,51 13,40.5 13,23.5"
            fill="none"
            stroke="#00ffff"
            strokeWidth="0.75"
            opacity="0.35"
          />
        </svg>
        <span className="absolute font-mono text-[10px] uppercase tracking-[0.3em] text-neon opacity-80">
          BG
        </span>
      </div>

      <p className="font-mono text-sm uppercase tracking-[0.4em] text-neon">
        Initializing{".".repeat(dots)}
      </p>
      <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.3em] text-neon/40">
        Loading world assets
      </p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// ControlsHint — dismissible WASD tutorial, auto-hides after first move
// ---------------------------------------------------------------------------
function ControlsHint() {
  const [visible, setVisible] = useState(true)
  const [fading,  setFading]  = useState(false)
  const [, getKeys] = useKeyboardControls<Controls>()

  useEffect(() => {
    if (!visible) return
    let dismissed = false

    const dismiss = () => {
      if (dismissed) return
      dismissed = true
      setFading(true)
      setTimeout(() => setVisible(false), 600)
    }

    // Keyboard movement
    const id = setInterval(() => {
      const k = getKeys()
      if (k.forward || k.backward || k.left || k.right) dismiss()
    }, 80)

    // Mouse drag
    const onMove = () => { if (mouse.down) dismiss() }
    window.addEventListener("pointermove", onMove)

    return () => {
      clearInterval(id)
      window.removeEventListener("pointermove", onMove)
    }
  }, [visible, getKeys])

  if (!visible) return null

  return (
    <div
      className="absolute bottom-5 left-5 z-20 pointer-events-none"
      style={{ transition: "opacity 0.6s", opacity: fading ? 0 : 1 }}
      aria-label="Controls hint"
    >
      <div
        className="clip-hud border border-neon/40 bg-black/75 px-5 py-4 backdrop-blur-md"
        style={{ boxShadow: "0 0 24px -6px #00ffff" }}
      >
        <div className="flex items-start gap-8">
          {/* Keyboard */}
          <div className="flex flex-col items-center gap-2">
            <Key label="W" />
            <div className="flex gap-1.5">
              <Key label="A" /><Key label="S" /><Key label="D" />
            </div>
            <p className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-neon/50">
              keyboard
            </p>
          </div>

          {/* Divider */}
          <div className="self-stretch w-px bg-neon/15 mx-1" />

          {/* Mouse */}
          <div className="flex flex-col items-center gap-2">
            {/* Mouse icon */}
            <svg
              width="22" height="34" viewBox="0 0 22 34"
              fill="none" className="opacity-80"
            >
              <rect x="1" y="1" width="20" height="32" rx="10" stroke="#00ffff" strokeWidth="1.5"/>
              <line x1="11" y1="1" x2="11" y2="13" stroke="#00ffff" strokeWidth="1.5"/>
              <circle cx="11" cy="19" r="2.5" fill="#00ffff" className="animate-pulse"/>
            </svg>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-neon/50">
              click + drag
            </p>
          </div>
        </div>

        <p className="mt-4 text-center font-mono text-[9px] uppercase tracking-[0.25em] text-neon/35">
          walk into portals to unlock sections
        </p>
      </div>
    </div>
  )
}

function Key({ label }: { label: string }) {
  return (
    <div
      className="flex h-7 w-7 items-center justify-center border border-neon/50 bg-neon/10 font-mono text-xs font-bold text-neon"
      style={{ boxShadow: "0 2px 0 #00ffff44, inset 0 1px 0 #00ffff22" }}
    >
      {label}
    </div>
  )
}

// ---------------------------------------------------------------------------
// SceneLoader — suspense boundary inside Canvas so loading state is clean
// ---------------------------------------------------------------------------
function SceneLoader() {
  return (
    <Suspense fallback={null}>
      <Scene />
    </Suspense>
  )
}

// ---------------------------------------------------------------------------
// PortfolioCanvas
// ---------------------------------------------------------------------------
export default function PortfolioCanvas() {
  const [sceneReady, setSceneReady] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Register mouse / touch events on the 3D container so UI panels are unaffected
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const onDown = (e: PointerEvent) => {
      // Ignore clicks that land on HUD panels (they have pointer-events-auto)
      if ((e.target as HTMLElement).closest("[data-hud]")) return
      mouse.down   = true
      mouse.startX = e.clientX
      mouse.startY = e.clientY
      mouse.dx     = 0
      mouse.dz     = 0
    }
    const onMove = (e: PointerEvent) => {
      if (!mouse.down) return
      const rawX = e.clientX - mouse.startX
      const rawY = e.clientY - mouse.startY
      mouse.dx   = Math.max(-1, Math.min(1, rawX / MOUSE_FULL))
      mouse.dz   = Math.max(-1, Math.min(1, rawY / MOUSE_FULL))
    }
    const onUp = () => {
      mouse.down = false
      mouse.dx   = 0
      mouse.dz   = 0
    }

    el.addEventListener("pointerdown", onDown)
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup",   onUp)
    window.addEventListener("pointercancel", onUp)

    return () => {
      el.removeEventListener("pointerdown", onDown)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup",   onUp)
      window.removeEventListener("pointercancel", onUp)
    }
  }, [])

  return (
    <KeyboardControls map={KEY_MAP}>
      <div
        ref={containerRef}
        className="relative overflow-hidden"
        style={{ width: "100vw", height: "100svh" }}
      >

        {!sceneReady && <LoadingScreen />}

        <Canvas
          camera={{ position: [0, 5, 12], fov: 60 }}
          style={{ width: "100%", height: "100%", display: "block" }}
          onCreated={() => {
            // GLB preload + R3F context ready — fade out loader
            setTimeout(() => setSceneReady(true), 400)
          }}
        >
          <SceneLoader />
        </Canvas>

        {sceneReady && (
          <>
            {/* Zone content — opens on zone entry */}
            <div data-hud><InfoPanel /></div>

            {/* Skills profile — right-side toggle */}
            <div data-hud><SkillCard /></div>

            {/* Minimap compass — bottom center */}
            <div data-hud><Compass /></div>

            {/* Controls hint — auto-hides on first movement */}
            <ControlsHint />
          </>
        )}
      </div>
    </KeyboardControls>
  )
}
