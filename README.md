# AuraGuard

Interactive software digital twin and parent command center for an autonomous child-safety wearable.

> Brand name is configurable from a single constant (`APP_NAME`) in `src/lib/config.ts`.
> Note: This repository is a software simulator and reference hardware plan. Physical bench hardware comes in Phase 2.

## What this project includes

- **All-in-one showcase and live simulator (`src/app/page.tsx`):** Product overview, live 3D watch simulator, connectivity plan, biological threat tiers, and interactive hardware blueprint on a single scroll.
- **3D Smartwatch Digital Twin (`src/components/AuraWatch3D.tsx`):** Interactive Three.js watch with Closed Loop, Open Flat Band, and Exploded Hardware View modes, animated wrist clasp lock, optical heart sensor, and internal strap wire visualization.
- **Local Edge-AI Neural Classifier (`src/lib/threatEngine.ts`):** Combines a trained 2-layer neural network (`auraguard-tiny-mlp-v1` in `src/lib/edgeModelWeights.json`) with anti-tamper rules across 5 test scenarios (`Normal Walk`, `Park Running`, `Bad Touch / Panic`, `Silent 3x Wrist SOS`, and `Strap Cut Tamper`).
- **Parent Command Center (`src/components/SimulatorWorkspace.tsx`):** Threat Score gauge (`0-100`), Web Audio alarm, remote wrist clasp lock/unlock, OpenStreetMap Safe-Zone view, triggered 10s mic indicator, QR phone motion bridge (`/bridge/[sessionId]`), and plain-language alert summaries (`/api/triage`).
- **Supabase Realtime + Local DB Fallback:** Syncs device lock state and alert logs live via Supabase (`supabase/migrations/20261208000001_init.sql`), and falls back cleanly to local file storage (`.data/auraguard-db.json`) if remote tables are unavailable.

## Quick start

1. Install dependencies:
   ```powershell
   npm install
   ```

2. Configure environment variables by copying `.env.example` to `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_key
   GROQ_API_KEY=optional_groq_key
   OPENROUTER_API_KEY=optional_openrouter_key
   ```

3. Push the Supabase schema (if using remote sync):
   ```powershell
   npx supabase login
   npx supabase link --project-ref your_project_ref
   npx supabase db push --remote
   ```
   Alternatively, paste `supabase/001_init.sql` into the Supabase SQL Editor and run it.

4. Start the development server:
   ```powershell
   npm run dev
   ```
   Open `http://localhost:3000`.

## Scripts

- `npm run dev`: Start the Next.js development server.
- `npm test`: Run unit tests for `threatEngine.ts` and the trained neural classifier (`node --test`).
- `npm run typecheck`: Run TypeScript checks (`tsc --noEmit`).
- `npm run build`: Build the production Next.js bundle.
- `node scripts/train-edge-model.mjs`: Re-train the 2-layer neural network on 2,400 synthetic sensor windows and regenerate `src/lib/edgeModelWeights.json`.

## License

MIT
