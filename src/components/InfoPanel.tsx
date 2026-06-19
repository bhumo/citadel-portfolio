"use client"

import { useEffect, useRef, useState } from "react"
import {
  User, Briefcase, FolderOpen, Mail, GraduationCap,
  X, ExternalLink, MapPin, Phone, Globe,
} from "lucide-react"
import { useZoneId } from "./Companion"

// ── Resume data ───────────────────────────────────────────────────────────────

const PROFILE = {
  name:     "BHUMIKA GUPTA",
  role:     "Backend & Applied AI Engineer",
  email:    "bhumi.gupta89us@gmail.com",
  phone:    "706-765-9153",
  github:   "github.com/bhumo",
  linkedin: "linkedin.com/in/bhumo",
  website:  "bhumika-invory.vercel.app",
  location: "Atlanta, GA",
  status:   "Open to opportunities",
  bio:      "Architecting high-throughput LLM pipelines and multi-agent workflows. Bridges robust enterprise infrastructure (Java/Spring Boot, Kafka) with async AI ecosystems (FastAPI, LangGraph). Deploys secure autonomous agents with MCP integrations and strict human-in-the-loop guardrails.",
}

const EXPERIENCE = [
  {
    company:  "Softtechers LLC",
    role:     "Software Engineer — Backend & AI",
    period:   "Jan 2026 – Present",
    location: "Remote",
    bullets: [
      "LangGraph + MCP autonomous reasoning layer on Visa/Mastercard dispute pipeline — analyst handle time ↓45%",
      "OpenTelemetry tracing via MLflow & LangSmith; Arize Phoenix eval → hallucination drift ↓92%",
      "Async FastAPI + Mistral 7B on AWS Bedrock; Pydantic strict JSON — 1,500 concurrent requests, zero blocking",
      "Redis semantic caching over pgvector: evidence-assembly p95 730ms → 410ms at peak",
      "Spring Boot REST with idempotency keys, rate limiting & circuit breakers — 99.95% at 100k req/min",
    ],
  },
  {
    company:  "Changing The Present",
    role:     "Software Engineer",
    period:   "Sep 2025 – Jan 2026",
    location: "New York, NY",
    bullets: [
      "Kafka + asyncio/FastAPI NLP pipeline; SSE streams inference tokens to dashboards in real time",
      "Spring Boot microservices on AWS ECS Fargate — 97.9% uptime via auto-scaling",
      "JUnit + PyTest + Ragas in GitHub Actions — 90% code coverage, LLM context scored pre-deploy",
      "Dynamic request batching + shared encoder: NLP throughput ↑25%, latency 850ms → 630ms",
    ],
  },
  {
    company:  "WebCraft-IT",
    role:     "Software Engineer",
    period:   "Apr 2022 – Jul 2023",
    location: "Indore, India",
    bullets: [
      "Kafka + Spark Streaming on AWS — 100k+ daily events across 150 EdTech types, latency ↓30%",
      "PostgreSQL row-level security for 10k-user SaaS — eliminated cross-institution data leakage",
      "p95 dashboard loads ↑25%, DB CPU ↓40% via query optimizations & Redis read-path caching",
    ],
  },
  {
    company:  "Freshworks Inc.",
    role:     "Software Engineer",
    period:   "Mar 2021 – Mar 2022",
    location: "Chennai, India",
    bullets: [
      "Decomposed monolithic auth into Kafka-backed Spring Boot microservices — 1M+ daily requests, p95 ↓35%",
      "Custom Spring Security JWT + RBAC filter: unauthorized internal requests ↓25%",
      "OAuth2/OIDC SSO federation → 15% lift in top-tier enterprise account retention",
    ],
  },
]

const PROJECTS = [
  {
    name:        "StudyBuddy AI Agent",
    tech:        "LangGraph · Python · Pydantic · Langfuse · Ragas",
    description: "Multi-agent RAG platform with strict Pydantic output validation, sub-200ms hybrid retrieval, and Langfuse tracing for faithfulness scoring.",
    url:         "https://github.com/bhumo/ai_tutor_agent",
  },
  {
    name:        "Decentralized P2P Encrypted FS",
    tech:        "AES-256-CBC · RSA · DHT · Socket · async I/O",
    description: "Hybrid dual-key scheme with per-session isolation, push-based CA with real-time socket revocation over a DHT replica sync layer — 3× baseline throughput.",
    url:         "https://github.com/bhumo/decenter_p2p",
  },
]

