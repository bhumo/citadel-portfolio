"use client"

import { useRef, useEffect, useState } from "react"
import { useFrame } from "@react-three/fiber"
import * as THREE from "three"

// ---------------------------------------------------------------------------
// Terminal A — Backend: LangGraph + FastAPI + Kafka pipeline
// ---------------------------------------------------------------------------
export const BACKEND_LINES = [
  "# Visa dispute reasoning pipeline",
  "from langgraph.graph import StateGraph, END",
  "from pydantic import BaseModel, Field",
  "from typing import Literal, TypedDict",
  "",
  "class DisputeState(TypedDict):",
  "    case_id: str",
  "    evidence: list[str]",
  "    decision: str | None",
  "    confidence: float",
  "",
  "graph = StateGraph(DisputeState)",
  "graph.add_node('planner',   plan_step)",
  "graph.add_node('executor',  run_tools)",
  "graph.add_node('validator', check_output)",
  "",
  "graph.add_conditional_edges(",
  "    'executor', should_continue,",
  "    {'continue': 'planner', 'end': END}",
  ")",
  "",
  "app = graph.compile(checkpointer=MemorySaver())",
  "",
  "# Kafka consumer — 100k+ events/day",
  "@kafka_consumer('visa_disputes')",
  "async def process(event: Event):",
  "    result = await app.ainvoke({",
  "        'case_id':  event.case_id,",
  "        'evidence': event.evidence",
  "    })",
  "    await publish_decision(result)",
  "",
  "# Redis semantic cache — p95: 730→410ms",
  "cache = SemanticCache(",
  "    embedding_model=embed_model,",
  "    similarity_threshold=0.92",
  ")",
  "",
  "class Resolution(BaseModel):",
  "    decision:   Literal['approve','deny']",
  "    confidence: float = Field(ge=0.0, le=1.0)",
  "    reasoning:  str",
  "",
  "@router.post('/resolve')",
  "async def resolve(req: DisputeRequest) -> Resolution:",
  "    result = await chain.ainvoke(req.model_dump())",
  "    return Resolution(**result)",
]

// ---------------------------------------------------------------------------
// Terminal B — Frontend debug: React + TypeScript + SSE token streaming
// ---------------------------------------------------------------------------
export const FRONTEND_LINES = [
  "// SSE token stream → live dashboard",
  "import { useEffect, useRef, useState }",
  "  from 'react'",
  "",
  "type Token = { id: string; text: string }",
  "",
  "export function StreamView({ caseId }: {",
  "  caseId: string",
  "}) {",
  "  const [tokens, setTokens] =",
  "    useState<Token[]>([])",
  "  const esRef = useRef<EventSource | null>(null)",
  "",
  "  useEffect(() => {",
  "    const es = new EventSource(",
  "      `/api/stream/${caseId}`",
  "    )",
  "    esRef.current = es",
  "",
  "    es.onmessage = (e) => {",
  "      const tok: Token = JSON.parse(e.data)",
  "      setTokens(prev => [...prev, tok])",
  "    }",
  "    es.onerror = () => es.close()",
  "    return () => es.close()",
  "  }, [caseId])",
  "",
  "  // debug: log render count",
  "  const renders = useRef(0)",
  "  console.debug('[StreamView] render',",
  "    ++renders.current)",
  "",
  "  return (",
  "    <div className='token-stream'>",
  "      {tokens.map(t => (",
  "        <span key={t.id}>{t.text}</span>",
  "      ))}",
  "      <span className='cursor'>█</span>",
  "    </div>",
  "  )",
  "}",
  "",
  "// TypeScript: strict null checks",
  "// @ts-expect-error legacy API",
  "const raw = window.__DISPUTE_STATE__",
  "const state = raw satisfies DisputeState",
]

// ---------------------------------------------------------------------------
// Canvas config
// ---------------------------------------------------------------------------
const CW       = 1024
const CH       = 640
const FONT_SZ  = 17
const LINE_H   = 24
const PAD_X    = 18
const PAD_Y    = 20
const HEADER_H = PAD_Y + LINE_H + 10
const MAX_VIS  = Math.floor((CH - HEADER_H - PAD_Y) / LINE_H)

function lineColor(s: string): string {
  const t = s.trimStart()
  if (t.startsWith("#"))   return "#57c77a"   // comments  — bright green
  if (t.startsWith("@"))   return "#ffb347"   // decorators — amber
  if (/^(from|import|class|def|async def|return|public|private)\b/.test(t)) return "#79d4f5"  // keywords — cyan
  if (t === "")            return "#39ff85"
  return "#39ff85"                            // default — vivid green
}

