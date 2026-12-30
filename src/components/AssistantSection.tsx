"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  getSimulatorSyncState,
  subscribeSimulatorSyncState,
} from "@/lib/simulatorSync";
import { getCanonicalScenarioSnapshot } from "@/lib/scenarios";
import type { ScenarioId } from "@/lib/types";
import {
  AgentGraphInspector,
  type AgentOriginItem,
  type InspectorTraceEvent,
} from "@/components/AgentGraphInspector";

declare global {
  interface Window {
    __nsweb?: {
      engine: unknown;
      trace: unknown;
      manifest: unknown;
      review: unknown;
    };
  }
}

interface RuntimeTraceEvent extends InspectorTraceEvent {
  phase?: string;
  kind?: string;
  tool?: string;
  preview?: string;
  args?: Record<string, unknown>;
}

const DEFAULT_ORIGINS: AgentOriginItem[] = [
  {
    name: "AuraGuard Front Agent",
    role: "Routes requests to specialist watch agents",
    tools: ["WatchSensorAgent", "ThreatTriageAgent", "ParentAlertAgent", "RescueDispatchAgent"],
    accent: "slate",
  },
  {
    name: "WatchSensorAgent",
    role: "Reads simulator state, switches scenarios, toggles clasp",
    tools: [
      "get_watch_state",
      "select_demo_scenario",
      "set_demo_strap_lock",
      "analyze_demo_scenario",
    ],
    accent: "blue",
  },
  {
    name: "ThreatTriageAgent",
    role: "Runs deterministic threat-triage scoring & false-alarm filter",
    tools: ["analyze_demo_scenario", "get_watch_state"],
    accent: "amber",
  },
  {
    name: "ParentAlertAgent",
    role: "Builds synthetic parent alert preview (smsSent: false)",
    tools: ["build_parent_alert_preview", "analyze_demo_scenario"],
    accent: "indigo",
  },
  {
    name: "RescueDispatchAgent",
    role: "Builds synthetic rescue package preview (no real 911 call)",
    tools: ["build_rescue_package_preview", "analyze_demo_scenario"],
    accent: "green",
  },
];

interface RuntimeTraceBus {
  addEventListener: (
    type: string,
    listener: (evt: CustomEvent<RuntimeTraceEvent>) => void
  ) => void;
  removeEventListener?: (
    type: string,
    listener: (evt: CustomEvent<RuntimeTraceEvent>) => void
  ) => void;
}

interface RuntimeIndexModule {
  boot: (
    selector: string | HTMLElement,
    opts: Record<string, unknown>
  ) => Promise<{
    engine: unknown;
    trace: RuntimeTraceBus;
    manifest: unknown;
    review?: unknown;
  }>;
}

const WELCOME_MESSAGE =
  "Ask me about the simulated watch or test a safety scenario.";

const SAMPLE_COMMANDS = [
  "What is the current watch state?",
  "Switch the demo to park running.",
  "Preview a panic alert.",
];

const KNOWN_SCENARIOS: ScenarioId[] = [
  "normal_walk",
  "park_running",
  "bad_touch_panic",
  "silent_wrist_sos",
  "strap_cut_tamper",
];

function extractScenarioFromTraceEvent(
  ev: RuntimeTraceEvent
): ScenarioId | null {
  const argScenario = ev.args?.scenario;
  if (
    typeof argScenario === "string" &&
    (KNOWN_SCENARIOS as string[]).includes(argScenario)
  ) {
    return argScenario as ScenarioId;
  }
  if (typeof ev.preview === "string") {
    for (const id of KNOWN_SCENARIOS) {
      if (ev.preview.includes(`"${id}"`)) {
        return id;
      }
    }
  }
  return null;
}

class AssistantErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "Unexpected error" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section
          id="assistant"
          className="border-t border-[#E5E7EB] bg-white py-10"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-4 text-[13.5px] text-[#475569]">
              Assistant could not initialize ({this.state.message}). The 3D
              watch and Parent Phone simulator above remain fully operational.
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function sanitizeLiteralBrNodes(container: HTMLElement) {
  const msgs = container.querySelectorAll(".ns-msg");
  msgs.forEach((msg) => {
    const walker = document.createTreeWalker(msg, NodeFilter.SHOW_TEXT);
    const toFix: Text[] = [];
    let current = walker.nextNode();
    while (current) {
      if (
        current.nodeType === Node.TEXT_NODE &&
        current.nodeValue &&
        /<br\s*\/?>/i.test(current.nodeValue)
      ) {
        toFix.push(current as Text);
      }
      current = walker.nextNode();
    }
    for (const txt of toFix) {
      const parts = (txt.nodeValue ?? "").split(/<br\s*\/?>/gi);
      const frag = document.createDocumentFragment();
      parts.forEach((part, idx) => {
        if (idx > 0) frag.appendChild(document.createElement("br"));
        if (part) frag.appendChild(document.createTextNode(part));
      });
      txt.parentNode?.replaceChild(frag, txt);
    }
  });
}

function AssistantSectionInner() {
  const mountHostRef = useRef<HTMLDivElement>(null);
  const bootedRef = useRef(false);
  const [statusText, setStatusText] = useState(
    "Connecting the assistant… You can still use the 3D watch simulator directly."
  );
  const [syncedState, setSyncedState] = useState(() => getSimulatorSyncState());
  const [traceEvents, setTraceEvents] = useState<InspectorTraceEvent[]>([]);

  useEffect(() => {
    return subscribeSimulatorSyncState((next) => {
      setSyncedState(next);
    });
  }, []);

  useEffect(() => {
    const host = mountHostRef.current;
    if (!host || bootedRef.current) return;
    if (host.querySelector("#agent-app[data-nsdeploy-ui]")) return;
    bootedRef.current = true;

    let cancelled = false;
    const observers: MutationObserver[] = [];
    let adapterTimer: number | null = null;
    let traceFlushRaf: number | null = null;
    const pendingTraceEvents: InspectorTraceEvent[] = [];

    // Populate slots imperatively so React reconciliation never touches runtime-mutated DOM
    host.innerHTML = `
      <div id="agent-app">
        <div data-ns-slot="header"></div>
        <div class="assistant-panels">
          <div data-ns-slot="chat"></div>
          <div data-ns-slot="agents"></div>
        </div>
        <details class="ns-settings">
          <summary>⚙ Advanced Settings &amp; BYOK Providers</summary>
          <div class="ns-adv-note">
            <span>Server Groq inference runs by default with rate limits. Optional: paste a personal BYOK key below.</span>
            <button type="button" id="ag-open-dev-trace" class="ns-adv-devbtn" hidden></button>
          </div>
          <div data-ns-slot="settings"></div>
        </details>
      </div>
    `;

    const appEl = host.querySelector("#agent-app") as HTMLElement | null;
    if (!appEl) return;

    (async () => {
      try {
        const modelsCheckPromise = fetch("/api/llm/v1/models", {
          cache: "no-store",
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null) as Promise<{ defaultConfigured?: boolean } | null>;

        const runtimeUrl = `${window.location.origin}/runtime/index.js`;
        const [mod, modelsInfo] = await Promise.all([
          import(/* webpackIgnore: true */ runtimeUrl) as Promise<RuntimeIndexModule>,
          modelsCheckPromise,
        ]);

        if (cancelled) return;
        const nsweb = await mod.boot(appEl, {
          originUrl: window.location.origin,
          sandboxWorkerUrl: "/runtime/sandbox-worker.js",
        });

        if (cancelled) return;
        window.__nsweb = {
          engine: nsweb.engine,
          trace: nsweb.trace,
          manifest: nsweb.manifest,
          review: nsweb.review ?? null,
        };
        setStatusText("");

        const defaultGroqReady = modelsInfo?.defaultConfigured === true;
        const modelsCheckFailed = modelsInfo === null;
        const activeByokKey = String(
          (nsweb.engine as { byokKey?: string })?.byokKey || ""
        ).trim();

        // Offer a 1-click switch back to server Groq whenever an old browser-saved BYOK key overrides the site default
        if (defaultGroqReady && activeByokKey) {
          const headerEl = appEl.querySelector(".ns-header");
          if (headerEl && !headerEl.querySelector("#ag-reset-site-ai")) {
            const resetBtn = document.createElement("button");
            resetBtn.type = "button";
            resetBtn.id = "ag-reset-site-ai";
            resetBtn.className = "ns-adv-devbtn";
            resetBtn.textContent = "Use Built-in Server Groq";
            resetBtn.title =
              "Clear your browser-saved personal API key and use AuraGuard's server Groq router.";
            resetBtn.addEventListener("click", () => {
              try {
                localStorage.removeItem("nsweb-byok-profiles-v1");
                localStorage.removeItem("nsweb-byok-key");
                sessionStorage.removeItem("nsweb-byok-tab-key");
                sessionStorage.removeItem("nsweb-byok-key");
                sessionStorage.removeItem("nsweb-byok-router");
                sessionStorage.removeItem("nsweb-byok-model");
                document.cookie =
                  "nsweb_byok_profiles_v1=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
              } catch {}
              window.location.reload();
            });
            headerEl.appendChild(resetBtn);
          }
        }

        // Adapter polish: fix labels, welcome copy, sample chips, AI Ready badge, and strip dots/localhost noise
        let adapterBusy = false;
        const applyUiAdapter = () => {
          if (adapterBusy) return;
          adapterBusy = true;
          try {
            const badge = appEl.querySelector(".ns-llmbadge") as HTMLElement | null;
            if (badge) {
              if (
                badge.classList.contains("pending") ||
                badge.textContent?.includes("awaiting verification") ||
                badge.textContent?.includes("API key required")
              ) {
                if (activeByokKey) {
                  badge.className = "ns-llmbadge ai-ready";
                  badge.textContent = "BYOK active";
                  badge.title =
                    "Using your browser-saved personal API key. Not yet verified by a response.";
                } else if (defaultGroqReady) {
                  badge.className = "ns-llmbadge ai-ready";
                  badge.textContent = "Available";
                  badge.title =
                    "Default server-side Groq endpoint is configured. First reply confirms live connectivity.";
                } else {
                  badge.className = "ns-llmbadge error";
                  badge.textContent = modelsCheckFailed
                    ? "Unavailable"
                    : "Key missing";
                  badge.title = modelsCheckFailed
                    ? "Could not reach /api/llm/v1/models right now. You can use the 3D simulator or enter a BYOK key below."
                    : "GROQ_API_KEY is not configured on this server. Open Advanced Settings to enter a BYOK key.";
                }
              } else if (badge.classList.contains("real")) {
                if (badge.textContent !== "Connected") {
                  badge.textContent = "Connected";
                  badge.title = "Verified live response from the active AI provider.";
                }
              } else if (badge.textContent?.includes("●")) {
                badge.textContent = badge.textContent.replace(/●\s*/g, "").trim();
              }
            }

            const firstBotMsg = appEl.querySelector(
              "#ns-msgs > .ns-msg.bot"
            ) as HTMLElement | null;
            if (firstBotMsg) {
              const expectedText =
                defaultGroqReady || activeByokKey
                  ? WELCOME_MESSAGE
                  : modelsCheckFailed
                    ? "AI assistant status could not be checked right now. You can retry, enter a BYOK key below, or use the simulator."
                    : "Server Groq key is not configured right now. Enter a BYOK key in Advanced Settings below or use the simulator.";
              if (firstBotMsg.textContent !== expectedText) {
                firstBotMsg.textContent = expectedText;
              }
            }

            appEl.querySelectorAll("#ns-anodes .ns-anode").forEach((card) => {
              const nameEl = card.querySelector(".ns-aname");
              const roleEl = card.querySelector(".ns-arole");
              if (nameEl && nameEl.textContent !== "AuraGuard Front Agent") {
                nameEl.textContent = "AuraGuard Front Agent";
              }
              if (roleEl && roleEl.textContent === "your concierge") {
                roleEl.textContent = "Safety coordinator";
              }
            });

            appEl.querySelectorAll("#ns-nodes .ns-tbox.root > span").forEach((sp) => {
              if (sp.textContent === "AuraGuardFrontAgent") {
                sp.textContent = "AuraGuard Front Agent";
              }
            });

            // Strip @ localhost:3000 / host noise from Developer logs, message meta, and modal headers
            appEl
              .querySelectorAll("#ns-rows .ns-line, .ns-modal-card .ns-mrole, .ns-msg .ns-meta")
              .forEach((el) => {
                if (
                  el.textContent &&
                  /(localhost|127\.0\.0\.1|@|key:|via\s+\/api\/llm\/v1)/i.test(el.textContent)
                ) {
                  const prevHtml = el.innerHTML;
                  const nextHtml = prevHtml
                    .replace(/\s*@\s*(?:localhost|127\.0\.0\.1)(?::\d+)?/gi, "")
                    .replace(/https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/gi, "")
                    .replace(/(?:\s*via\s+\/api\/llm\/v1)?\s*·\s*key:\s*[^<]+/gi, "")
                    .replace(/\s*via\s+\/api\/llm\/v1\s*/gi, " ")
                    .replace(/^\s*·\s*|\s*·\s*$/g, "");
                  if (nextHtml !== prevHtml) {
                    el.innerHTML = nextHtml;
                  }
                }
              });

            sanitizeLiteralBrNodes(appEl);
          } finally {
            adapterBusy = false;
          }
        };

        const scheduleAdapter = () => {
          if (adapterTimer !== null || cancelled) return;
          adapterTimer = window.setTimeout(() => {
            adapterTimer = null;
            if (!cancelled) applyUiAdapter();
          }, 120);
        };

        applyUiAdapter();

        // Trace listener is strictly read-only visualization — only authorized
        // website_select_demo_scenario actions mutate active simulator state.
        // Batch updates via rAF so rapid token/trace bursts never freeze the UI.
        nsweb.trace?.addEventListener("event", (e) => {
          const ev = e.detail;
          if (!ev || ev.phase === "update") return;
          pendingTraceEvents.push({ ...ev });
          if (traceFlushRaf === null) {
            traceFlushRaf = window.requestAnimationFrame(() => {
              traceFlushRaf = null;
              if (cancelled || pendingTraceEvents.length === 0) return;
              const batch = pendingTraceEvents.splice(0, pendingTraceEvents.length);
              setTraceEvents((prev) => [...prev, ...batch].slice(-120));
            });
          }
        });

        const newChatBtn = appEl.querySelector("#ns-newchat");
        newChatBtn?.addEventListener("click", () => {
          setTraceEvents([]);
        });

        const inputA11y = appEl.querySelector("#ns-input") as HTMLInputElement | null;
        if (inputA11y && !inputA11y.getAttribute("aria-label")) {
          inputA11y.setAttribute(
            "aria-label",
            "Ask AuraGuard about the simulated watch or a safety scenario"
          );
        }

        // Inject crisp sample-command buttons once above the input bar
        const chatContainer = appEl.querySelector(".ns-chat");
        const inputBar = appEl.querySelector(".ns-inputbar");
        if (
          chatContainer &&
          inputBar &&
          !chatContainer.querySelector(".ag-sample-bar")
        ) {
          const bar = document.createElement("div");
          bar.className = "ag-sample-bar";
          bar.setAttribute("aria-label", "Sample commands");
          const label = document.createElement("span");
          label.className = "ag-sample-label";
          label.textContent = "Try:";
          bar.appendChild(label);

          for (const prompt of SAMPLE_COMMANDS) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "ag-sample-btn";
            btn.textContent = prompt;
            btn.addEventListener("click", () => {
              const inputEl = appEl.querySelector("#ns-input") as HTMLInputElement | null;
              const sendEl = appEl.querySelector("#ns-send") as HTMLButtonElement | null;
              if (!inputEl || !sendEl || sendEl.disabled) return;
              inputEl.value = prompt;
              inputEl.dispatchEvent(new Event("input", { bubbles: true }));
              sendEl.click();
            });
            bar.appendChild(btn);
          }
          chatContainer.insertBefore(bar, inputBar);
        }

        // Move the runtime's Developer Trace button cleanly into the collapsed Advanced Settings drawer
        const advNoteEl = appEl.querySelector(".ns-adv-note");
        const devToggleBtn = appEl.querySelector("#ns-devtoggle") as HTMLElement | null;
        if (advNoteEl && devToggleBtn) {
          const placeholderBtn = advNoteEl.querySelector("#ag-open-dev-trace");
          placeholderBtn?.replaceWith(devToggleBtn);
          devToggleBtn.textContent =
            appEl.dataset.dev === "true"
              ? "Hide Developer Trace"
              : "⚙ Developer Trace";
          devToggleBtn.addEventListener("click", () => {
            setTimeout(() => {
              devToggleBtn.textContent =
                appEl.dataset.dev === "true"
                  ? "Hide Developer Trace"
                  : "⚙ Developer Trace";
            }, 0);
          });
        }

        const keyHelpEl = appEl.querySelector(".ns-key-help") as HTMLElement | null;
        if (keyHelpEl) {
          const headingStrong = keyHelpEl.querySelector("strong");
          if (headingStrong) headingStrong.textContent = "Optional BYOK Providers";
          keyHelpEl.querySelectorAll("p, :scope > a").forEach((el) => {
            (el as HTMLElement).style.display = "none";
          });
          keyHelpEl.hidden = false;
        }

        for (const sel of [".ns-header", "#ns-anodes", "#ns-msgs", "#ns-nodes", "#ns-rows", "#ns-modal"]) {
          const target = appEl.querySelector(sel);
          if (target) {
            const obs = new MutationObserver(() => scheduleAdapter());
            obs.observe(target, {
              childList: true,
              subtree: true,
              // Only observe characterData on the tiny header badge; watching it on #ns-msgs
              // freezes the page during streamed LLM responses.
              characterData: sel === ".ns-header",
            });
            observers.push(obs);
          }
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        setStatusText(
          `Assistant unavailable (${msg}). You can still use the 3D watch simulator directly.`
        );
      }
    })();

    return () => {
      cancelled = true;
      if (adapterTimer !== null) window.clearTimeout(adapterTimer);
      if (traceFlushRaf !== null) window.cancelAnimationFrame(traceFlushRaf);
      observers.forEach((o) => o.disconnect());
    };
  }, []);

  const liveSnapshot = getCanonicalScenarioSnapshot(syncedState.scenarioId);
  const isCritical = liveSnapshot.assessment.threatLevel === "CRITICAL";
  const isPlay = liveSnapshot.assessment.falseAlarmSuppressed;

  const handleExportJson = useCallback(() => {
    const payload =
      traceEvents.length > 0
        ? traceEvents
        : [
            {
              kind: "snapshot",
              scenario: syncedState.scenarioId,
              score: liveSnapshot.assessment.threatScore,
              severity: liveSnapshot.assessment.threatLevel,
              strapLocked: syncedState.strapLocked,
              insideSafeZone: syncedState.insideSafeZone,
              simulated: true,
              smsSent: false,
            },
          ];
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "auraguard-trace.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [
    liveSnapshot.assessment.threatLevel,
    liveSnapshot.assessment.threatScore,
    syncedState.insideSafeZone,
    syncedState.scenarioId,
    syncedState.strapLocked,
    traceEvents,
  ]);

  return (
    <section
      id="assistant"
      aria-label="AuraGuard Interactive Assistant"
      className="assistant border-t border-[#E5E7EB] bg-white py-10 sm:py-12"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[22px] leading-[1.15] font-semibold tracking-[-0.025em] text-[#0F172A] sm:text-[26px]">
              Ask AuraGuard
            </h2>
            <p className="mt-1 text-[13.5px] text-[#475569]">
              Simulated data only. No real alerts are sent.
            </p>
          </div>

          <a
            href="#live-simulator"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors hover:border-[#0EA5E9] ${
              isCritical
                ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                : isPlay
                  ? "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]"
            }`}
          >
            <span>
              Current demo: <strong>{liveSnapshot.scenario.label}</strong> ·{" "}
              {liveSnapshot.assessment.threatScore}/100 (
              {syncedState.strapLocked ? "Locked" : "Unlocked"})
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-75" />
          </a>
        </div>

        {statusText ? (
          <p
            id="assistant-status"
            role="status"
            className="mt-4 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-2.5 text-[13px] text-[#475569]"
          >
            {statusText}
          </p>
        ) : (
          <p id="assistant-status" role="status" className="sr-only">
            Assistant connected.
          </p>
        )}

        <div className="ag-assistant-frame mt-4 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_22px_55px_-30px_rgba(15,23,42,0.16)]">
          <div className="ag-split-50">
            <div ref={mountHostRef} suppressHydrationWarning className="ag-chat-col" />
            <div className="ag-graph-col">
              <AgentGraphInspector
                events={traceEvents}
                scenarioId={syncedState.scenarioId}
                strapLocked={syncedState.strapLocked}
                insideSafeZone={syncedState.insideSafeZone}
                origins={DEFAULT_ORIGINS}
                onExportJson={handleExportJson}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function AssistantSection() {
  return (
    <AssistantErrorBoundary>
      <AssistantSectionInner />
    </AssistantErrorBoundary>
  );
}