const EDUCATION = [
  {
    degree:      "M.S. Computer Science — GPA 3.96 / 4.0",
    institution: "University of Georgia",
    period:      "Aug 2023 – May 2025",
    location:    "Athens, GA",
    notes:       "Machine Learning · Advanced Representation Learning · Trustworthy ML/AI · Data Science II",
  },
]

// ── Zone → panel config ───────────────────────────────────────────────────────

type PanelId = "center" | "north" | "south" | "east" | "west"

const CONTENT_ZONES: PanelId[] = ["center", "north", "south", "east", "west"]

const PANEL_META: Record<PanelId, { icon: React.ComponentType<{ className?: string }>; title: string; tag: string }> = {
  center: { icon: User,          title: "ABOUT ME",   tag: "PROFILE"      },
  north:  { icon: Briefcase,     title: "EXPERIENCE", tag: "WORK HISTORY" },
  south:  { icon: FolderOpen,    title: "PROJECTS",   tag: "PORTFOLIO"    },
  east:   { icon: Mail,          title: "CONTACT",    tag: "GET IN TOUCH" },
  west:   { icon: GraduationCap, title: "EDUCATION",  tag: "ACADEMIC"     },
}

// ── Sub-panels ────────────────────────────────────────────────────────────────

function AboutPanel() {
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <p className="font-mono text-lg font-bold tracking-widest text-neon">{PROFILE.name}</p>
        <p className="font-mono text-xs uppercase tracking-[0.28em] text-neon-dim">{PROFILE.role}</p>
      </div>

      <p className="font-mono text-sm leading-relaxed text-foreground/80">{PROFILE.bio}</p>

      <div className="space-y-2 border-t border-neon/20 pt-4">
        {[
          { icon: MapPin, label: PROFILE.location },
          { icon: Phone,  label: PROFILE.phone    },
        ].map(({ icon: Icon, label }) => (
          <div key={label} className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
            <Icon className="h-3 w-3 shrink-0 text-neon-dim" />{label}
          </div>
        ))}
      </div>

      <div className="space-y-2 border-t border-neon/20 pt-4">
        {[
          { label: "Email",    href: `mailto:${PROFILE.email}`,           text: PROFILE.email    },
          { label: "GitHub",   href: `https://${PROFILE.github}`,         text: PROFILE.github   },
          { label: "LinkedIn", href: `https://${PROFILE.linkedin}`,       text: PROFILE.linkedin },
          { label: "Site",     href: `https://${PROFILE.website}`,        text: PROFILE.website  },
        ].map(({ label, href, text }) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 font-mono text-xs text-neon transition-opacity hover:opacity-70"
          >
            <span className="w-16 shrink-0 text-muted-foreground">{label}</span>
            <span className="flex min-w-0 items-center gap-1 truncate">
              <span className="truncate">{text}</span>
              <ExternalLink className="h-2.5 w-2.5 shrink-0" />
            </span>
          </a>
        ))}
      </div>
    </div>
  )
}

