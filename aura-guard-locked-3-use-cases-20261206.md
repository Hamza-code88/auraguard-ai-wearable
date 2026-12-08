# AURA-GUARD — Locked 3 Hackathons: Sponsor Tools & Exact Use Cases

Prepared 6 Dec 2026. Locked 3 only. QNX is **NOT** locked — see §5.

## The one rule for all three

Build **one core, three thin adapters**. Do not build three projects.

| Core piece | What it is | Reused by |
|---|---|---|
| `lib/threatEngine.ts` | Multi-sensor fusion: PPG HR/HRV + GSR + 6-axis IMU → Threat Score 0–100, false-alarm filter (play vs panic) | All 3 |
| Digital Twin Simulator (Next.js 15, TypeScript, Tailwind) | Split-screen: left = 3D watch + live BPM/GSR/IMU waveforms + 5 scenario triggers; right = Parent Command Center (map, Safe Zone, gauge, strap lock/unlock, incident log) | All 3 |
| Supabase backend | Tables `devices`, `telemetry_logs`, `incident_alerts` + Realtime channels | All 3 |
| Parent Companion App (React Native / Expo) | Child status, live BPM/GSR, Safe-Zone map, Slide-to-Lock/Unlock, DND-bypass siren | All 3 (demo) |
| LLM incident summarizer (Groq / OpenRouter) | Telemetry spike → 2-sentence plain-language summary for the parent | All 3 |

Each hackathon below adds **one adapter layer** on top of this core — nothing else changes.

---

## 1. PRIMARY — Decentralize AI Hackathon, Round 2 (HackerNoon)

- **Deadline:** 27 Feb 2027. **Entry:** HackerNoon blog post (write → tag → build).
- **Sponsors:** Nosana, Arweave, MEXC.
- **Prize — read this first:** $51,750+ is **total value, not cash**. $41,750 Nosana compute credits ($70 × 500 participants + $450 × 15 winners), $2,500 Arweave storage credits, $2,500 AR cash prizes, $5,000 MEXC MX token rewards. Winners' cash/token total is only $7,500. Grand prize: `decentralizeai.tech` domain ownership. Every eligible participant gets $70 in Nosana credits.

### 1A. Nosana — decentralized GPU compute (exact use)
- **Tool:** Nosana decentralized GPU network + the $70 participant compute credits.
- **Where in the project:** the *training / aggregation* side, **not** on the watch.
  1. Train / fine-tune the lightweight anomaly-detection model on synthetic + bench-sensor data on Nosana GPUs.
  2. Run federated-learning aggregation: each watch improves locally, only model updates (never raw biometrics) are aggregated on Nosana.
  3. Run open-inference jobs for the HackerNoon demo (model served from decentralized compute, not a Big Tech cloud).
- **What to show judges:** architecture diagram + logs proving the model was trained / run on Nosana, and a line in the article: "raw heart-rate, sweat and audio never leave the device; only encrypted alert packets and model updates leave it."
- **Do NOT claim:** that Nosana runs *on* the watch, or that the watch itself uses Nosana at runtime. It does not — Nosana is the off-device compute layer.

### 1B. Arweave — permanent, tamper-proof incident record (exact use)
- **Tool:** Arweave permanent storage + the $2,500 Arweave storage credits.
- **Where in the project:** the *incident evidence* layer, after a Critical alert (Threat Score ≥ 80).
  1. On a Critical alert, write one immutable record to Arweave: threat score + breakdown, timestamp, GPS, strap status, model version, and a **hash** of the 10–15 s audio clip.
  2. Store the audio clip itself only with parent consent, encrypted; the Arweave record is the proof, not the surveillance tape.
  3. Parent / school / investigator can later verify the record was never altered — this is the trust argument for a child-safety product.
- **What to show judges:** one real Arweave transaction ID in the article + a "Verify on Arweave" link in the Parent Command Center incident log.
- **Do NOT claim:** that raw biometric streams are stored on Arweave. They are not — only the incident record and hashes are.

### 1C. MEXC — no technical integration
- MEXC MX token rewards are a prize, not a tool. Do not force a MEXC integration into the product. Mention it only in the prize section of the post.

