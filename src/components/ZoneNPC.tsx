"use client"

import { useRef, useMemo } from "react"
import { useFrame } from "@react-three/fiber"
import type { MutableRefObject } from "react"
import * as THREE from "three"
import { triggerDialogue } from "./Companion"

// ---------------------------------------------------------------------------
// NPC shared geometry helpers
// ---------------------------------------------------------------------------

// Spike configs for PYRO — 6 directions from body center
function makeSpikeConfig(dir: [number, number, number], dist: number) {
  const d  = new THREE.Vector3(...dir).normalize()
  const q  = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)
  const e  = new THREE.Euler().setFromQuaternion(q)
  return {
    pos: [d.x * dist, d.y * dist, d.z * dist] as [number, number, number],
    rot: [e.x, e.y, e.z] as [number, number, number],
  }
}

const SPIKE_CFGS = [
  makeSpikeConfig([0, 1, 0], 0.3),
  makeSpikeConfig([0,-1, 0], 0.3),
  makeSpikeConfig([1, 0, 0], 0.3),
  makeSpikeConfig([-1,0, 0], 0.3),
  makeSpikeConfig([0, 0, 1], 0.3),
  makeSpikeConfig([0, 0,-1], 0.3),
]

// Halo geometry — random particles above an NPC's head
function makeHaloGeo(n = 38, radius = 0.28): THREE.BufferGeometry {
  const pos = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const r = radius * (0.6 + Math.random() * 0.4)
    pos[i * 3]     = Math.cos(a) * r
    pos[i * 3 + 1] = 0.6 + Math.random() * 0.5
    pos[i * 3 + 2] = Math.sin(a) * r
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
  return g
}

// Shared small geometries
const GEO_ARIA_BODY   = new THREE.OctahedronGeometry(0.44, 0)
const GEO_ARIA_SHARD  = new THREE.TetrahedronGeometry(0.1, 0)
const GEO_ARIA_EYE    = new THREE.SphereGeometry(0.048, 8, 8)

const GEO_PYRO_BODY   = new THREE.SphereGeometry(0.3, 12, 12)
const GEO_PYRO_SPIKE  = new THREE.ConeGeometry(0.068, 0.27, 4)
const GEO_PYRO_EYE    = new THREE.SphereGeometry(0.055, 8, 8)

const GEO_LINK_BODY   = new THREE.BoxGeometry(0.42, 0.42, 0.42)
const GEO_LINK_RING   = new THREE.TorusGeometry(0.44, 0.018, 6, 38)
const GEO_LINK_ANT    = new THREE.CylinderGeometry(0.022, 0.022, 0.38, 6)
const GEO_LINK_TIP    = new THREE.SphereGeometry(0.055, 8, 8)
const GEO_LINK_EYE    = new THREE.BoxGeometry(0.15, 0.038, 0.038)

const GEO_SAGE_BODY   = new THREE.OctahedronGeometry(0.4, 0)
const GEO_SAGE_RING   = new THREE.TorusGeometry(0.72, 0.024, 6, 52)
const GEO_SAGE_EYE    = new THREE.SphereGeometry(0.044, 8, 8)

// Edge geometries for the wireframe glow look
const EDGE_ARIA_BODY  = new THREE.EdgesGeometry(GEO_ARIA_BODY)
const EDGE_LINK_BODY  = new THREE.EdgesGeometry(GEO_LINK_BODY)
const EDGE_SAGE_BODY  = new THREE.EdgesGeometry(GEO_SAGE_BODY)

// ---------------------------------------------------------------------------
// Shared NPC hooks
// ---------------------------------------------------------------------------
type NPCProps = {
  basePos: [number, number, number]
  charPos: MutableRefObject<THREE.Vector3>
  greeting: string
  phase: number    // bob phase offset per character
}