function ExperiencePanel() {
  return (
    <div className="space-y-6">
      {EXPERIENCE.map((job, i) => (
        <div key={i} className="space-y-2">
          <div className="border-l-2 border-neon/60 pl-3">
            <p className="font-mono text-sm font-bold leading-snug text-foreground">{job.role}</p>
            <p className="font-mono text-xs font-semibold text-neon-dim">{job.company}</p>
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              {job.period} · {job.location}
            </p>
          </div>
          <ul className="space-y-1.5 pl-3">
            {job.bullets.map((b, j) => (
              <li key={j} className="flex gap-2 font-mono text-xs leading-relaxed text-foreground/70">
                <span className="mt-[5px] h-1 w-1 shrink-0 bg-neon" />
                {b}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function ProjectsPanel() {
  return (
    <div className="space-y-4">
      {PROJECTS.map((p, i) => (
        <a
          key={i}
          href={p.url}
          target="_blank"
          rel="noopener noreferrer"
          className="block border border-neon/25 bg-neon/[0.04] p-3 transition-all hover:border-neon/60 hover:bg-neon/10"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="font-mono text-sm font-bold text-foreground">{p.name}</p>
            <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-neon-dim" />
          </div>
          <p className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-neon-dim">{p.tech}</p>
          <p className="mt-1.5 font-mono text-xs leading-relaxed text-foreground/70">{p.description}</p>
        </a>
      ))}
    </div>
  )
}

function ContactPanel() {
  return (
    <div className="space-y-5">
      <div className="clip-hud border border-neon/40 bg-neon/10 p-4 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-neon-dim">Current Status</p>
        <p className="mt-1 font-mono text-sm font-bold text-neon">{PROFILE.status}</p>
      </div>

      <div className="space-y-3">
        {[
          { icon: Mail,         label: "Email",    href: `mailto:${PROFILE.email}`,           text: PROFILE.email    },
          { icon: Phone,        label: "Phone",    href: `tel:${PROFILE.phone}`,               text: PROFILE.phone    },
          { icon: ExternalLink, label: "GitHub",   href: `https://${PROFILE.github}`,         text: PROFILE.github   },
          { icon: ExternalLink, label: "LinkedIn", href: `https://${PROFILE.linkedin}`,       text: PROFILE.linkedin },
          { icon: Globe,        label: "Site",     href: `https://${PROFILE.website}`,        text: PROFILE.website  },
        ].map(({ icon: Icon, label, href, text }) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 border border-neon/20 bg-foreground/[0.03] px-4 py-3 font-mono text-xs transition-all hover:border-neon/60 hover:bg-neon/10"
          >
            <Icon className="h-3.5 w-3.5 shrink-0 text-neon-dim" />
            <span className="w-16 shrink-0 uppercase tracking-widest text-muted-foreground">{label}</span>
            <span className="truncate text-neon">{text}</span>
          </a>
        ))}
      </div>
    </div>
  )
}

function EducationPanel() {
  return (
    <div className="space-y-4">
      {EDUCATION.map((edu, i) => (
        <div key={i} className="space-y-3 border border-neon/25 p-4">
          <div className="border-l-2 border-neon/60 pl-3">
            <p className="font-mono text-sm font-bold text-foreground">{edu.degree}</p>
            <p className="font-mono text-xs font-semibold text-neon-dim">{edu.institution}</p>
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              {edu.period} · {edu.location}
            </p>
          </div>
          <div className="clip-hud border border-neon/20 bg-neon/[0.05] p-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-neon-dim">{">"} Coursework</p>
            <p className="mt-1 font-mono text-xs leading-relaxed text-foreground/75">{edu.notes}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

const PANEL_BODY: Record<PanelId, () => React.JSX.Element> = {
  center: AboutPanel,
  north:  ExperiencePanel,
  south:  ProjectsPanel,
  east:   ContactPanel,
  west:   EducationPanel,
}

// ── InfoPanel ─────────────────────────────────────────────────────────────────

export function InfoPanel() {
  const zoneId        = useZoneId()
  const [isOpen, setIsOpen] = useState(false)
  const prevZone      = useRef(zoneId)
  // tracks whether the user manually closed within the current zone
  const closedInZone  = useRef<string | null>(null)

  useEffect(() => {
    if (zoneId !== prevZone.current) {
      prevZone.current = zoneId
      closedInZone.current = null   // reset close-guard on zone change
      if ((CONTENT_ZONES as string[]).includes(zoneId)) setIsOpen(true)
    }
  }, [zoneId])

  function handleClose() {
    closedInZone.current = zoneId
    setIsOpen(false)
  }

  const panelId = (CONTENT_ZONES as string[]).includes(zoneId) ? (zoneId as PanelId) : null
  const meta    = panelId ? PANEL_META[panelId] : null
  const Body    = panelId ? PANEL_BODY[panelId] : null

  if (!meta || !Body || !isOpen) return null

  const Icon = meta.icon

  return (
    <div className="absolute inset-y-0 left-0 z-10 flex items-center pl-6 pointer-events-none">
      <div className="pointer-events-auto relative w-full max-w-sm">

        <div aria-hidden className="clip-hud pointer-events-none absolute -inset-1 bg-neon/25 blur-xl" />

        <div className="clip-hud relative bg-neon/60 p-[2px] shadow-[0_0_24px_-2px_var(--neon),0_0_60px_-12px_var(--neon)]">
          <div className="clip-hud relative overflow-hidden bg-card/50 backdrop-blur-xl">
            <div aria-hidden className="grid-lines pointer-events-none absolute inset-0 opacity-50" />
            <div aria-hidden className="animate-hud-sweep pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-neon/15 to-transparent" />

            <div className="relative p-5">

              <header className="mb-5 flex items-center justify-between gap-3 border-b border-neon/25 pb-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center bg-neon/15 text-neon shadow-[inset_0_0_10px_-3px_var(--neon)]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-mono text-sm font-bold uppercase tracking-[0.25em] text-neon">{meta.title}</h2>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{meta.tag}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close panel"
                  className="flex h-7 w-7 items-center justify-center border border-neon/30 text-neon-dim transition-colors hover:border-neon hover:text-neon"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </header>

              <div className="max-h-[60vh] overflow-y-auto pr-1 [scrollbar-width:none]">
                <Body />
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