### 1D. The Decentralize angle (the article's thesis)
> "A child-safety watch must not become a surveillance device. AURA-GUARD runs inference locally (ONNX Runtime Web / Ollama-style local model), keeps raw biometrics on the device, aggregates learning federatedly on Nosana, and proves incidents permanently on Arweave. Privacy is the architecture, not a setting."

### Submission checklist
- [ ] HackerNoon post with the Decentralize AI tags, architecture diagram, live demo link (Vercel), public GitHub repo
- [ ] Nosana job / credits actually claimed and referenced (job ID or screenshot)
- [ ] At least one Arweave transaction ID for a Critical incident
- [ ] Demo video showing: Normal Walk → Park Running (false-alarm test, no alert) → Bad Touch / Panic (Critical alert + Arweave record)

---

## 2. SECONDARY — Open Agentic Web Challenge (Devpost, Cognizant)

- **Deadline:** 11 Jan 2027, 16:00 UTC. **Earliest deadline — build this adapter first.**
- **Sponsors / tech:** Cognizant AI Lab, MIT Media Lab NANDA, Mozilla Otari, AWS, UT Austin.
- **Prize:** $10,000 cash + $3,000 Mozilla Otari credits ($13,000 headline). 1st $5,000, 2nd $3,000, 3rd $2,000.

### The required shape (non-negotiable)
A working **open agentic website** built with standard open web technologies, conforming to the open agentic web specification:
- a publicly accessible conforming `.json` file describing an agent network and its capabilities
- a `runtime` file that runs the agent network in the browser
- an interface that lets users *or other agents* interact with the network
- everything open source; demo video < 2 minutes, in a browser, explained by the entrant (not AI-generated)

### The agent network (exact use — 4 agents, one core)
| Agent | Capability (in the `.json`) | What it does in the demo |
|---|---|---|
| `WatchSensorAgent` | Publishes live BPM / HRV / GSR / IMU telemetry | Streams the Digital Twin's simulated sensor data |
| `ThreatTriageAgent` | Runs `threatEngine.ts`, returns Threat Score 0–100 + state (Safe / Play / Elevated / Critical) | Turns telemetry into a decision, with the false-alarm filter visible |
| `ParentAlertAgent` | Sends Critical alerts, shows incident summary, toggles strap lock/unlock | The Parent Command Center, as an agent other agents can call |
| `RescueDispatchAgent` | On Critical: shares live GPS + Safe-Zone status + incident summary with a trusted contact | The multi-step rescue action — no human input needed after the trigger |

- **Discovery:** each agent is discoverable through the `.json` network file, so another agentic website could call `ThreatTriageAgent` or `RescueDispatchAgent` directly. That discoverability is what the judges score — a single-page demo with no network file fails the spec.
- **Mozilla Otari:** the browser agent runtime. Use it as the runtime for the network where it fits, and claim the Otari credits in the prize breakdown. If Otari blocks a step, say so in the submission — do not fake Otari usage.
- **AWS:** hosting / infra support only. The demo can stay on Vercel; AWS is not a required integration. Do not add AWS just to name-drop it.

### Submission checklist
- [ ] Public agentic website URL with conforming `.json`, `runtime`, and user/agent interface
- [ ] All 4 agents listed and callable in the network file
- [ ] Demo video < 2 min, in-browser, entrant explaining it
- [ ] Public repo + screenshots on Devpost before 11 Jan 2027, 16:00 UTC

---

## 3. THIRD — Twilio Voice AI Hackathon 2027 (Devpost)

- **Deadline:** 25 Jan 2027, 5:00 PM PT. **Track 1 only: The Voice AI Agent.**
- **Sponsor / tools (mandatory):** Twilio — **Conversation Relay** or **Agent Connect (recommended)**, or Media Streams / Elastic SIP Trunking — paired with an AI backend (Gemini / Groq / OpenAI via your existing stack).
- **Prize:** $30,000 cash. Track 1: 1st $7,500, 2nd $3,000. Track 2 (Voice-First NPC): same — **do not enter Track 2**. Six honourable mentions $1,500 each (10 cash prizes total). Only 232 registrants on 2 Dec 2026 — the best cash-per-entrant ratio of the three.