function useNPCBase(
  groupRef: React.RefObject<THREE.Group | null>,
  basePos: [number, number, number],
  charPos: MutableRefObject<THREE.Vector3>,
  greeting: string,
  phase: number,
) {
  const greeted   = useRef(false)
  const worldPos  = useMemo(() => new THREE.Vector3(...basePos), [basePos])

  useFrame(({ clock }, dt) => {
    const group = groupRef.current
    if (!group) return

    const t = clock.getElapsedTime()

    // Hover bob
    group.position.y = basePos[1] + Math.sin(t * 1.7 + phase) * 0.14

    // Proximity
    const pp   = charPos.current
    const dx   = pp.x - basePos[0]
    const dz   = pp.z - basePos[2]
    const dist = Math.sqrt(dx * dx + dz * dz)

    // Rotate to face player on approach
    if (dist < 5) {
      const targetYaw = Math.atan2(dx, dz)
      let diff = targetYaw - group.rotation.y
      if (diff >  Math.PI) diff -= Math.PI * 2
      if (diff < -Math.PI) diff += Math.PI * 2
      group.rotation.y += diff * Math.min(dt * 3, 1)
    }

    // Trigger greeting once when player walks close
    if (dist < 3.5 && !greeted.current) {
      greeted.current = true
      triggerDialogue(greeting)
    } else if (dist > 6) {
      greeted.current = false
    }
  })
}

// ---------------------------------------------------------------------------
// ARIA — purple crystalline diamond (Experience zone guardian)
// ---------------------------------------------------------------------------
function Aria({ basePos, charPos }: Omit<NPCProps, "greeting" | "phase">) {
  const groupRef   = useRef<THREE.Group>(null)
  const orbitRef   = useRef<THREE.Group>(null)
  const haloGeo    = useMemo(() => makeHaloGeo(40, 0.3), [])
  const color      = "#8b5cf6"

  useNPCBase(groupRef, basePos, charPos,
    "ARIA online. I hold every sprint, every on-call, every promotion. Walk deeper to read my record.",
    0)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (orbitRef.current) {
      orbitRef.current.rotation.y = t * 0.55
      orbitRef.current.rotation.x = Math.sin(t * 0.3) * 0.25
    }
  })

  return (
    <group ref={groupRef} position={basePos}>
      {/* Diamond body */}
      <mesh geometry={GEO_ARIA_BODY}>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5}
          roughness={0.1} metalness={0.8} transparent opacity={0.85} />
      </mesh>
      <lineSegments geometry={EDGE_ARIA_BODY}>
        <lineBasicMaterial color={color} />
      </lineSegments>

      {/* Eyes */}
      {([-0.1, 0.1] as const).map((x, i) => (
        <mesh key={i} geometry={GEO_ARIA_EYE} position={[x, 0.05, 0.38]}>
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}

      {/* Orbiting crystal shards */}
      <group ref={orbitRef}>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2
          return (
            <mesh
              key={i}
              geometry={GEO_ARIA_SHARD}
              position={[Math.cos(a) * 1.05, Math.sin(a * 0.5) * 0.3, Math.sin(a) * 1.05]}
              rotation={[a, a * 0.5, 0]}
            >
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8}
                roughness={0.05} metalness={1} />
            </mesh>
          )
        })}
      </group>

      {/* Crown halo */}
      <points geometry={haloGeo}>
        <pointsMaterial color={color} size={0.055} transparent opacity={0.8}
          sizeAttenuation depthWrite={false} />
      </points>

      <pointLight color={color} intensity={2.5} distance={4.5} decay={2} />
    </group>
  )
}

