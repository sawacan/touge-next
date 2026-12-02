# Touge Next / 峠ネクスト

Prototype **0.0.1** — PlayCanvas Engine + TypeScript + Vite.

## Current scope

- Minimal 3D garage scene with placeholder vehicle
- Lighting, camera, orbit touch / mouse control, FPS readout
- Landscape-friendly responsive HUD
- No physical vehicle handling or course yet

The placeholder is **not** the actual S14 model. This repository is distinct from `touge-battle`.

## Run

```sh
npm install
npm run dev
```

Open the forwarded Vite port in a browser. For production, `npm run build` generates `dist/`; the Vite base path is `/touge-next/` for GitHub Pages deployment when configured.

## Note on PlayCanvas Editor

This engine-first prototype does **not** automatically populate the separate PlayCanvas Editor project. Editor synchronization/MCP is an independent integration task.