### The exact use case (Track 1 — a hotline that does real work)
**AURA-GUARD Voice Rescue Line: when the watch detects a Critical threat, a real voice AI agent phones the parent and acts.**

Step-by-step flow:
1. **Trigger:** `threatEngine.ts` hits Threat Score ≥ 80 (GSR spike + HRV shock + IMU jerk/freeze + outside Safe Zone), or the child says "bachao / help / mama" (voice-distress keyword).
2. **Outbound call:** Twilio (Conversation Relay / Agent Connect) calls the parent's phone. The voice agent speaks the LLM incident summary in plain language: *"Critical alert. Sudden panic signature detected outside the School Safe Zone. Strap is still locked. Location…"*
3. **Parent replies by voice — no app needed:**
   - *"Talk to my child"* → agent bridges the call to the watch / plays a reassurance message
   - *"Call the emergency contact"* → agent dials the trusted contact and shares live GPS
   - *"Unlock the strap"* → agent asks for the parent PIN, then sends the unlock command via Supabase Realtime
4. **Inbound too:** the parent can dial the Twilio number any time and the agent reports the child's current status (Safe / location / last threat score).
5. **Child side:** if the child speaks to the watch, the voice agent listens, confirms ("Are you okay?"), and escalates if there is no safe answer.

### What to build (adapter only)
- Twilio phone number + Conversation Relay / Agent Connect flow + AI backend prompt for the Rescue Line agent
- One new Supabase edge route: Critical alert → Twilio outbound call (with parent phone from the Parent App, never hardcoded in the repo)
- Demo: a **live call on camera** — threat triggered in the simulator → parent's phone rings → voice agent speaks → parent answers by voice

### Submission checklist
- [ ] Working voice agent built with Conversation Relay or Agent Connect (or Media Streams / Elastic SIP)
- [ ] Text description: what the agent does, who it is for, how it uses Twilio
- [ ] Public code repo (GitHub/GitLab/Bitbucket) with an open-source licence visible at the top
- [ ] Public YouTube demo video < 3 minutes showing a live call end-to-end
- [ ] Phone number used, provided so judges can dial in (or a hosted trigger/link for an outbound call)
- [ ] Submit on Devpost before 25 Jan 2027, 5:00 PM PT

---

## 4. Build order — 14 days, one core

| Days | Work | Hackathon it unlocks |
|---|---|---|
| 1–3 | `threatEngine.ts` + 5 scenarios + false-alarm filter (Normal Walk / Park Running / Panic / 3× Wrist SOS / Strap Cut) | All 3 |
| 4–6 | Split-screen simulator + Parent Command Center + Supabase Realtime | All 3 |
| 7–8 | Agentic adapter: `.json` network + runtime + 4 agents | Open Agentic Web (11 Jan) |
| 9–11 | Twilio adapter: Rescue Line agent + outbound-call route + live-call test | Twilio (25 Jan) |
| 12–13 | Demo videos (< 2 min Agentic, < 3 min Twilio) + Devpost submissions | Agentic + Twilio |
| 14 | Buffer + Decentralize AI draft: Nosana job + Arweave record + HackerNoon post outline | Decentralize AI (27 Feb) |

Start after the Oasis pizza delivery (due 15 Dec 2026). The Decentralize AI post can be finished any time before 27 Feb — it reuses the same demo.

## 5. What is NOT in the locked 3 — QNX (parked)

Gemini's QNX use case is real engineering (deterministic real-time safety loop, sub-100 ms strap-cut interrupt on QNX 8.0), but **QNX is not locked**: it requires a QNX 8.0 build, its deadline (15 Dec 2026) clashes with the Oasis submission, and the Next.js twin does not qualify as-is. Park it. Do not build a QNX layer now, and do not claim QNX in any of the three submissions above.

## 6. Honesty guardrails (do not break these in any submission)

- Do not claim real hardware, real children's data, or a proven $15–$20 BOM. The twin is a simulator; the bench prototype is Phase 2.
- Do not claim Nosana runs on the watch, Arweave stores raw biometrics, or Twilio is already calling real parents. Show exactly what was built and tested.
- Do not claim the $51,750 Decentralize AI pool is cash. Use the breakdown in §1.
- Do not submit the same Devpost text verbatim to all three — each submission must name that hackathon's required tool and show it working.