// ---------------------------------------------------------------------------
// PYRO — orange spiked sphere (Projects zone guardian)
// ---------------------------------------------------------------------------
function Pyro({ basePos, charPos }: Omit<NPCProps, "greeting" | "phase">) {
  const groupRef = useRef<THREE.Group>(null)
  const bodyRef  = useRef<THREE.Mesh>(null)
  const haloGeo  = useMemo(() => makeHaloGeo(35, 0.32), [])
  const color    = "#f97316"

  useNPCBase(groupRef, basePos, charPos,
    "PYRO here. I ship things. StudyBuddy, P2P encrypted FS — zero dependencies needed. Try me.",
    1.2)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (bodyRef.current) {
      bodyRef.current.rotation.y = t * 0.85
      bodyRef.current.rotation.x = Math.sin(t * 0.6) * 0.15
    }
  })

  return (
    <group ref={groupRef} position={basePos}>
      {/* Core sphere + spikes as single rotating unit */}
      <mesh ref={bodyRef}>
        <mesh geometry={GEO_PYRO_BODY}>
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.45}
            roughness={0.3} metalness={0.7} />
        </mesh>
        {/* Eyes on front face */}
        {([-0.08, 0.08] as const).map((x, i) => (
          <mesh key={i} geometry={GEO_PYRO_EYE} position={[x, 0.05, 0.27]}>
            <meshBasicMaterial color="#fff5e0" />
          </mesh>
        ))}
        {/* 6 radiating spikes */}
        {SPIKE_CFGS.map((cfg, i) => (
          <mesh key={i} geometry={GEO_PYRO_SPIKE}
            position={cfg.pos} rotation={cfg.rot}>
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.7}
              roughness={0.1} metalness={0.9} />
          </mesh>
        ))}
      </mesh>

      <points geometry={haloGeo}>
        <pointsMaterial color={color} size={0.06} transparent opacity={0.75}
          sizeAttenuation depthWrite={false} />
      </points>

      <pointLight color={color} intensity={2.5} distance={4.5} decay={2} />
    </group>
  )
}

// ---------------------------------------------------------------------------
// LINK — green tech cube with armillary rings (Contact zone guardian)
// ---------------------------------------------------------------------------
function Link({ basePos, charPos }: Omit<NPCProps, "greeting" | "phase">) {
  const groupRef  = useRef<THREE.Group>(null)
  const ring1Ref  = useRef<THREE.Mesh>(null)
  const ring2Ref  = useRef<THREE.Mesh>(null)
  const ring3Ref  = useRef<THREE.Mesh>(null)
  const antLightRef = useRef<THREE.PointLight>(null)
  const haloGeo   = useMemo(() => makeHaloGeo(32, 0.3), [])
  const color     = "#22c55e"

  useNPCBase(groupRef, basePos, charPos,
    "LINK active. Signal strong. bhumi.gupta89us@gmail.com — github.com/bhumo — I handle the transmissions.",
    2.4)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (ring1Ref.current) ring1Ref.current.rotation.y  = t * 0.6
    if (ring2Ref.current) ring2Ref.current.rotation.x  = t * 0.8
    if (ring3Ref.current) ring3Ref.current.rotation.z  = t * 0.45
    if (antLightRef.current) {
      antLightRef.current.intensity = 1.5 + Math.sin(t * 4) * 1.0
    }
  })

  return (
    <group ref={groupRef} position={basePos}>
      {/* Cube body */}
      <mesh geometry={GEO_LINK_BODY}>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35}
          roughness={0.15} metalness={0.85} />
      </mesh>
      <lineSegments geometry={EDGE_LINK_BODY}>
        <lineBasicMaterial color={color} />
      </lineSegments>

      {/* Scanner-bar eyes */}
      {([-0.1, 0.1] as const).map((x, i) => (
        <mesh key={i} geometry={GEO_LINK_EYE} position={[x, 0.04, 0.215]}>
          <meshBasicMaterial color={color} />
        </mesh>
      ))}

      {/* Antenna */}
      <mesh geometry={GEO_LINK_ANT} position={[0, 0.41, 0]}>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5}
          roughness={0.2} metalness={0.9} />
      </mesh>
      <mesh geometry={GEO_LINK_TIP} position={[0, 0.62, 0]}>
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <pointLight ref={antLightRef} color={color} intensity={2} distance={2.5}
        decay={2} position={[0, 0.62, 0]} />

      {/* Three armillary rings at different axes */}
      <mesh ref={ring1Ref} geometry={GEO_LINK_RING}>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6}
          roughness={0.1} metalness={1} transparent opacity={0.7} />
      </mesh>
      <mesh ref={ring2Ref} geometry={GEO_LINK_RING}>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6}
          roughness={0.1} metalness={1} transparent opacity={0.7} />
      </mesh>
      <mesh ref={ring3Ref} geometry={GEO_LINK_RING}>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6}
          roughness={0.1} metalness={1} transparent opacity={0.7} />
      </mesh>

      <points geometry={haloGeo}>
        <pointsMaterial color={color} size={0.055} transparent opacity={0.75}
          sizeAttenuation depthWrite={false} />
      </points>

      <pointLight color={color} intensity={2} distance={4.5} decay={2} />
    </group>
  )
}