function lineColorJS(s: string): string {
  const t = s.trimStart()
  if (t.startsWith("//"))  return "#57c77a"    // comments
  if (t.startsWith("/*") || t.startsWith("*")) return "#57c77a"
  if (/^(import|export|const|let|type|interface|return|from|async|await|function|class)\b/.test(t)) return "#79d4f5"
  if (t === "") return "#39ff85"
  return "#c8e6ff"   // JS default — light blue-white
}

function drawScreen(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  current: string,
  header: string,
  isJS: boolean,
) {
  ctx.fillStyle = "#071a0c"
  ctx.fillRect(0, 0, CW, CH)

  // Scanlines
  ctx.fillStyle = "rgba(0,0,0,0.10)"
  for (let y = 0; y < CH; y += 3) ctx.fillRect(0, y, CW, 1)

  // Header bar
  ctx.fillStyle = "#1a5030"
  ctx.fillRect(0, 0, CW, HEADER_H)
  ctx.fillStyle = "#39ff85"
  ctx.font = `bold ${FONT_SZ}px 'Courier New', monospace`
  ctx.fillText(header, PAD_X, PAD_Y + FONT_SZ - 2)

  // Header divider
  ctx.fillStyle = "#39ff85"
  ctx.globalAlpha = 0.5
  ctx.fillRect(0, HEADER_H - 2, CW, 2)
  ctx.globalAlpha = 1

  // Code lines
  ctx.font = `${FONT_SZ}px 'Courier New', monospace`
  lines.forEach((line, i) => {
    ctx.fillStyle = isJS ? lineColorJS(line) : lineColor(line)
    ctx.fillText(line, PAD_X, HEADER_H + i * LINE_H + FONT_SZ)
  })

  // Current typing line
  const ty = HEADER_H + lines.length * LINE_H + FONT_SZ
  ctx.fillStyle = "#39ff85"
  ctx.fillText(current, PAD_X, ty)

  // Block cursor blink
  if (Math.floor(Date.now() / 480) % 2 === 0) {
    const cx = PAD_X + ctx.measureText(current).width
    ctx.fillStyle = "#39ff85"
    ctx.fillRect(cx + 1, ty - FONT_SZ + 2, 10, FONT_SZ + 1)
  }
}

// ---------------------------------------------------------------------------
// Shared geometry — all instances share the same GPU buffer
// ---------------------------------------------------------------------------
const GEO_BEZEL  = new THREE.BoxGeometry(2.3,  1.52, 0.09)
const GEO_SCREEN = new THREE.PlaneGeometry(2.1, 1.35)
const GEO_NECK   = new THREE.BoxGeometry(0.13, 0.48, 0.10)
const GEO_BASE   = new THREE.BoxGeometry(0.9,  0.07, 0.38)

const GEO_STRIP  = new THREE.BoxGeometry(2.3, 0.025, 0.09)

// ---------------------------------------------------------------------------
// CodeTerminal
// ---------------------------------------------------------------------------
type TerminalProps = {
  position: [number, number, number]
  rotation?: [number, number, number]
  accentColor?: string
  codeLines?: string[]
  header?: string
  isJS?: boolean
}

