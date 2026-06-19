"use client"

import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import type { MutableRefObject } from "react"
import * as THREE from "three"

// ---------------------------------------------------------------------------
// Camera shake — written here, consumed by FollowCamera in PortfolioCanvas
// ---------------------------------------------------------------------------
export let cameraShake = 0
export function triggerCameraShake() { cameraShake = 0.24 }
export function tickCameraShake(dt: number) {
  cameraShake = Math.max(0, cameraShake - dt * 2.4)
}

// ---------------------------------------------------------------------------
// Portal radius
// ---------------------------------------------------------------------------
const R = 1.5

// ---------------------------------------------------------------------------
// Shared geometry — multiple Portal instances share the same GPU buffer.
// Object-level rotation (per mesh) is independent of geometry.
// ---------------------------------------------------------------------------
const GEO_OUTER    = new THREE.TorusGeometry(R,        0.10,  10, 80)
const GEO_INNER    = new THREE.TorusGeometry(R - 0.28, 0.042,  6, 80)
const GEO_MEMBRANE = new THREE.CircleGeometry(R - 0.30, 72)
const GEO_SCAN     = new THREE.BoxGeometry((R - 0.32) * 2, 0.03, 0.010)

// 64 corona points uniformly spaced on the outer ring circumference
const _cPos = new Float32Array(64 * 3)
for (let i = 0; i < 64; i++) {
  const a = (i / 64) * Math.PI * 2
  _cPos[i * 3]     = Math.cos(a) * R
  _cPos[i * 3 + 1] = Math.sin(a) * R
  _cPos[i * 3 + 2] = 0
}
const GEO_CORONA = new THREE.BufferGeometry()
GEO_CORONA.setAttribute("position", new THREE.BufferAttribute(_cPos, 3))

// ---------------------------------------------------------------------------
// Portal
// ---------------------------------------------------------------------------
export type PortalProps = {
  position: [number, number, number]
  color:    string
  /** "z" → ring hole faces ±Z (N/S). "x" → hole faces ±X (E/W). */
  axis:     "z" | "x"
  charPos:  MutableRefObject<THREE.Vector3>
}

export function Portal({ position, color, axis, charPos }: PortalProps) {
  const outerRef  = useRef<THREE.Mesh>(null)
  const innerRef  = useRef<THREE.Mesh>(null)
  const memRef    = useRef<THREE.Mesh>(null)
  const scanRef   = useRef<THREE.Mesh>(null)
  const coronaRef = useRef<THREE.Points>(null)
  const lightRef  = useRef<THREE.PointLight>(null)

  const scanY   = useRef(-(R - 0.46))
  const scanDir = useRef(1)
  const entered = useRef(false)

  // TorusGeometry default: ring in XY plane, hole faces +Z.
  // axis="z" → keep default (walk through in Z direction — N/S portals).
  // axis="x" → rotate Y by 90° so hole faces +X (E/W portals).
  const innerRot: [number, number, number] = axis === "x" ? [0, Math.PI / 2, 0] : [0, 0, 0]

  useFrame(({ clock }, dt) => {
    const t  = clock.getElapsedTime()
    const pp = charPos.current

    // Horizontal distance only — player at y≈0, portal center at elevated y
    const hdx  = pp.x - position[0]
    const hdz  = pp.z - position[2]
    const dist = Math.sqrt(hdx * hdx + hdz * hdz)

    const prox   = Math.max(0, 1 - dist / 7)          // 1 when very close, 0 at 7+ units
    const breath = Math.sin(t * 1.9) * 0.12

    // Outer ring — slow CCW rotation, intensity scales with proximity
    if (outerRef.current) {
      outerRef.current.rotation.z = t * 0.20
      ;(outerRef.current.material as THREE.MeshStandardMaterial).emissiveIntensity =
        0.35 + prox * 1.5 + breath
    }
    // Inner ring — faster CW rotation
    if (innerRef.current) {
      innerRef.current.rotation.z = -t * 0.52
      ;(innerRef.current.material as THREE.MeshStandardMaterial).emissiveIntensity =
        0.55 + prox * 2.0 + breath
    }
    // Membrane opacity pulse
    if (memRef.current) {
      ;(memRef.current.material as THREE.MeshBasicMaterial).opacity =
        0.07 + prox * 0.22 + Math.abs(breath) * 0.03
    }
    // Scan line sweeps vertically within portal opening
    if (scanRef.current) {
      const limit = R - 0.47
      const speed = 2.0 + prox * 3.2
      scanY.current += scanDir.current * speed * dt
      if (scanY.current >  limit) { scanY.current =  limit; scanDir.current = -1 }
      if (scanY.current < -limit) { scanY.current = -limit; scanDir.current =  1 }
      scanRef.current.position.y = scanY.current
      ;(scanRef.current.material as THREE.MeshBasicMaterial).opacity = 0.5 + prox * 0.45
    }
    // Corona orbits faster as player approaches
    if (coronaRef.current) {
      coronaRef.current.rotation.z = t * (0.45 + prox * 2.2)
    }
    // Point light pulses and brightens on approach
    if (lightRef.current) {
      lightRef.current.intensity = 2.5 + prox * 8 + Math.sin(t * 2.1) * 0.6
    }

    // Entry: trigger shake once when player crosses the portal threshold
    if (dist < 2.0 && !entered.current) {
      entered.current = true
      triggerCameraShake()
    } else if (dist > 4.5) {
      entered.current = false
    }
  })

  return (
    <group position={position}>

      {/* ── Rotated portal ring system ── */}
      <group rotation={innerRot}>
        {/* Outer thick ring */}
        <mesh ref={outerRef} geometry={GEO_OUTER}>
          <meshStandardMaterial
            color={color} emissive={color} emissiveIntensity={0.4}
            roughness={0.08} metalness={0.95}
          />
        </mesh>

        {/* Inner thin ring */}
        <mesh ref={innerRef} geometry={GEO_INNER}>
          <meshStandardMaterial
            color={color} emissive={color} emissiveIntensity={0.65}
            roughness={0.04} metalness={1.0}
          />
        </mesh>

        {/* Semi-transparent energy membrane */}
        <mesh ref={memRef} geometry={GEO_MEMBRANE}>
          <meshBasicMaterial
            color={color} transparent opacity={0.09}
            side={THREE.DoubleSide} depthWrite={false}
          />
        </mesh>

        {/* Sweeping scan line */}
        <mesh ref={scanRef} geometry={GEO_SCAN}>
          <meshBasicMaterial
            color={color} transparent opacity={0.55} depthWrite={false}
          />
        </mesh>

        {/* Corona particles orbiting the rim */}
        <points ref={coronaRef} geometry={GEO_CORONA}>
          <pointsMaterial
            color={color} size={0.072} transparent opacity={0.92}
            sizeAttenuation depthWrite={false}
          />
        </points>
      </group>

      {/* ── World-space elements (not portal-rotated) ── */}

      {/* Pulsing area light */}
      <pointLight ref={lightRef} color={color} intensity={3} distance={10} decay={2} />

      {/* Ground projection ring — shows which zone you're entering */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[R - 0.18, R + 0.42, 80]} />
        <meshBasicMaterial
          color={color} transparent opacity={0.22}
          depthWrite={false} side={THREE.DoubleSide}
        />
      </mesh>

    </group>
  )
}
