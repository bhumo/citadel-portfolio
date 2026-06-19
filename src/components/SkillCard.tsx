"use client"

import { useState, useEffect } from "react"
import { Cpu, Network, Workflow, GitBranch, Boxes, ChevronLeft, ChevronRight, X } from "lucide-react"
import { useDialogue } from "./Companion"

// ---------------------------------------------------------------------------
// Agent roster — each skill presented as a named AI agent character
// ---------------------------------------------------------------------------
type Agent = {
  id:       string
  codename: string
  fullname: string
  cls:      string
  level:    number
  icon:     React.ComponentType<{ className?: string; style?: React.CSSProperties }>
  color:    string
  dialogue: string
}

const AGENTS: Agent[] = [
  {
    id:       "graph",
    codename: "GRAPH-7",
    fullname: "LangGraph Reasoning",
    cls:      "AI / ML",
    level:    95,
    icon:     Workflow,
    color:    "#22d3ee",
    dialogue: "I build the graphs that think. Multi-step LangGraph flows, MCP tool exposure, Pydantic-validated outputs — live inside a Visa dispute pipeline. I cut hallucination drift by 92%.",
  },
  {
    id:       "core",
    codename: "CORE-9",
    fullname: "Spring Boot Engine",
    cls:      "BACKEND",
    level:    92,
    icon:     Boxes,
    color:    "#818cf8",
    dialogue: "I am the backbone. 100k requests per minute, idempotency keys, circuit breakers, JWT + RBAC filters. 99.95% transaction success. Try to break me.",
  },
  {
    id:       "stream",
    codename: "STREAM-4",
    fullname: "Kafka Pipeline",
    cls:      "STREAMING",
    level:    90,
    icon:     Network,
    color:    "#fb923c",
    dialogue: "I move data at scale. Kafka + Spark Streaming, SSE token delivery, 100k+ daily events across 150 event types. Cross-service latency? Down 30%. I never drop a message.",
  },
  {
    id:       "ops",
    codename: "OPS-13",
    fullname: "LLMOps Module",
    cls:      "AI / ML",
    level:    88,
    icon:     Cpu,
    color:    "#a78bfa",
    dialogue: "I watch the watchers. LangSmith traces, Arize Phoenix evals, OpenTelemetry spans, Ragas context scoring pre-deploy. I catch hallucinations before production does.",
  },
  {
    id:       "cloud",
    codename: "CLOUD-2",
    fullname: "AWS Infrastructure",
    cls:      "INFRA",
    level:    85,
    icon:     GitBranch,
    color:    "#4ade80",
    dialogue: "ECS Fargate, Lambda, SageMaker, Bedrock model serving, Terraform IaC, Kubernetes, GitHub Actions CI/CD. If it runs in the cloud, I orchestrate it.",
  },
]

// ---------------------------------------------------------------------------
// Typewriter hook — restarts whenever the text changes (agent switch)
// ---------------------------------------------------------------------------
function useTypewriter(text: string, speed = 20): { displayed: string; done: boolean } {
  const [displayed, setDisplayed] = useState("")
  const [done, setDone] = useState(false)

  useEffect(() => {
    setDisplayed("")
    setDone(false)
    let i = 0
    const id = setInterval(() => {
      i++
      setDisplayed(text.slice(0, i))
      if (i >= text.length) { clearInterval(id); setDone(true) }
    }, speed)
    return () => clearInterval(id)
  }, [text, speed])

  return { displayed, done }
}

