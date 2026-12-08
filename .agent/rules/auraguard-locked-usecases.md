# AuraGuard Hackathon Rules (Locked 3 Use Cases)

Source of truth: `aura-guard-locked-3-use-cases-20261206.md`

## 1. Architecture Rule: One Core, Three Thin Adapters
Build **one core** in `d:\react projects\AuraGuard` and layer **three thin adapters** on top (never build three separate projects):
- **Core:** `src/lib/threatEngine.ts` + 5 scenarios + Split-Screen Digital Twin Simulator (3D watch + waveforms + Parent Command Center) + Supabase (`devices`, `telemetry_logs`, `incident_alerts` + Realtime) + Groq/OpenRouter 2-sentence incident triage.
- **Adapter 1 (Deadline 11 Jan 2027 — Open Agentic Web):** Public conforming `.json` agent network file + browser `runtime` + interactive/agent-callable endpoints for `WatchSensorAgent`, `ThreatTriageAgent`, `ParentAlertAgent`, `RescueDispatchAgent` (Mozilla Otari where it fits; no fake usage; no forced AWS).
- **Adapter 2 (Deadline 25 Jan 2027 — Twilio Voice AI Track 1 Only):** AURA-GUARD Voice Rescue Line via Conversation Relay / Agent Connect (outbound Critical call + voice PIN strap unlock via Supabase + inbound status check; never hardcode phone numbers; never enter Track 2).
- **Adapter 3 (Deadline 27 Feb 2027 — Decentralize AI Round 2):**
  - **Nosana:** Off-device training, federated-learning aggregation, and open-inference layer only (NEVER claim Nosana runs on the watch).
  - **Arweave:** Immutable Critical alert (`Threat >= 80`) evidence record + audio clip SHA-256 hash + `"Verify on Arweave"` link in Parent Command Center (NEVER claim raw biometrics are stored on Arweave).
  - **MEXC:** Prize only — NO technical integration.

## 2. Excluded / Parked
- **QNX is NOT locked:** Do not build a QNX layer and do not mention or claim QNX in any UI, docs, or submission copy.

## 3. Honesty Guardrails (Mandatory in All UI Copy, Docs & Code)
- Do **not** claim real physical hardware is shipped, real children's data is collected, or a proven $15–$20 BOM—label hardware as *Target Hardware Architecture / Digital Twin Simulator* (bench prototype is Phase 2).
- Do **not** claim Nosana runs on the watch, Arweave stores raw biometrics, or Twilio calls real parents unless configured and tested live.
- Do **not** claim the $51,750 Decentralize AI pool is cash.
- Keep `APP_NAME` configurable in `src/lib/config.ts`.
