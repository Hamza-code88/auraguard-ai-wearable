"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  Bell,
  Check,
  Clock,
  ExternalLink,
  Lock,
  MapPin,
  Play,
  Settings2,
  Shield,
  Target,
} from "lucide-react";
import {
  executeAgentNetworkInBrowser,
  type NetworkRunResult,
  type OtariGatewayConfig,
} from "@/lib/agentRuntime";
import { getCanonicalScenarioSnapshot, SCENARIOS } from "@/lib/scenarios";
import {
  getSimulatorSyncState,
  subscribeSimulatorSyncState,
} from "@/lib/simulatorSync";
import type { ScenarioId } from "@/lib/types";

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

  const preview = useMemo(
    () => getCanonicalScenarioSnapshot(scenarioId),
    [scenarioId]
  );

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
    } finally {
      setRunning(false);
    }
  };

  const score = runResult
    ? runResult.finalThreatScore
    : preview.assessment.threatScore;
  const isCritical = score >= 80;
  const isPlay = preview.assessment.falseAlarmSuppressed;
  const scoreColor = isCritical ? "#EF4444" : isPlay ? "#F59E0B" : "#10B981";
  const scoreLabel = isCritical ? "Danger" : isPlay ? "Play" : "Calm";
  const motionLabel =
    scenarioId === "park_running"
      ? "Running"
      : scenarioId === "bad_touch_panic"
        ? "Frozen"
        : scenarioId === "strap_cut_tamper"
          ? "Removed"
          : "Walking";

  const parentStep = runResult?.steps.find(
    (s) => s.agentId === "ParentAlertAgent"
  );
  const rescueStep = runResult?.steps.find(
    (s) => s.agentId === "RescueDispatchAgent"
  );

  const nowTime = runResult
    ? new Date(runResult.timestamp).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      })
    : "Ready";

  const arcCircumference = 157;
  const arcOffset = arcCircumference - (score / 100) * arcCircumference;

  return (
    <section
      id="agent-network"
      className="border-t border-[#E5E7EB] bg-[#F8FAFC] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2 className="text-[30px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#0F172A] sm:text-[38px]">
              Four agents run the safety pipeline live
            </h2>
            <p className="mt-3 max-w-prose text-[15.5px] leading-[1.6] text-[#475569]">
              Real-time data from the watch flows left to right — sensing,
              triage, alerting, and dispatch — with every step logged for
              parents.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#0F172A]">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              <span>All systems operational</span>
            </span>

            <a
              href="/agent-network.json"
              target="_blank"
              rel="noreferrer"
              className="tactile-btn inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[#0F172A] hover:border-[#CBD5E1]"
            >
              <span>agent-network.json</span>
              <ExternalLink className="h-3 w-3 text-[#0EA5E9]" />
            </a>

            <button
              type="button"
              onClick={() => setShowOtari((s) => !s)}
              className="tactile-btn inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[#0F172A] hover:border-[#CBD5E1]"
            >
              <Settings2 className="h-3.5 w-3.5 text-[#64748B]" />
              <span>AI Summary Settings (Optional)</span>
            </button>
          </div>
        </div>

        {showOtari && (
          <div className="mt-6 rounded-[20px] border border-[#E5E7EB] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-semibold text-[#0F172A]">
                  Optional AI summary key (Otari / OpenAI-compatible)
                </h3>
                <p className="mt-0.5 text-[13px] text-[#64748B]">
                  Leave disabled to use the built-in local runtime, or connect
                  your own API key to generate custom parent alert summaries.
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

        {/* 4-Card Left-to-Right Pipeline */}
        <div className="mt-8 grid grid-cols-1 items-stretch gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr]">
          {/* Card 1: WatchSensorAgent */}
          <div className="flex flex-col justify-between rounded-[20px] border border-[#E5E7EB] bg-white p-4 shadow-xs">
            <div>
              <div className="flex items-start justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                  <Activity className="h-4 w-4" />
                </span>
                <span className="rounded-md border border-[#E5E7EB] px-1.5 py-0.5 text-[10px] font-medium text-[#64748B]">
                  1
                </span>
              </div>
              <h3 className="mt-3 text-[15px] font-semibold text-[#0F172A]">
                WatchSensorAgent
              </h3>
              <p className="mt-1 text-[12px] leading-snug text-[#64748B]">
                Collects live signals from the watch.
              </p>

              <div className="mt-3.5 space-y-1.5 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3 text-[12px]">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Pulse</span>
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {preview.sample.bpm} bpm
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Sweat</span>
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {preview.sample.gsrUs} µS
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Motion</span>
                  <span className="font-semibold text-[#0F172A]">
                    {motionLabel}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">GPS</span>
                  <span className="font-mono text-[#0F172A]">± 4 m</span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-2.5 text-[11px] text-[#64748B]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    runResult ? "bg-[#2563EB]" : "bg-[#10B981]"
                  }`}
                />
                <span>{runResult ? "ran" : "idle"}</span>
              </span>
              <span className="font-mono">sensor.stream</span>
            </div>
          </div>

          <div className="hidden flex-col items-center justify-center gap-1 text-[10px] font-medium text-[#64748B] lg:flex">
            <span>readings</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </div>

          {/* Card 2: ThreatTriageAgent */}
          <div className="flex flex-col justify-between rounded-[20px] border border-[#E5E7EB] bg-white p-4 shadow-xs">
            <div>
              <div className="flex items-start justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#D97706]">
                  <Shield className="h-4 w-4" />
                </span>
                <span className="rounded-md border border-[#E5E7EB] px-1.5 py-0.5 text-[10px] font-medium text-[#64748B]">
                  2
                </span>
              </div>
              <h3 className="mt-3 text-[15px] font-semibold text-[#0F172A]">
                ThreatTriageAgent
              </h3>
              <p className="mt-1 text-[12px] leading-snug text-[#64748B]">
                Scores risk from 0–100 in context.
              </p>

              <div className="mt-3.5 flex flex-col items-center rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3">
                <svg viewBox="0 0 120 72" className="h-16 w-28">
                  <path
                    d="M 10 62 A 50 50 0 0 1 110 62"
                    fill="none"
                    stroke="#E5E7EB"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 10 62 A 50 50 0 0 1 110 62"
                    fill="none"
                    stroke={scoreColor}
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={arcCircumference}
                    strokeDashoffset={arcOffset}
                  />
                </svg>
                <p className="-mt-4 font-mono text-[22px] font-bold text-[#0F172A]">
                  {score}
                  <span className="text-[11px] font-normal text-[#64748B]">
                    /100
                  </span>
                </p>
                <span
                  className="mt-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                  style={{
                    backgroundColor: `${scoreColor}18`,
                    color: scoreColor,
                  }}
                >
                  {scoreLabel}
                </span>
                <div className="mt-2.5 flex w-full justify-between border-t border-[#E5E7EB] pt-2 text-[11px]">
                  <span className="text-[#64748B]">Confidence</span>
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {preview.assessment.modelInference.confidencePct}%
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-2.5 text-[11px] text-[#64748B]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    runResult ? "bg-[#D97706]" : "bg-[#10B981]"
                  }`}
                />
                <span>{runResult ? "ran" : "idle"}</span>
              </span>
              <span className="font-mono">triage.score</span>
            </div>
          </div>

          <div className="hidden flex-col items-center justify-center gap-1 text-center text-[10px] font-medium text-[#64748B] lg:flex">
            <span>threat</span>
            <span>score</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </div>

          {/* Card 3: ParentAlertAgent */}
          <div className="flex flex-col justify-between rounded-[20px] border border-[#E5E7EB] bg-white p-4 shadow-xs">
            <div>
              <div className="flex items-start justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5F3FF] text-[#7C3AED]">
                  <Bell className="h-4 w-4" />
                </span>
                <span className="rounded-md border border-[#E5E7EB] px-1.5 py-0.5 text-[10px] font-medium text-[#64748B]">
                  3
                </span>
              </div>
              <h3 className="mt-3 text-[15px] font-semibold text-[#0F172A]">
                ParentAlertAgent
              </h3>
              <p className="mt-1 text-[12px] leading-snug text-[#64748B]">
                Sends a clear, calm summary to parents.
              </p>

              <div className="mt-3.5 space-y-2">
                <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-2.5 text-[11.5px] leading-relaxed text-[#0F172A]">
                  {parentStep
                    ? parentStep.summary
                    : preview.scenario.description}
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-[11.5px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A]">
                    <Lock className="h-3.5 w-3.5 text-[#7C3AED]" />
                    <span>
                      {strapLocked ? "Clasp locked" : "Tamper / Unlocked"}
                    </span>
                  </span>
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-2.5 text-[11px] text-[#64748B]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    parentStep?.status === "executed"
                      ? "bg-[#7C3AED]"
                      : "bg-[#10B981]"
                  }`}
                />
                <span>
                  {parentStep
                    ? parentStep.status === "skipped"
                      ? "standby"
                      : "ran"
                    : "idle"}
                </span>
              </span>
              <span className="font-mono">alert.parent</span>
            </div>
          </div>

          <div className="hidden flex-col items-center justify-center gap-1 text-center text-[10px] font-medium text-[#64748B] lg:flex">
            <span>summary</span>
            <span>+ lock</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </div>

          {/* Card 4: RescueDispatchAgent */}
          <div className="flex flex-col justify-between rounded-[20px] border border-[#E5E7EB] bg-white p-4 shadow-xs">
            <div>
              <div className="flex items-start justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#10B981]">
                  <Target className="h-4 w-4" />
                </span>
                <span className="rounded-md border border-[#E5E7EB] px-1.5 py-0.5 text-[10px] font-medium text-[#64748B]">
                  4
                </span>
              </div>
              <h3 className="mt-3 text-[15px] font-semibold text-[#0F172A]">
                RescueDispatchAgent
              </h3>
              <p className="mt-1 text-[12px] leading-snug text-[#64748B]">
                Shares GPS package to trusted contacts.
              </p>

              <div className="mt-3.5 space-y-2">
                <div className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F0FDF4] p-3">
                  <MapPin className="h-4 w-4 shrink-0 text-[#10B981]" />
                  <div className="font-mono text-[10.5px] text-[#0F172A]">
                    <p>{preview.scenario.coords.lat.toFixed(4)}° N</p>
                    <p>{preview.scenario.coords.lng.toFixed(4)}° E</p>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-[11.5px]">
                  <div>
                    <p className="font-semibold text-[#0F172A]">
                      Trusted contact
                    </p>
                    <p className="text-[10px] text-[#64748B]">
                      {runResult?.criticalDispatched
                        ? "Dispatched now"
                        : "Guardian · Primary"}
                    </p>
                  </div>
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#F1F5F9] pt-2.5 text-[11px] text-[#64748B]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    rescueStep?.status === "executed"
                      ? "bg-[#EF4444]"
                      : "bg-[#10B981]"
                  }`}
                />
                <span>
                  {rescueStep
                    ? rescueStep.status === "skipped"
                      ? "standby"
                      : "dispatched"
                    : "idle"}
                </span>
              </span>
              <span className="font-mono">rescue.dispatch</span>
            </div>
          </div>
        </div>

        {/* Live Run Log */}
        <div className="mt-5 rounded-[20px] border border-[#E5E7EB] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
            <div className="flex items-center gap-2">
              <span className="text-[14px] font-semibold text-[#0F172A]">
                Live run log
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-semibold text-[#10B981]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                LIVE
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
              <Clock className="h-3 w-3" />
              <span>Last run · {nowTime}</span>
            </span>
          </div>

          <div className="mt-3 space-y-2 font-mono text-[12px]">
            {runResult ? (
              runResult.steps.map((step) => (
                <div
                  key={step.agentId}
                  className="flex flex-wrap items-baseline gap-2 text-[#475569]"
                >
                  <span className="text-[#94A3B8]">{nowTime}</span>
                  <span className="font-semibold text-[#0F172A]">
                    {step.agentId}
                  </span>
                  <span>·</span>
                  <span>{step.summary}</span>
                </div>
              ))
            ) : (
              <p className="text-[#64748B]">
                Select a scenario below and click{" "}
                <strong className="text-[#0F172A]">Run 4-Agent Network</strong>{" "}
                to stream the live pipeline execution log.
              </p>
            )}
          </div>
        </div>

        {/* Bottom Scenario Bar + Run CTA */}
        <div className="mt-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="mb-1.5 text-[11px] font-medium text-[#64748B]">
              Scenario
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {SCENARIOS.map((sc) => {
                const selected = sc.id === scenarioId;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleSelectAgentScenario(sc.id)}
                    className={`tactile-btn rounded-xl border px-3 py-1.5 text-[12px] font-medium ${
                      selected
                        ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]"
                        : "border-[#E5E7EB] bg-white text-[#0F172A] hover:border-[#CBD5E1]"
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end">
            <button
              type="button"
              onClick={handleRunNetwork}
              disabled={running}
              className="tactile-btn inline-flex items-center gap-2 rounded-2xl bg-[#2563EB] px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-xs hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>
                {running ? "Running pipeline..." : "Run 4-Agent Network"}
              </span>
            </button>
            <span className="mt-1 text-[10.5px] text-[#64748B]">
              Simulates one full pipeline pass
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
