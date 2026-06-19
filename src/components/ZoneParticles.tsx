"use client"

import { useRef, useMemo } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"
import { getZoneId } from "./Companion"

// ---------------------------------------------------------------------------
// Zone boundaries (mirror Companion.tsx)
// ---------------------------------------------------------------------------
const Z_NORTH = -4.5
const Z_SOUTH =  4.5
const X_EAST  =  7.0
const X_WEST  = -7.0

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function randRange(lo: number, hi: number) {
  return lo + Math.random() * (hi - lo)
}

// Remap current zone id → 0–1 opacity target per system
function targetOpacity(zone: string, systemZone: string): number {
  return zone === systemZone ? 1 : 0
}

// ---------------------------------------------------------------------------
// 1. Starfield — center zone. 200 white/cyan points drift gently in a sphere.
// ---------------------------------------------------------------------------
function Starfield() {
  const ref       = useRef<THREE.Points>(null)
  const opacity   = useRef(1)

  const geo = useMemo(() => {
    const N   = 200
    const pos = new Float32Array(N * 3)
    const R   = 18
    for (let i = 0; i < N; i++) {
      const theta = Math.random() * Math.PI * 2
      const phi   = Math.acos(2 * Math.random() - 1)
      const r     = R * (0.35 + Math.random() * 0.65)
      pos[i * 3]     = r * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.5 + 2 // flatten vertically
      pos[i * 3 + 2] = r * Math.cos(phi)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    return g
  }, [])

  useFrame(({ clock }, dt) => {
    const pts = ref.current
    if (!pts) return
    const zone   = getZoneId()
    const target = targetOpacity(zone, "center")
    opacity.current = THREE.MathUtils.lerp(opacity.current, target, dt * 1.5)
    ;(pts.material as THREE.PointsMaterial).opacity = opacity.current
    pts.rotation.y = clock.getElapsedTime() * 0.012
  })

  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#a0f0ff" size={0.07} transparent opacity={1}
        sizeAttenuation depthWrite={false} />
    </points>
  )
}

// ---------------------------------------------------------------------------
// 2. CodeRain — north (Experience) zone. ~120 falling purple columns of points.
// ---------------------------------------------------------------------------
const CODE_N = 120

function CodeRain() {
  const ref     = useRef<THREE.Points>(null)
  const opacity = useRef(0)

  const geo = useMemo(() => {
    const pos = new Float32Array(CODE_N * 3)
    for (let i = 0; i < CODE_N; i++) {
      pos[i * 3]     = randRange(X_WEST - 1, X_EAST + 1)
      pos[i * 3 + 1] = randRange(-3, 8)
      pos[i * 3 + 2] = randRange(Z_NORTH - 6, Z_NORTH + 0.5)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    return g
  }, [])

  useFrame((_, dt) => {
    const pts = ref.current
    if (!pts) return
    const zone   = getZoneId()
    const target = targetOpacity(zone, "north")
    opacity.current = THREE.MathUtils.lerp(opacity.current, target, dt * 1.5)
    ;(pts.material as THREE.PointsMaterial).opacity = opacity.current * 0.75

    const attr = geo.attributes.position as THREE.BufferAttribute
    const arr  = attr.array as Float32Array
    for (let i = 0; i < CODE_N; i++) {
      arr[i * 3 + 1] -= dt * (1.8 + (i % 5) * 0.4)  // varied fall speeds
      if (arr[i * 3 + 1] < -3) arr[i * 3 + 1] = 8    // wrap back to top
    }
    attr.needsUpdate = true
  })

  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#b87aff" size={0.08} transparent opacity={0}
        sizeAttenuation depthWrite={false} />
    </points>
  )
}

// ---------------------------------------------------------------------------
// 3. EmberStorm — south (Projects) zone. ~150 rising orange embers.
// ---------------------------------------------------------------------------
const EMBER_N = 150

function EmberStorm() {
  const ref     = useRef<THREE.Points>(null)
  const opacity = useRef(0)

  // per-ember x-drift velocity stored separately
  const drift = useMemo<Float32Array>(() => {
    const d = new Float32Array(EMBER_N)
    for (let i = 0; i < EMBER_N; i++) d[i] = randRange(-0.4, 0.4)
    return d
  }, [])

  const geo = useMemo(() => {
    const pos = new Float32Array(EMBER_N * 3)
    for (let i = 0; i < EMBER_N; i++) {
      pos[i * 3]     = randRange(X_WEST + 1, X_EAST - 1)
      pos[i * 3 + 1] = randRange(-1, 6)
      pos[i * 3 + 2] = randRange(Z_SOUTH - 0.5, Z_SOUTH + 6)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    return g
  }, [])

  useFrame((_, dt) => {
    const pts = ref.current
    if (!pts) return
    const zone   = getZoneId()
    const target = targetOpacity(zone, "south")
    opacity.current = THREE.MathUtils.lerp(opacity.current, target, dt * 1.5)
    ;(pts.material as THREE.PointsMaterial).opacity = opacity.current * 0.8

    const attr = geo.attributes.position as THREE.BufferAttribute
    const arr  = attr.array as Float32Array
    for (let i = 0; i < EMBER_N; i++) {
      arr[i * 3]     += drift[i] * dt
      arr[i * 3 + 1] += dt * (0.9 + (i % 4) * 0.3)
      if (arr[i * 3 + 1] > 6) {
        arr[i * 3 + 1] = -1
        arr[i * 3]     = randRange(X_WEST + 1, X_EAST - 1)
      }
    }
    attr.needsUpdate = true
  })

  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#ff6420" size={0.07} transparent opacity={0}
        sizeAttenuation depthWrite={false} />
    </points>
  )
}

