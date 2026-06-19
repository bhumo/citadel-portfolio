"use client"

import { usePlayerPos, useZoneId } from "./Companion"

// World bounds that the minimap covers
const WORLD_W = 22   // ±11 on X
const WORLD_D = 12   // ±6  on Z

// Zone colours matching PortfolioCanvas gate colours
const ZONE_COLOR: Record<string, string> = {
  center: "#00ffff",
  north:  "#8b5cf6",
  south:  "#f97316",
  east:   "#22c55e",
  west:   "#eab308",
  far:    "#334155",
}

const ZONES_GRID = [
  // row 0 — top
  { id: "north", label: "EXPERIENCE", col: 1, row: 0, colSpan: 1, rowSpan: 1, dir: "↑ N" },
  // row 1 — middle
  { id: "west",  label: "EDUCATION",  col: 0, row: 1, colSpan: 1, rowSpan: 1, dir: "← W" },
  { id: "center",label: "ABOUT",      col: 1, row: 1, colSpan: 1, rowSpan: 1, dir: ""    },
  { id: "east",  label: "CONTACT",    col: 2, row: 1, colSpan: 1, rowSpan: 1, dir: "→ E" },
  // row 2 — bottom
  { id: "south", label: "PROJECTS",   col: 1, row: 2, colSpan: 1, rowSpan: 1, dir: "↓ S" },
]

export function Compass() {
  const [px, pz]  = usePlayerPos()
  const zoneId    = useZoneId()

  // Map world coords to 0–1 range within the minimap
  const dotX = Math.max(0, Math.min(1, (px + WORLD_W / 2) / WORLD_W))
  const dotZ = Math.max(0, Math.min(1, (pz + WORLD_D / 2) / WORLD_D))

  const activeColor = ZONE_COLOR[zoneId] ?? "#00ffff"

  return (
    <div
      className="absolute bottom-5 left-1/2 z-10 -translate-x-1/2 pointer-events-none"
      aria-label="Zone minimap"
    >
      {/* outer frame */}
      <div
        className="clip-hud relative border p-[1px]"
        style={{ borderColor: `${activeColor}55`, boxShadow: `0 0 16px -4px ${activeColor}` }}
      >
        <div className="clip-hud bg-black/70 backdrop-blur-md p-2">

          {/* 3×3 zone grid */}
          <div className="grid grid-cols-3 gap-0.5" style={{ width: 174, height: 108 }}>
            {ZONES_GRID.map((z) => {
              const isActive = zoneId === z.id
              const color    = ZONE_COLOR[z.id]
              return (
                <div
                  key={z.id}
                  className="relative flex flex-col items-center justify-center"
                  style={{
                    gridColumn: z.col + 1,
                    gridRow:    z.row + 1,
                    border:     `1px solid ${color}${isActive ? "cc" : "33"}`,
                    background: isActive ? `${color}18` : "transparent",
                    transition: "all 0.3s",
                  }}
                >
                  <span style={{
                    fontFamily:    "monospace",
                    fontSize:      "7px",
                    letterSpacing: "0.15em",
                    textTransform: "uppercase",
                    color:         isActive ? color : `${color}88`,
                    lineHeight:    1.3,
                    textAlign:     "center",
                  }}>
                    {z.dir && <span style={{ display: "block", fontSize: "9px", marginBottom: 1 }}>{z.dir}</span>}
                    {z.label}
                  </span>
                  {isActive && (
                    <span style={{
                      position:   "absolute",
                      bottom:     2,
                      right:      2,
                      width:      4,
                      height:     4,
                      background: color,
                      borderRadius: "50%",
                      boxShadow:  `0 0 5px ${color}`,
                    }} />
                  )}
                </div>
              )
            })}
          </div>

          {/* Player dot overlay — positioned via world coords */}
          <div style={{ position: "absolute", top: 9, left: 9, width: 174, height: 108, pointerEvents: "none" }}>
            <div style={{
              position:     "absolute",
              left:         `${dotX * 100}%`,
              top:          `${dotZ * 100}%`,
              transform:    "translate(-50%, -50%)",
              width:        7,
              height:       7,
              borderRadius: "50%",
              background:   activeColor,
              boxShadow:    `0 0 8px ${activeColor}, 0 0 2px #fff`,
              border:       "1px solid #fff",
              transition:   "left 0.1s, top 0.1s",
            }} />
          </div>

        </div>
      </div>

      {/* Current zone label */}
      <div style={{
        marginTop:     4,
        textAlign:     "center",
        fontFamily:    "monospace",
        fontSize:      "9px",
        letterSpacing: "0.3em",
        textTransform: "uppercase",
        color:         activeColor,
        textShadow:    `0 0 8px ${activeColor}`,
      }}>
        {zoneId === "far" ? "VOID SPACE" : (
          zoneId === "center" ? "CENTRAL HUB" :
          zoneId === "north"  ? "EXPERIENCE ZONE" :
          zoneId === "south"  ? "PROJECTS ZONE" :
          zoneId === "east"   ? "CONTACT ZONE" :
          "EDUCATION ZONE"
        )}
      </div>
    </div>
  )
}