// ---------------------------------------------------------------------------
// SAGE — gold octahedron with Saturn rings (Education zone guardian)
// ---------------------------------------------------------------------------
function Sage({ basePos, charPos }: Omit<NPCProps, "greeting" | "phase">) {
  const groupRef = useRef<THREE.Group>(null)
  const ring1Ref = useRef<THREE.Mesh>(null)
  const ring2Ref = useRef<THREE.Mesh>(null)
  const haloGeo  = useMemo(() => makeHaloGeo(36, 0.32), [])
  const color    = "#eab308"

  useNPCBase(groupRef, basePos, charPos,
    "SAGE present. UGA Computer Science, 3.96 GPA. Knowledge is infrastructure. What do you seek?",
    3.8)

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (ring1Ref.current) {
      ring1Ref.current.rotation.y = t * 0.28
      ring1Ref.current.rotation.z = Math.PI * 0.15
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.x = t * 0.38
      ring2Ref.current.rotation.y = t * 0.12
    }
  })

  return (
    <group ref={groupRef} position={basePos}>
      {/* Octahedron body */}
      <mesh geometry={GEO_SAGE_BODY}>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4}
          roughness={0.1} metalness={0.85} transparent opacity={0.88} />
      </mesh>
      <lineSegments geometry={EDGE_SAGE_BODY}>
        <lineBasicMaterial color={color} />
      </lineSegments>

      {/* Eyes */}
      {([-0.09, 0.09] as const).map((x, i) => (
        <mesh key={i} geometry={GEO_SAGE_EYE} position={[x, 0.06, 0.36]}>
          <meshBasicMaterial color="#fff8e0" />
        </mesh>
      ))}

      {/* Two Saturn-style rings at different orbital planes */}
      <mesh ref={ring1Ref} geometry={GEO_SAGE_RING}>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.55}
          roughness={0.05} metalness={1} transparent opacity={0.65} />
      </mesh>
      <mesh ref={ring2Ref} geometry={GEO_SAGE_RING} scale={0.82}>
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.7}
          roughness={0.05} metalness={1} transparent opacity={0.5} />
      </mesh>

      <points geometry={haloGeo}>
        <pointsMaterial color={color} size={0.06} transparent opacity={0.78}
          sizeAttenuation depthWrite={false} />
      </points>

      <pointLight color={color} intensity={2.5} distance={4.5} decay={2} />
    </group>
  )
}

// ---------------------------------------------------------------------------
// ZoneNPCs — place all four guardians in the scene
// ---------------------------------------------------------------------------
export function ZoneNPCs({ charPos }: { charPos: MutableRefObject<THREE.Vector3> }) {
  return (
    <>
      {/* ARIA — beside north portal */}
      <Aria basePos={[ 3.0, 1.2, -10]} charPos={charPos} />

      {/* PYRO — beside south portal */}
      <Pyro basePos={[-3.0, 1.2,  10]} charPos={charPos} />

      {/* LINK — beside east portal */}
      <Link basePos={[ 12,  1.2, -3.0]} charPos={charPos} />

      {/* SAGE — beside west portal */}
      <Sage basePos={[-12,  1.2,  3.0]} charPos={charPos} />
    </>
  )
}