// ---------------------------------------------------------------------------
// Agent portrait — geometric face with glowing eyes
// ---------------------------------------------------------------------------
function AgentPortrait({ agent }: { agent: Agent }) {
  const Icon = agent.icon
  return (
    <div style={{
      width: 72, height: 72, flexShrink: 0,
      border: `2px solid ${agent.color}`,
      background: `color-mix(in srgb, ${agent.color} 10%, transparent)`,
      clipPath: "polygon(0 14px,14px 0,calc(100% - 14px) 0,100% 14px,100% calc(100% - 14px),calc(100% - 14px) 100%,14px 100%,0 calc(100% - 14px))",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      gap: 6,
      boxShadow: `0 0 22px -5px ${agent.color}`,
    }}>
      <Icon style={{ width: 22, height: 22, color: agent.color }} />
      {/* Eyes */}
      <div style={{ display: "flex", gap: 10 }}>
        {[0, 1].map((e) => (
          <div key={e} style={{
            width: 5, height: 5, borderRadius: "50%",
            background: agent.color,
            boxShadow: `0 0 7px ${agent.color}`,
          }} />
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// SkillCard — right-side crew roster with NPC dialogue
// ---------------------------------------------------------------------------
export function SkillCard() {
  const [isOpen,    setIsOpen]    = useState(false)
  const [activeIdx, setActiveIdx] = useState(0)
  const zoneMessage = useDialogue()

  const agent = AGENTS[activeIdx]
  const { displayed, done } = useTypewriter(agent.dialogue)

  const prev = () => setActiveIdx((i) => (i - 1 + AGENTS.length) % AGENTS.length)
  const next = () => setActiveIdx((i) => (i + 1) % AGENTS.length)

  return (
    <div className="absolute inset-y-0 right-0 z-10 flex flex-col items-end justify-center pr-6 pointer-events-none">

      {/* Toggle button */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Close crew roster" : "Open crew roster"}
        className="pointer-events-auto mb-3 flex items-center gap-2 border border-neon/60 bg-black/70 px-4 py-2 font-mono text-xs uppercase tracking-[0.25em] text-neon shadow-[0_0_12px_-4px_var(--neon)] transition-colors hover:bg-neon/10 clip-hud"
      >
        {isOpen ? <X className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        Crew Roster
      </button>

      {isOpen && (
        <div className="pointer-events-auto relative w-full max-w-xs">

          {/* Glow halo */}
          <div aria-hidden className="clip-hud pointer-events-none absolute -inset-1 bg-neon/25 blur-xl" />

          {/* Border */}
          <div
            className="clip-hud relative p-[2px]"
            style={{ background: agent.color, boxShadow: `0 0 24px -2px ${agent.color}88` }}
          >
            {/* Body */}
            <div className="clip-hud relative overflow-hidden bg-card/55 backdrop-blur-xl">
              <div aria-hidden className="grid-lines pointer-events-none absolute inset-0 opacity-45" />
              <div aria-hidden className="animate-hud-sweep pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-neon/15 to-transparent" />

              <div className="relative space-y-4 p-5">

                {/* ── Header ── */}
                <header className="flex items-center justify-between border-b border-neon/20 pb-3">
                  <div>
                    <h2 className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-neon">
                      Crew Roster
                    </h2>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      Bhumika's Agents
                    </p>
                  </div>
                  {/* Dot navigation */}
                  <div className="flex gap-1.5">
                    {AGENTS.map((a, i) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setActiveIdx(i)}
                        aria-label={a.codename}
                        className="h-2 w-2 transition-all"
                        style={{
                          background: i === activeIdx ? a.color : `${a.color}44`,
                          boxShadow:  i === activeIdx ? `0 0 6px ${a.color}` : "none",
                        }}
                      />
                    ))}
                  </div>
                </header>

                {/* ── Agent portrait + info ── */}
                <div className="flex items-start gap-3">
                  <AgentPortrait agent={agent} />
                  <div className="min-w-0 flex-1 space-y-1 pt-0.5">
                    <p className="font-mono text-sm font-bold leading-none" style={{ color: agent.color }}>
                      {agent.codename}
                    </p>
                    <p className="font-mono text-xs text-foreground/65">{agent.fullname}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                        {agent.cls}
                      </span>
                      <span className="font-mono text-[10px] font-bold" style={{ color: agent.color }}>
                        LVL {agent.level}
                      </span>
                      <span className="flex items-center gap-1 font-mono text-[10px]" style={{ color: agent.color }}>
                        <span
                          className="inline-block h-1.5 w-1.5 animate-pulse"
                          style={{ background: agent.color, boxShadow: `0 0 4px ${agent.color}` }}
                        />
                        ONLINE
                      </span>
                    </div>
                  </div>
                </div>

                {/* ── Dialogue box ── */}
                <div
                  className="min-h-[76px] border p-3 font-mono text-xs leading-relaxed text-foreground/85"
                  style={{
                    borderColor: `${agent.color}44`,
                    background:  `color-mix(in srgb, ${agent.color} 5%, transparent)`,
                  }}
                >
                  <span
                    className="mb-1 block text-[10px] uppercase tracking-widest"
                    style={{ color: agent.color }}
                  >
                    {done ? "// READY" : "// TRANSMITTING..."}
                  </span>
                  {displayed}
                  {!done && (
                    <span className="animate-pulse" style={{ color: agent.color }}>▮</span>
                  )}
                </div>

                {/* ── Prev / Next navigation ── */}
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={prev}
                    className="flex h-7 w-7 items-center justify-center border transition-colors hover:opacity-80"
                    style={{ borderColor: `${agent.color}55`, color: agent.color }}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    {activeIdx + 1} / {AGENTS.length}
                  </span>
                  <button
                    type="button"
                    onClick={next}
                    className="flex h-7 w-7 items-center justify-center border transition-colors hover:opacity-80"
                    style={{ borderColor: `${agent.color}55`, color: agent.color }}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* ── Live zone message ── */}
                <div className="flex items-start gap-2 border-t border-neon/15 pt-3">
                  <span className="mt-0.5 h-1.5 w-1.5 shrink-0 animate-pulse bg-neon shadow-[0_0_6px_var(--neon)]" />
                  <p className="font-mono text-[10px] leading-relaxed text-neon-dim">{zoneMessage}</p>
                </div>

              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
