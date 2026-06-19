# Citadel Portfolio

An interactive 3D portfolio built with Next.js 16, React Three Fiber, and VRM avatars. Walk through a cyberpunk hex grid world and explore different zones — each representing a section of Bhumika Gupta's work as a Backend & Applied AI Engineer.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| 3D Rendering | React Three Fiber v9 + Three.js |
| 3D Helpers | @react-three/drei |
| Avatar | @pixiv/three-vrm (VRM 1.0) |
| Styling | Tailwind CSS v4 |
| Language | TypeScript |

## Getting Started

```bash
npm install
npm run dev       # http://localhost:3000
npm run build     # production build
npm run lint      # ESLint
```

## Controls

| Input | Action |
|-------|--------|
| `W / ↑` | Walk forward |
| `S / ↓` | Walk backward |
| `A / ←` | Strafe left |
| `D / →` | Strafe right |
| Click + drag | Move in drag direction |

Walk into a **portal ring** to enter that zone.

## World Zones

| Direction | Zone | Theme |
|-----------|------|-------|
| North | Experience | LangGraph · FastAPI · Kafka pipelines |
| South | Projects | Featured project showcases |
| East | Contact | Signal tower + contact links |
| West | Education | Academic background |
| Center | Hub | Starting area |

## Project Structure

```
src/
  app/
    layout.tsx          # Root layout, fonts, metadata
    page.tsx            # Entry point
    globals.css         # Tailwind v4 + CSS theme tokens
  components/
    PortfolioCanvas.tsx # Main 3D scene, avatar, camera, hex grid
    CodeTerminal.tsx    # Animated code typing terminals (Experience zone)
    Companion.tsx       # Floating companion bot + zone tracking
    Compass.tsx         # Minimap / directional HUD
    InfoPanel.tsx       # Zone content overlay panel
    Portal.tsx          # Glowing portal rings with camera shake
    SkillCard.tsx       # Skills sidebar panel
    ZoneNPC.tsx         # NPC characters beside each portal
    ZoneParticles.tsx   # Per-zone particle systems
public/
  models/
    AvatarSample_B.vrm  # VRM 1.0 avatar with spring bone physics
```

## Avatar

The player character is a **VRM 1.0** model driven by procedural animation:
- Idle breathing (spine / chest oscillation)
- Walk cycle (leg swing, knee bend, arm counter-swing, hip bob)
- Spring bone physics for hair and secondary motion via `vrm.update(delta)`

## Author

**Bhumika Gupta** — Backend & Applied AI Engineer
[bhumi.gupta89@gmail.com](mailto:bhumi.gupta89@gmail.com)
