"use client"

import { useState } from "react"
import { Cpu, Network, Workflow, Database, Boxes, GitBranch } from "lucide-react"

type Skill = {
  id: string
  name: string
  detail: string
  category: string
  level: number
  icon: React.ComponentType<{ className?: string }>
}

const SKILLS: Skill[] = [
  {
    id: "spring",
    name: "Java Spring Boot microservices",
    detail: "Distributed service mesh processing 100k requests/minute",
    category: "BACKEND",
    level: 96,
    icon: Boxes,
  },
  {
    id: "langgraph",
    name: "LangGraph autonomous reasoning",
    detail: "Stateful multi-agent reasoning & tool-calling graphs",
    category: "AI / ML",
    level: 92,
    icon: Workflow,
  },
  {
    id: "kafka",
    name: "Apache Kafka data streams",
    detail: "High-throughput event pipelines & exactly-once delivery",
    category: "STREAMING",
    level: 90,
    icon: Network,
  },
  {
    id: "vector",
    name: "Vector retrieval & RAG",
    detail: "Embedding stores, hybrid search & context orchestration",
    category: "AI / ML",
    level: 88,
    icon: Database,
  },
  {
    id: "infra",
    name: "Cloud-native CI/CD",
    detail: "Kubernetes, GitOps & observability at scale",
    category: "INFRA",
    level: 85,
    icon: GitBranch,
  },
]

export function SkillCard() {
  const [activeId, setActiveId] = useState<string>(SKILLS[0].id)
  const active = SKILLS.find((s) => s.id === activeId) ?? SKILLS[0]

  return (
    <div className="relative w-full max-w-2xl">
      {/* Outer neon glow halo */}
      <div
        aria-hidden
        className="clip-hud absolute -inset-1 bg-neon/30 blur-xl"
      />

      {/* Neon border layer */}
      <div className="clip-hud relative bg-neon/70 p-[2px] shadow-[0_0_24px_-2px_var(--neon),0_0_60px_-12px_var(--neon)]">
        {/* Frosted glass body */}
        <div className="clip-hud relative overflow-hidden bg-card/40 backdrop-blur-xl">
          {/* internal grid + sweep */}
          <div aria-hidden className="grid-lines pointer-events-none absolute inset-0 opacity-60" />
          <div
            aria-hidden
            className="animate-hud-sweep pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-neon/15 to-transparent"
          />

          <div className="relative p-6 sm:p-8">
            {/* Header */}
            <header className="mb-6 flex items-center justify-between gap-4 border-b border-neon/25 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center bg-neon/15 text-neon shadow-[inset_0_0_12px_-4px_var(--neon)]">
                  <Cpu className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-mono text-sm font-bold uppercase tracking-[0.25em] text-neon">
                    Operator Profile
                  </h2>
                  <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
                    AI · Software Engineering
                  </p>
                </div>
              </div>
              <span className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-neon">
                <span className="h-2 w-2 animate-pulse bg-neon shadow-[0_0_8px_var(--neon)]" />
                Online
              </span>
            </header>

            {/* Skill grid */}
            <ul className="grid gap-2" role="listbox" aria-label="Technical skills">
              {SKILLS.map((skill) => {
                const isActive = skill.id === activeId
                const Icon = skill.icon
                return (
                  <li key={skill.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => setActiveId(skill.id)}
                      className={`group flex w-full items-center gap-4 border px-4 py-3 text-left transition-all duration-200 ${
                        isActive
                          ? "border-neon/70 bg-neon/10 shadow-[inset_0_0_18px_-6px_var(--neon)]"
                          : "border-border/60 bg-foreground/[0.02] hover:border-neon/40 hover:bg-neon/5"
                      }`}
                    >
                      <Icon
                        className={`h-5 w-5 shrink-0 transition-colors ${
                          isActive ? "text-neon" : "text-muted-foreground group-hover:text-neon-dim"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="truncate font-mono text-sm font-medium text-foreground">
                            {skill.name}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] uppercase tracking-widest text-neon-dim">
                            {skill.category}
                          </span>
                        </div>
                        {/* stat bar */}
                        <div className="mt-2 flex items-center gap-2">
                          <div className="h-1.5 flex-1 bg-border/70">
                            <div
                              className="h-full bg-neon shadow-[0_0_8px_var(--neon)] transition-all duration-500"
                              style={{ width: `${skill.level}%` }}
                            />
                          </div>
                          <span className="w-9 text-right font-mono text-[10px] text-muted-foreground">
                            {skill.level}
                          </span>
                        </div>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>

            {/* Detail readout */}
            <div className="clip-hud mt-6 border border-neon/30 bg-neon/[0.06] p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-neon-dim">
                {">"} System Readout
              </p>
              <p className="mt-1 font-mono text-sm leading-relaxed text-foreground">
                {active.detail}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
