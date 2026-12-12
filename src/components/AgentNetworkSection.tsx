"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Brain,
  CheckCircle2,
  ExternalLink,
  Network,
  Play,
  Send,
  Settings2,
  ShieldAlert,
} from "lucide-react";
import {
  executeAgentNetworkInBrowser,
  type AgentStepResult,
  type NetworkRunResult,
  type OtariGatewayConfig,
} from "@/lib/agentRuntime";
import { SCENARIOS } from "@/lib/scenarios";
import {
  getSimulatorSyncState,
  subscribeSimulatorSyncState,
} from "@/lib/simulatorSync";
import type { ScenarioId } from "@/lib/types";

const AGENT_ICONS = {
  WatchSensorAgent: Activity,
  ThreatTriageAgent: Brain,
  ParentAlertAgent: ShieldAlert,
  RescueDispatchAgent: Send,
} as const;

export function AgentNetworkSection() {
  const initialSync = getSimulatorSyncState();
  const [scenarioId, setScenarioId] = useState<ScenarioId>(
    initialSync.scenarioId
  );
  const [insideSafeZone, setInsideSafeZone] = useState<boolean>(
    initialSync.insideSafeZone
  );
  const [strapLocked, setStrapLocked] = useState<boolean>(
    initialSync.strapLocked
  );
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<NetworkRunResult | null>(null);
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);
  const [showOtari, setShowOtari] = useState(false);
  const [otariConfig, setOtariConfig] = useState<OtariGatewayConfig>({
    enabled: false,
    baseUrl: "",
    apiKey: "",
    model: "gpt-4o-mini",
  });

  useEffect(() => {
    return subscribeSimulatorSyncState((next) => {
      setScenarioId(next.scenarioId);
      setInsideSafeZone(next.insideSafeZone);
      setStrapLocked(next.strapLocked);
      setRunResult(null);
    });
  }, []);

  const handleSelectAgentScenario = (id: ScenarioId) => {
    const meta = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
    setScenarioId(meta.id);
    setInsideSafeZone(meta.defaultInsideSafeZone);
    setStrapLocked(meta.defaultStrapLocked);
    setRunResult(null);
  };

  const handleRunNetwork = async () => {
    setRunning(true);
    try {
      const res = await executeAgentNetworkInBrowser({
        scenarioId,
        insideSafeZone,
        strapLocked,
        otariConfig,
      });
      setRunResult(res);
      setExpandedAgent("ThreatTriageAgent");
    } finally {
      setRunning(false);
    }
  };

  return (
    <section
      id="agent-network"
      className="border-t border-[#E5E7EB] bg-[#FAFAFA] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2 className="text-[30px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#0F172A] sm:text-[38px]">
              Four web agents run the safety pipeline in your browser
            </h2>
            <p className="mt-4 max-w-prose text-[16px] leading-[1.6] text-[#475569]">
              Simulated agents run in a{" "}
              <span className="font-medium text-[#0F172A]">
                Local runtime (demo)
              </span>{" "}
              inside your browser and expose a public JSON network file. LLM
              reasoning runs via your Otari key when configured.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/agent-network.json"
              target="_blank"
              rel="noreferrer"
              className="tactile-btn inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-[13px] font-medium text-[#0F172A] hover:border-[#CBD5E1]"
            >
              <span>View agent-network.json</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#0EA5E9]" />
            </a>

            <button
              type="button"
              onClick={() => setShowOtari((s) => !s)}
              className="tactile-btn inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 py-2 text-[13px] font-medium text-[#0F172A] hover:border-[#CBD5E1]"
            >
              <Settings2 className="h-3.5 w-3.5 text-[#64748B]" />
              <span>Otari / BYOK settings</span>
            </button>
          </div>
        </div>

        {/* Optional BYOK / Mozilla Otari Gateway Panel */}
        {showOtari && (
          <div className="mt-6 rounded-[20px] border border-[#E5E7EB] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-semibold text-[#0F172A]">
                  Optional Mozilla Otari or OpenAI-compatible gateway
                </h3>
                <p className="mt-0.5 text-[13px] text-[#64748B]">
                  Leave disabled to use the built-in browser runtime, or connect
                  your own gateway URL and API key.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={otariConfig.enabled}
                  onChange={(e) =>
                    setOtariConfig((prev) => ({
                      ...prev,
                      enabled: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#0F172A]"
                />
                <span>Use custom gateway</span>
              </label>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-[12px] text-[#475569]">
                Gateway Base URL
                <input
                  type="url"
                  placeholder="https://your-otari-host/v1"
                  value={otariConfig.baseUrl}
                  onChange={(e) =>
                    setOtariConfig((prev) => ({
                      ...prev,
                      baseUrl: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
                />
              </label>

              <label className="block text-[12px] text-[#475569]">
                API Key (stays in your browser)
                <input
                  type="password"
                  placeholder="sk-..."
                  value={otariConfig.apiKey}
                  onChange={(e) =>
                    setOtariConfig((prev) => ({
                      ...prev,
                      apiKey: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
                />
              </label>

              <label className="block text-[12px] text-[#475569]">
                Model ID
                <input
                  type="text"
                  placeholder="gpt-4o-mini"
                  value={otariConfig.model}
                  onChange={(e) =>
                    setOtariConfig((prev) => ({
                      ...prev,
                      model: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
                />
              </label>
            </div>
          </div>
        )}

        {/* Control Bar + 4-Agent Execution Grid */}
        <div className="mt-8 rounded-[24px] border border-[#E5E7EB] bg-white p-6 shadow-[0_14px_40px_-28px_rgba(15,23,42,0.12)] sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-6 md:flex-row md:items-center">
            <div className="flex flex-wrap items-center gap-2">
              {SCENARIOS.map((sc) => {
                const selected = sc.id === scenarioId;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleSelectAgentScenario(sc.id)}
                    className={`tactile-btn rounded-full border px-3.5 py-1.5 text-[12px] font-medium ${
                      selected
                        ? "border-[#0F172A] bg-[#0F172A] text-white"
                        : "border-[#E5E7EB] bg-[#FAFAFA] text-[#0F172A] hover:border-[#CBD5E1]"
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleRunNetwork}
              disabled={running}
              className="tactile-btn inline-flex shrink-0 items-center gap-2 rounded-full bg-[#0EA5E9] px-5 py-2.5 text-[13px] font-semibold text-white shadow-xs hover:bg-[#0284C7] disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>{running ? "Running agents..." : "Run 4-Agent Network"}</span>
            </button>
          </div>

          {/* 4 Agent Cards */}
          {!runResult ? (
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  [
                    "WatchSensorAgent",
                    "Publishes pulse, sweat, motion, and GPS readings.",
                  ],
                  [
                    "ThreatTriageAgent",
                    "Scores threat 0-100 and ignores active play.",
                  ],
                  [
                    "ParentAlertAgent",
                    "Writes the two-line summary and tracks clasp lock.",
                  ],
                  [
                    "RescueDispatchAgent",
                    "Packages GPS and summary for a trusted contact on Critical.",
                  ],
                ] as const
              ).map(([agentId, desc]) => {
                const Icon = AGENT_ICONS[agentId];
                return (
                  <div
                    key={agentId}
                    className="rounded-[16px] border border-[#E5E7EB] bg-[#FAFAFA] p-4"
                  >
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#0F172A]">
                      <Icon className="h-4 w-4 text-[#0EA5E9]" />
                      <span>{agentId}</span>
                    </div>
                    <p className="mt-2 text-[12.5px] leading-relaxed text-[#475569]">
                      {desc}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#64748B]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A]">
                  <Network className="h-4 w-4 text-[#0EA5E9]" />
                  <span>
                    Local runtime (demo) · Run {runResult.runId} (Score{" "}
                    <span className="font-mono">
                      {runResult.finalThreatScore}/100
                    </span>
                    )
                  </span>
                </span>
                <span>
                  {runResult.criticalDispatched
                    ? "Rescue dispatch prepared"
                    : "No rescue needed for this scenario"}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {runResult.steps.map((step: AgentStepResult) => {
                  const Icon = AGENT_ICONS[step.agentId];
                  const isOpen = expandedAgent === step.agentId;
                  const skipped = step.status === "skipped";
                  const stepProvider =
                    step.agentId === "ParentAlertAgent" &&
                    step.payload.provider === "mozilla-otari"
                      ? "Otari LLM"
                      : "Local runtime (demo)";
                  return (
                    <div
                      key={step.agentId}
                      className="rounded-[16px] border border-[#E5E7EB] bg-[#FAFAFA] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Icon
                            className={`h-4 w-4 ${
                              skipped ? "text-[#94A3B8]" : "text-[#0EA5E9]"
                            }`}
                          />
                          <span className="text-[13px] font-semibold text-[#0F172A]">
                            {step.agentId}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              skipped
                                ? "bg-white text-[#64748B]"
                                : "bg-[#ECFDF5] text-[#10B981]"
                            }`}
                          >
                            {!skipped && <CheckCircle2 className="h-3 w-3" />}
                            {skipped ? "Standby" : "Ran"}
                          </span>
                          <span className="font-mono text-[10.5px] text-[#64748B]">
                            {stepProvider}
                          </span>
                        </div>
                      </div>

                      <p className="mt-2 text-[13px] leading-relaxed text-[#475569]">
                        {step.summary}
                      </p>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedAgent(isOpen ? null : step.agentId)
                        }
                        className="mt-2.5 text-[11px] font-medium text-[#0EA5E9] hover:underline"
                      >
                        {isOpen ? "Hide JSON output" : "Inspect JSON output"}
                      </button>

                      {isOpen && (
                        <pre className="mt-2 max-h-40 overflow-auto rounded-xl border border-[#E5E7EB] bg-white p-3 font-mono text-[11px] text-[#0F172A]">
                          {JSON.stringify(step.payload, null, 2)}
                        </pre>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
