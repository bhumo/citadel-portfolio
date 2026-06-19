"use client"

import { useRef, useState, useEffect } from "react"
import type { MutableRefObject } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

// ---------------------------------------------------------------------------
// Shared geometry — module-level, one GPU upload for all instances
// ---------------------------------------------------------------------------
const BODY_GEO  = new THREE.BoxGeometry(0.22, 0.22, 0.22)
const BODY_EDGES = new THREE.EdgesGeometry(BODY_GEO)
const WING_GEO  = new THREE.PlaneGeometry(0.44, 0.18)

// ---------------------------------------------------------------------------
// Zone definitions — ordered highest-priority first.
// Boundaries tuned to the 14×8 hex grid (±11 wide, ±5.25 deep).
// ---------------------------------------------------------------------------
type Zone = { id: string; test: (x: number, z: number) => boolean; text: string }

const ZONES: Zone[] = [
  {
    id: "far",
    test: (x, z) => Math.sqrt(x * x + z * z) > 13,
    text: "You've left the grid. Head back to explore the sections.",
  },
  {
    id: "north",
    test: (_x, z) => z < -4.5,
    text: "↑ EXPERIENCE ZONE — Work history panel is open on the left.",
  },
  {
    id: "south",
    test: (_x, z) => z > 4.5,
    text: "↓ PROJECTS ZONE — Featured work and case studies on the left.",
  },
  {
    id: "east",
    test: (x, _z) => x > 7,
    text: "→ CONTACT ZONE — Ways to reach me are displayed on the left.",
  },
  {
    id: "west",
    test: (x, _z) => x < -7,
    text: "← EDUCATION ZONE — Academic background loading on the left.",
  },
  {
    id: "center",
    test: (x, z) => Math.abs(x) <= 7 && Math.abs(z) <= 4.5,
    text: "CENTRAL HUB — Walk N/S/E/W to explore different sections!",
  },
]

const FALLBACK = "Scanning surroundings..."

// ---------------------------------------------------------------------------
// Pub-sub dialogue store (consumed by SkillCard footer)
// ---------------------------------------------------------------------------
let _dialogue = ZONES.find((z) => z.id === "center")!.text
const _listeners = new Set<(text: string) => void>()

export function triggerDialogue(text: string) { pushDialogue(text) }

function pushDialogue(text: string) {
  if (_dialogue === text) return
  _dialogue = text
  _listeners.forEach((fn) => fn(text))
}

export function useDialogue(): string {
  const [text, setText] = useState(_dialogue)
  useEffect(() => {
    _listeners.add(setText)
    return () => { _listeners.delete(setText) }
  }, [])
  return text
}

// ---------------------------------------------------------------------------
// Throttled player-position store (consumed by Compass minimap)
// Updates React at most every 50 ms to avoid per-frame re-renders.
// ---------------------------------------------------------------------------
let _px = 0, _pz = 0
const _posListeners = new Set<(x: number, z: number) => void>()
let _posTimer: ReturnType<typeof setTimeout> | null = null

export function pushPlayerPos(x: number, z: number) {
  _px = x; _pz = z
  if (_posTimer) return
  _posTimer = setTimeout(() => {
    _posTimer = null
    _posListeners.forEach((fn) => fn(_px, _pz))
  }, 50)
}

export function usePlayerPos(): [number, number] {
  const [pos, setPos] = useState<[number, number]>([0, 0])
  useEffect(() => {
    const h = (x: number, z: number) => setPos([x, z])
    _posListeners.add(h)
    return () => { _posListeners.delete(h) }
  }, [])
  return pos
}

// ---------------------------------------------------------------------------
// Pub-sub zone-ID store (consumed by InfoPanel for content switching)
// ---------------------------------------------------------------------------
let _zoneId = "center"
const _zoneIdListeners = new Set<(id: string) => void>()

export function getZoneId(): string { return _zoneId }

function pushZoneId(id: string) {
  _zoneId = id
  _zoneIdListeners.forEach((fn) => fn(id))
}

export function useZoneId(): string {
  const [id, setId] = useState(_zoneId)
  useEffect(() => {
    _zoneIdListeners.add(setId)
    return () => { _zoneIdListeners.delete(setId) }
  }, [])
  return id
}

// ---------------------------------------------------------------------------
// Companion bot constants
// ---------------------------------------------------------------------------
const SHOULDER_X    =  1.15  // right of player
const SHOULDER_Y    =  1.75  // above player feet
const SHOULDER_Z    =  0.25  // slightly forward so it stays in view
const LAG_DISTANCE  =  0.65  // how far behind it drifts while running
const BOB_SPEED     =  2.3
const BOB_AMPLITUDE =  0.07

// reused across frames — avoids per-frame heap allocation
const _botTarget = new THREE.Vector3()

