# Nucleosynth

Build a particle collider and work your way through the periodic table in this portrait browser game. Upgrade the collider, explore research in the lab and check the table to see which elements you have discovered.

## First session

Play in portrait. Start with the collider, then check the periodic table after a discovery. Compare the next collider upgrade with the research available in the lab before spending resources.

[Local setup](#run-locally) · [Balance and build checks](#development) · [Pages setup](#hosting)

## Run locally

Install Node.js 22 (used by CI) with npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open the URL printed by Vite, including the default `/atom-game/` path. For phone testing, use the network URL on the same trusted Wi-Fi. Both the development and preview scripts listen on network interfaces.

## Development

[The entry point](src/main.ts) starts the game stage and mounts the Preact interface. [The app](src/ui/App.tsx) connects the panels to the game state. Start with the balance simulation when adjusting progression, then play through the affected stages.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the Vitest suite once |
| `npm run typecheck` | Check TypeScript without emitting files |
| `npm run balance` | Run the progression simulation |
| `npm run build` | Type-check and produce a production build |
| `npm run preview` | Serve the built game locally |

## Hosting

The default base path matches GitHub Pages at `/atom-game/`. Set `BASE_PATH` before building for a different location. [Vite configuration](vite.config.ts) uses this path for both the installed app’s start URL and its scope. Check Settings for the build ID when comparing versions on a phone.
