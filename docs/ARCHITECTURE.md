# Architecture

A static site, a set of local tools and three workflows. No server, no database, no paid service.

| Part | Where | Made with |
|---|---|---|
| Public site | `src/` | Astro, TypeScript, CSS. No UI framework: the interactive parts are small scripts |
| Charts and demos | `src/visualizations/`, `src/lib/stats.ts` | SVG, d3-scale, d3-geo |
| Player and evidence line | `src/player/`, `src/components/Player.astro`, `src/lib/trace.ts` | Native `<video>` |
| Published records | `content/` | JSON: productions, claims, sources, series, topics, corrections |
| Data | `data/raw/`, `data/derived/`, `data/provenance.json` | Raw files are kept as downloaded; derived files are rebuilt by `npm run data` |
| Research and rules | `research/naad/` | Python, standard library plus numpy and scipy |
| Films | `production/` | Canvas drawing in TypeScript, Playwright, ffmpeg, a local voice model |
| Studio | `studio/`, `research/naad/studio.py` | Plain HTML and JavaScript, served on 127.0.0.1 only |
| Private work | `workspace/` | Ignored by Git |

## How a claim travels

1. A raw file goes into `data/raw/` with its origin and licence in `data/provenance.json`.
2. `build_data.py` prepares the small files the site and films read.
3. `calc.py` starts again from the raw file and recomputes each number by another route.
4. `content/evidence/claims.json` states the claim and the value expected.
5. `gates.py` compares the two, checks that every number in a caption belongs to a claim, and fails the build if anything disagrees.
6. The page shows the claim, and the player ties it to a moment in the film.

## Choices

- **No React.** The brief allowed it for interactive parts. Six demos and a player did not need it, and pages stay light.
- **No Manim.** Films are drawn by functions of time in a browser canvas, so the website and films share fonts and code, and any single frame can be drawn by itself.
- **Base path.** The site lives under `/naad-forge/`. All links go through `url()` in `src/lib/content.ts`.