// ---------------------------------------------------------------------------
// CompanionBot3D — R3F scene component
// Mount inside <Canvas>. Avatar writes pos/yaw; companion reads them.
// ---------------------------------------------------------------------------
type CompanionBotProps = {
  charPos: MutableRefObject<THREE.Vector3>
  charYaw: MutableRefObject<number>
}

export function CompanionBot3D({ charPos, charYaw }: CompanionBotProps) {
  const botRef  = useRef<THREE.Group>(null)
  const lwRef   = useRef<THREE.Mesh>(null)   // left  wing mesh
  const rwRef   = useRef<THREE.Mesh>(null)   // right wing mesh

  // detect movement by comparing positions frame-to-frame
  const prevPos  = useRef(new THREE.Vector3())
  const isMoving = useRef(false)

  // track current zone to avoid redundant pushDialogue calls
  const zoneId = useRef("center")

  useFrame(({ clock }) => {
    const bot = botRef.current
    const lw  = lwRef.current
    const rw  = rwRef.current
    if (!bot || !lw || !rw) return

    const t   = clock.getElapsedTime()
    const yaw = charYaw.current
    const pos = charPos.current

    // ── movement detection ───────────────────────────────────────────────
    isMoving.current = prevPos.current.distanceTo(pos) > 0.0008
    prevPos.current.copy(pos)

    // ── right-shoulder target position ──────────────────────────────────
    // For a +Z-facing VRM: forward = (sin(yaw), 0, cos(yaw))
    //                      right   = (cos(yaw), 0, -sin(yaw))
    const rx = Math.cos(yaw)
    const rz = -Math.sin(yaw)

    // lag: pull the target backward along the forward axis when running
    const lag  = isMoving.current ? LAG_DISTANCE : 0
    const fwdX = Math.sin(yaw)
    const fwdZ = Math.cos(yaw)

    _botTarget.set(
      pos.x + rx * SHOULDER_X - fwdX * lag,
      pos.y + SHOULDER_Y + Math.sin(t * BOB_SPEED) * BOB_AMPLITUDE,
      pos.z + rz * SHOULDER_X + fwdZ * SHOULDER_Z - fwdZ * lag,
    )

    // slow lerp while running → natural drag; fast lerp while idle → settles
    const lerpSpeed = isMoving.current ? 0.045 : 0.11
    bot.position.lerp(_botTarget, lerpSpeed)

    // face same direction as player (shortest-arc)
    let rotDiff = yaw - bot.rotation.y
    if (rotDiff >  Math.PI) rotDiff -= Math.PI * 2
    if (rotDiff < -Math.PI) rotDiff += Math.PI * 2
    bot.rotation.y += rotDiff * 0.09

    // ── wing flap animation ──────────────────────────────────────────────
    const flapHz  = isMoving.current ? 10 : 5.5
    const flapAmp = isMoving.current ? 0.38 : 0.22
    const flap    = Math.sin(t * flapHz) * flapAmp
    lw.rotation.z = -0.48 + flap
    rw.rotation.z =  0.48 - flap

    // ── zone detection (fires only on zone change) ────────────────────────
    const x = pos.x, z = pos.z
    const zone   = ZONES.find(({ test }) => test(x, z))
    const nextId = zone?.id ?? "unknown"
    if (nextId !== zoneId.current) {
      zoneId.current = nextId
      pushDialogue(zone?.text ?? FALLBACK)
      pushZoneId(nextId)
    }
  })

  return (
    <group ref={botRef}>
      {/* dark metallic cube body */}
      <mesh geometry={BODY_GEO}>
        <meshStandardMaterial
          color="#080e1a"
          emissive="#001a2e"
          emissiveIntensity={0.7}
          roughness={0.25}
          metalness={0.95}
        />
      </mesh>

      {/* cyan edge outline matching the pillar aesthetic */}
      <lineSegments geometry={BODY_EDGES}>
        <lineBasicMaterial color="#00ffff" />
      </lineSegments>

      {/* left wing */}
      <mesh
        ref={lwRef}
        geometry={WING_GEO}
        position={[-0.28, 0.04, 0]}
        rotation={[0.2, 0, -0.48]}
      >
        <meshBasicMaterial color="#00ffff" side={THREE.DoubleSide} />
      </mesh>

      {/* right wing (mirrored) */}
      <mesh
        ref={rwRef}
        geometry={WING_GEO}
        position={[0.28, 0.04, 0]}
        rotation={[0.2, 0, 0.48]}
      >
        <meshBasicMaterial color="#00ffff" side={THREE.DoubleSide} />
      </mesh>

      {/* local glow — tints pillars the companion flies over */}
      <pointLight color="#00ffff" intensity={1.4} distance={3.5} decay={2} />
    </group>
  )
}

// CompanionHUD removed — replaced by SkillCard (src/components/SkillCard.tsx)
