# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
npm run dev      # start dev server on localhost:3000
npm run build    # production build
npm run lint     # run ESLint
```

No test suite is configured yet.

## Stack and breaking changes

This project uses several libraries with **breaking API changes** from prior major versions — do not rely on training-data knowledge for these:

- **Next.js 16** (`next@16.2.9`) — App Router, React 19, and new caching APIs. Read `node_modules/next/dist/docs/` before writing Next.js code.
- **React 19** — concurrent features, new `use()` hook, `ref` as prop (no `forwardRef`).
- **Tailwind CSS v4** — config-free; uses `@import "tailwindcss"` instead of directives; theme tokens defined in CSS via `@theme inline {}`. No `tailwind.config.*` file.
- **@react-three/fiber v9** — works with React 19; canvas setup and hooks may differ from v8 docs.

## Architecture

```
src/app/              # Next.js App Router root
  layout.tsx          # Root layout — Geist fonts, full-height flex body
  page.tsx            # Home page (currently default scaffold)
  globals.css         # Tailwind v4 import + CSS custom properties for light/dark theme
public/
  models/my_avatar.glb  # 3D avatar model for Three.js scenes
```

**Three.js setup:** `three`, `@react-three/fiber`, and `@react-three/drei` are installed. The avatar GLB is served from `/models/my_avatar.glb`. Use `useGLTF` from `@react-three/drei` to load it. Any `<Canvas>` component must be a Client Component (`"use client"`).

**Styling:** Tailwind v4 with CSS variable tokens (`--color-background`, `--color-foreground`, `--font-sans`, `--font-mono`). Dark mode via `prefers-color-scheme` media query in `globals.css`. Do not create a `tailwind.config.*` file.

**Icons:** `lucide-react` is available.