export function CodeTerminal({
  position,
  rotation = [0, 0, 0],
  accentColor = "#00ff88",
  codeLines = BACKEND_LINES,
  header = "~/softtechers/dispute_agent  [LangGraph · FastAPI · Kafka]",
  isJS = false,
}: TerminalProps) {
  const glowRef = useRef<THREE.PointLight>(null)
  const [screenTex, setScreenTex] = useState<THREE.CanvasTexture | null>(null)
  const texRef  = useRef<THREE.CanvasTexture | null>(null)
  const ctxRef  = useRef<CanvasRenderingContext2D | null>(null)

  const state = useRef({
    lineIdx: 0,
    charIdx: 0,
    lines:   [] as string[],
    current: "",
    waitMs:  0,
    lastT:   0,
  })

  useEffect(() => {
    const canvas      = document.createElement("canvas")
    canvas.width      = CW
    canvas.height     = CH
    const ctx         = canvas.getContext("2d")!
    ctxRef.current    = ctx

    const tex         = new THREE.CanvasTexture(canvas)
    tex.minFilter     = THREE.LinearFilter
    tex.magFilter     = THREE.LinearFilter
    texRef.current    = tex

    drawScreen(ctx, [], "", header, isJS)
    tex.needsUpdate   = true
    setScreenTex(tex)

    return () => {
      tex.dispose()
      texRef.current = null
      ctxRef.current = null
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    const tex = texRef.current
    const ctx = ctxRef.current
    if (!tex || !ctx) return

    const nowMs = clock.getElapsedTime() * 1000
    const s     = state.current
    const dt    = nowMs - s.lastT
    if (dt < 42) return
    s.lastT = nowMs

    if (s.waitMs > 0) {
      s.waitMs -= dt
    } else {
      const src = codeLines[s.lineIdx]
      if (s.charIdx < src.length) {
        s.charIdx++
        s.current = src.slice(0, s.charIdx)
      } else {
        s.lines.push(src)
        if (s.lines.length > MAX_VIS) s.lines.shift()
        s.current = ""
        s.charIdx = 0
        s.lineIdx = (s.lineIdx + 1) % codeLines.length
        s.waitMs  = src === "" ? 150 : 60
      }
    }

    drawScreen(ctx, s.lines, s.current, header, isJS)
    tex.needsUpdate = true

    if (glowRef.current) {
      glowRef.current.intensity = 2.5 + Math.sin(nowMs * 0.003) * 0.8
    }
  })

  const BY = 0.8

  return (
    <group position={position} rotation={rotation}>
      {/* Bezel */}
      <mesh geometry={GEO_BEZEL} position={[0, BY, 0]}>
        <meshStandardMaterial
          color="#0a1018" roughness={0.25} metalness={0.9}
          emissive="#1a0a3e" emissiveIntensity={1.2}
          fog={false}
        />
      </mesh>

      {/* Accent strip */}
      <mesh geometry={GEO_STRIP} position={[0, BY - 0.76, 0.001]}>
        <meshBasicMaterial color={accentColor} fog={false} />
      </mesh>

      <mesh geometry={GEO_SCREEN} position={[0, BY, 0.046]}>
        {screenTex
          ? <meshBasicMaterial map={screenTex} color="white" side={THREE.DoubleSide} fog={false} />
          : <meshBasicMaterial color="#071a0c" side={THREE.DoubleSide} fog={false} />
        }
      </mesh>

      {/* Stand neck */}
      <mesh geometry={GEO_NECK} position={[0, BY - 0.98, 0]}>
        <meshStandardMaterial color="#0d1520" roughness={0.4} metalness={0.9} fog={false} />
      </mesh>

      {/* Base */}
      <mesh geometry={GEO_BASE} position={[0, BY - 1.22, 0]}>
        <meshStandardMaterial color="#0d1520" roughness={0.4} metalness={0.9} fog={false} />
      </mesh>

      {/* Glow light — gentle halo around the terminal */}
      <pointLight
        ref={glowRef}
        color="#00ff88"
        intensity={3}
        distance={8}
        decay={2}
        position={[0, BY, 0.8]}
      />
      <pointLight
        color={accentColor}
        intensity={1.5}
        distance={5}
        decay={2}
        position={[0, BY, 0.1]}
      />
    </group>
  )
}

// ---------------------------------------------------------------------------
// NorthCodeTerminals — two terminals flanking the Experience zone approach
// ---------------------------------------------------------------------------
export function NorthCodeTerminals() {
  // z=-5.8: past the outermost pillar row (z=-5.25) so nothing blocks the view.
  // Screen center sits at y=0.8, above pillar tops at y=0.
  // rotation.y=0 → PlaneGeometry faces +Z (toward player approaching from south).
  // Small ±0.28 rad inward angle so each screen faces slightly toward center path.
  return (
    <>
      {/* Left — Backend: LangGraph · FastAPI · Kafka */}
      <CodeTerminal
        position={[-2.5, 0, -9.0]}
        rotation={[0, 0.25, 0]}
        accentColor="#8b5cf6"
        codeLines={BACKEND_LINES}
        header="~/backend  [LangGraph · FastAPI · Kafka]"
        isJS={false}
      />
      {/* Right — Frontend debug: React · SSE · TypeScript */}
      <CodeTerminal
        position={[ 2.5, 0, -9.0]}
        rotation={[0, -0.25, 0]}
        accentColor="#06b6d4"
        codeLines={FRONTEND_LINES}
        header="~/frontend  [React · SSE · TypeScript]"
        isJS={true}
      />
    </>
  )
}