// ---------------------------------------------------------------------------
// 4. SignalPulses — east (Contact) zone. 3 expanding torus rings.
// ---------------------------------------------------------------------------
const PULSE_GEO = new THREE.TorusGeometry(1, 0.018, 6, 52)

type PulseRingProps = { phaseOffset: number; color: string }

function PulseRing({ phaseOffset, color }: PulseRingProps) {
  const ref     = useRef<THREE.Mesh>(null)
  const opacity = useRef(0)

  useFrame(({ clock }, dt) => {
    const mesh = ref.current
    if (!mesh) return
    const zone   = getZoneId()
    const target = targetOpacity(zone, "east")
    opacity.current = THREE.MathUtils.lerp(opacity.current, target, dt * 1.5)

    const t     = (clock.getElapsedTime() * 0.45 + phaseOffset) % 1  // 0→1
    const scale = 1 + t * 3.5
    mesh.scale.setScalar(scale)
    ;(mesh.material as THREE.MeshBasicMaterial).opacity = opacity.current * (1 - t) * 0.7
    mesh.rotation.x = -Math.PI / 2
  })

  return (
    <mesh ref={ref} geometry={PULSE_GEO} position={[12, 0.1, 0]}>
      <meshBasicMaterial color={color} transparent opacity={0}
        depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  )
}

function SignalPulses() {
  return (
    <>
      <PulseRing phaseOffset={0}     color="#22c55e" />
      <PulseRing phaseOffset={0.333} color="#4ade80" />
      <PulseRing phaseOffset={0.666} color="#86efac" />
    </>
  )
}

// ---------------------------------------------------------------------------
// 5. FloatingKnowledge — west (Education) zone. 24 gold platonic solids rise.
// ---------------------------------------------------------------------------
const FK_N       = 24
const FK_GEOS    = [
  new THREE.TetrahedronGeometry(0.08, 0),
  new THREE.BoxGeometry(0.11, 0.11, 0.11),
  new THREE.OctahedronGeometry(0.09, 0),
]

type FKSolid = {
  pos:    [number, number, number]
  speed:  number
  rotAxis: THREE.Vector3
  geoIdx: number
}

function FloatingKnowledge() {
  const refs    = useRef<(THREE.Mesh | null)[]>(new Array(FK_N).fill(null))
  const opacity = useRef(0)

  const solids = useMemo<FKSolid[]>(() => {
    return Array.from({ length: FK_N }, () => ({
      pos:     [
        randRange(X_WEST - 5, X_WEST + 0.5),
        randRange(0, 5),
        randRange(Z_NORTH + 1, Z_SOUTH - 1),
      ] as [number, number, number],
      speed:   randRange(0.25, 0.55),
      rotAxis: new THREE.Vector3(Math.random(), Math.random(), Math.random()).normalize(),
      geoIdx:  Math.floor(Math.random() * 3),
    }))
  }, [])

  const positions = useRef(solids.map((s) => new THREE.Vector3(...s.pos)))

  useFrame(({ clock }, dt) => {
    const zone   = getZoneId()
    const target = targetOpacity(zone, "west")
    opacity.current = THREE.MathUtils.lerp(opacity.current, target, dt * 1.5)

    const t = clock.getElapsedTime()
    solids.forEach((s, i) => {
      const mesh = refs.current[i]
      if (!mesh) return
      positions.current[i].y += s.speed * dt
      if (positions.current[i].y > 6) {
        positions.current[i].y = 0
        positions.current[i].x = randRange(X_WEST - 5, X_WEST + 0.5)
        positions.current[i].z = randRange(Z_NORTH + 1, Z_SOUTH - 1)
      }
      mesh.position.copy(positions.current[i])
      mesh.rotateOnAxis(s.rotAxis, dt * 0.9)
      ;(mesh.material as THREE.MeshStandardMaterial).opacity = opacity.current
    })
  })

  return (
    <>
      {solids.map((s, i) => (
        <mesh
          key={i}
          ref={(el) => { refs.current[i] = el }}
          geometry={FK_GEOS[s.geoIdx]}
          position={s.pos}
        >
          <meshStandardMaterial
            color="#eab308" emissive="#eab308" emissiveIntensity={0.6}
            roughness={0.1} metalness={0.9}
            transparent opacity={0}
          />
        </mesh>
      ))}
    </>
  )
}

// ---------------------------------------------------------------------------
// ZoneParticles — render all five systems. Each fades in/out per zone.
// ---------------------------------------------------------------------------
export function ZoneParticles() {
  return (
    <>
      <Starfield />
      <CodeRain />
      <EmberStorm />
      <SignalPulses />
      <FloatingKnowledge />
    </>
  )
}
