"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Activity,
  ArrowDown,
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
  ShieldAlert,
  Target,
} from "lucide-react";
import {
  executeAgentNetworkInBrowser,
  type AgentStepResult,
  type NetworkRunResult,
  type OtariGatewayConfig,
} from "@/lib/agentRuntime";
import { generateScenarioSample, SCENARIOS } from "@/lib/scenarios";
import { evaluateThreat } from "@/lib/threatEngine";
import {
  getSimulatorSyncState,
  subscribeSimulatorSyncState,
  updateSimulatorSyncState,
} from "@/lib/simulatorSync";
import type { ScenarioId } from "@/lib/types";

interface LogEntry {
  agentId: string;
  time: string;
  summary: string;
  status: "executed" | "skipped";
}

function TypewriterLogLine({
  entry,
  isLatest,
}: {
  entry: LogEntry;
  isLatest: boolean;
}) {
  const [charCount, setCharCount] = useState(0);

  useEffect(() => {
    setCharCount(0);
    const total = entry.summary.length;
    if (total === 0) return;
    const timer = setInterval(() => {
      setCharCount((prev) => {
        if (prev >= total) {
          clearInterval(timer);
          return prev;
        }
        return prev + 2;
      });
    }, 14);
    return () => clearInterval(timer);
  }, [entry.summary, entry.time]);

  const typed = entry.summary.slice(0, charCount);
  const stillTyping = charCount < entry.summary.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="flex flex-wrap items-baseline gap-2 text-[#475569]"
    >
      <span className="shrink-0 text-[#94A3B8]">{entry.time}</span>
      <span className="shrink-0 font-semibold text-[#0F172A]">
        {entry.agentId}
      </span>
      <span className="text-[#CBD5E1]">·</span>
      <span className="min-w-0 break-words text-[#334155]">
        {typed}
        {stillTyping && isLatest && (
          <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-[#2563EB] align-middle" />
        )}
      </span>
    </motion.div>
  );
}

function PipelineConnector({
  active,
  passed,
}: {
  active: boolean;
  passed: boolean;
}) {
  return (
    <>
      {/* Desktop horizontal handover line */}
      <div className="hidden flex-col items-center justify-center px-0.5 lg:flex">
        <div className="relative h-[2px] w-8 overflow-hidden rounded-full bg-[#E2E8F0]">
          {passed && <div className="absolute inset-0 bg-[#93C5FD]" />}
          {active && (
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: "100%" }}
              transition={{ duration: 0.38, ease: "easeInOut" }}
              className="absolute inset-y-0 w-full bg-gradient-to-r from-transparent via-[#2563EB] to-transparent"
            />
          )}
        </div>
        <ArrowRight
          className={`mt-1 h-3 w-3 transition-colors duration-200 ${
            active || passed ? "text-[#2563EB]" : "text-[#94A3B8]"
          }`}
        />
      </div>

      {/* Mobile vertical handover line (hidden when 2x2 grid is active) */}
      <div className="hidden flex-col items-center justify-center py-0.5">
        <div className="relative h-5 w-[2px] overflow-hidden rounded-full bg-[#E2E8F0]">
          {passed && <div className="absolute inset-0 bg-[#93C5FD]" />}
          {active && (
            <motion.div
              initial={{ y: "-100%" }}
              animate={{ y: "100%" }}
              transition={{ duration: 0.38, ease: "easeInOut" }}
              className="absolute inset-x-0 h-full bg-gradient-to-b from-transparent via-[#2563EB] to-transparent"
            />
          )}
        </div>
        <ArrowDown
          className={`h-3 w-3 transition-colors duration-200 ${
            active || passed ? "text-[#2563EB]" : "text-[#94A3B8]"
          }`}
        />
      </div>
    </>
  );
}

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
  const [activeStepIndex, setActiveStepIndex] = useState<number | null>(null);
  const [handoverIndex, setHandoverIndex] = useState<number | null>(null);
  const [completedSteps, setCompletedSteps] = useState<number>(0);
  const [animatedScore, setAnimatedScore] = useState<number | null>(null);
  const [logEntries, setLogEntries] = useState<LogEntry[]>([]);
  const [showOtari, setShowOtari] = useState(false);
  const [otariConfig, setOtariConfig] = useState<OtariGatewayConfig>({
    enabled: false,
    baseUrl: "",
    apiKey: "",
    model: "gpt-4o-mini",
  });

  const runTokenRef = useRef(0);
  const lastRunNonceRef = useRef<number>(initialSync.runNonce ?? 0);

  // Exact same calculation as SimulatorWorkspace so scores always match 100%
  const preview = useMemo(() => {
    const scenario =
      SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
    const sample = generateScenarioSample(scenarioId, 2, insideSafeZone);
    const assessment = evaluateThreat(sample);
    return { scenario, sample, assessment };
  }, [scenarioId, insideSafeZone]);

  const animateScoreTo = useCallback((target: number, token: number) => {
    return new Promise<void>((resolve) => {
      const start = performance.now();
      const duration = 560;
      const frame = (now: number) => {
        if (runTokenRef.current !== token) {
          resolve();
          return;
        }
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setAnimatedScore(Math.round(target * eased));
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          setAnimatedScore(target);
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }, []);

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, ms));

  const formatTime = () =>
    new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });

  const runPipeline = useCallback(
    async (
      targetScenario: ScenarioId,
      targetSafeZone: boolean,
      targetStrapLocked: boolean
    ) => {
      const token = ++runTokenRef.current;
      setRunning(true);
      setRunResult(null);
      setActiveStepIndex(0);
      setHandoverIndex(null);
      setCompletedSteps(0);
      setAnimatedScore(0);
      setLogEntries([]);

      try {
        const res = await executeAgentNetworkInBrowser({
          scenarioId: targetScenario,
          insideSafeZone: targetSafeZone,
          strapLocked: targetStrapLocked,
          otariConfig,
        });
        if (runTokenRef.current !== token) return;

        const steps: AgentStepResult[] = res.steps;

        // Step 0: WatchSensorAgent
        setActiveStepIndex(0);
        await sleep(360);
        if (runTokenRef.current !== token) return;
        setLogEntries((prev) => [
          ...prev,
          {
            agentId: steps[0].agentId,
            time: formatTime(),
            summary: steps[0].summary,
            status: steps[0].status,
          },
        ]);
        setCompletedSteps(1);
        setHandoverIndex(0);
        await sleep(280);
        if (runTokenRef.current !== token) return;

        // Step 1: ThreatTriageAgent (big score fills 0 -> finalThreatScore)
        setHandoverIndex(null);
        setActiveStepIndex(1);
        await animateScoreTo(res.finalThreatScore, token);
        if (runTokenRef.current !== token) return;
        setLogEntries((prev) => [
          ...prev,
          {
            agentId: steps[1].agentId,
            time: formatTime(),
            summary: steps[1].summary,
            status: steps[1].status,
          },
        ]);
        setCompletedSteps(2);
        setHandoverIndex(1);
        await sleep(280);
        if (runTokenRef.current !== token) return;

        // Step 2: ParentAlertAgent
        setHandoverIndex(null);
        setActiveStepIndex(2);
        await sleep(380);
        if (runTokenRef.current !== token) return;
        setLogEntries((prev) => [
          ...prev,
          {
            agentId: steps[2].agentId,
            time: formatTime(),
            summary: steps[2].summary,
            status: steps[2].status,
          },
        ]);
        setCompletedSteps(3);
        setHandoverIndex(2);
        await sleep(280);
        if (runTokenRef.current !== token) return;

        // Step 3: RescueDispatchAgent
        setHandoverIndex(null);
        setActiveStepIndex(3);
        await sleep(380);
        if (runTokenRef.current !== token) return;
        setLogEntries((prev) => [
          ...prev,
          {
            agentId: steps[3].agentId,
            time: formatTime(),
            summary: steps[3].summary,
            status: steps[3].status,
          },
        ]);
        setCompletedSteps(4);
        setActiveStepIndex(null);
        setRunResult(res);
      } finally {
        if (runTokenRef.current === token) {
          setRunning(false);
          setActiveStepIndex(null);
          setHandoverIndex(null);
        }
      }
    },
    [animateScoreTo, otariConfig]
  );

  // Auto-run whenever a scenario is selected in Simulator or Hero
  useEffect(() => {
    return subscribeSimulatorSyncState((next) => {
      const scenarioChanged = next.scenarioId !== scenarioId;
      const nonceChanged =
        (next.runNonce ?? 0) !== 0 &&
        next.runNonce !== lastRunNonceRef.current;

      setScenarioId(next.scenarioId);
      setInsideSafeZone(next.insideSafeZone);
      setStrapLocked(next.strapLocked);

      if (scenarioChanged || nonceChanged) {
        lastRunNonceRef.current = next.runNonce ?? lastRunNonceRef.current;
        void runPipeline(
          next.scenarioId,
          next.insideSafeZone,
          next.strapLocked
        );
      }
    });
  }, [scenarioId, runPipeline]);

  const handleSelectAgentScenario = (id: ScenarioId) => {
    const meta = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
    const nonce = Date.now();
    lastRunNonceRef.current = nonce;
    setScenarioId(meta.id);
    setInsideSafeZone(meta.defaultInsideSafeZone);
    setStrapLocked(meta.defaultStrapLocked);
    updateSimulatorSyncState({
      scenarioId: meta.id,
      insideSafeZone: meta.defaultInsideSafeZone,
      strapLocked: meta.defaultStrapLocked,
      runNonce: nonce,
    });
    void runPipeline(
      meta.id,
      meta.defaultInsideSafeZone,
      meta.defaultStrapLocked
    );
  };

  const handleRunNetwork = () => {
    void runPipeline(scenarioId, insideSafeZone, strapLocked);
  };

  const targetScore = runResult
    ? runResult.finalThreatScore
    : preview.assessment.threatScore;
  const displayScore =
    animatedScore !== null ? animatedScore : targetScore;

  // Dynamic color strictly follows score: green < 31 (or calm), orange 31..79, red >= 80
  const scoreColor =
    displayScore >= 80
      ? "#EF4444"
      : displayScore >= 31
        ? "#F59E0B"
        : "#10B981";
  const scoreLabel =
    displayScore >= 80
      ? "Danger"
      : displayScore >= 31
        ? preview.assessment.falseAlarmSuppressed
          ? "Play"
          : "Elevated"
        : "Calm";

  const isCriticalFinal =
    Boolean(runResult) &&
    !running &&
    (runResult!.criticalDispatched || runResult!.finalThreatScore >= 80);
  const isPreAlertFinal =
    Boolean(runResult) &&
    !running &&
    !isCriticalFinal &&
    runResult!.finalThreatScore >= 56;

  const motionLabel =
    scenarioId === "park_running"
      ? "Running"
      : scenarioId === "bad_touch_panic"
        ? "Frozen"
        : scenarioId === "silent_wrist_sos"
          ? "Wrist twist"
          : scenarioId === "strap_cut_tamper"
            ? "Strap cut"
            : "Walking";

  const parentStep = runResult?.steps.find(
    (s) => s.agentId === "ParentAlertAgent"
  );
  const rescueStep = runResult?.steps.find(
    (s) => s.agentId === "RescueDispatchAgent"
  );

  const nowTime =
    logEntries.length > 0
      ? logEntries[logEntries.length - 1].time
      : runResult
        ? new Date(runResult.timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
          })
        : "Ready";

  const arcCircumference = 157;
  const arcOffset = arcCircumference - (displayScore / 100) * arcCircumference;

  const cardStateClass = (idx: number) => {
    if (activeStepIndex === null) {
      return "border-[#E5E7EB] bg-white opacity-100 scale-100 shadow-xs";
    }
    if (activeStepIndex === idx) {
      const activeRing =
        idx === 1 && displayScore >= 80
          ? "border-[#EF4444] ring-2 ring-[#EF4444]/25"
          : "border-[#2563EB] ring-2 ring-[#2563EB]/25";
      return `bg-white opacity-100 scale-[1.03] shadow-md z-10 ${activeRing}`;
    }
    return "border-[#E5E7EB] bg-white/80 opacity-50 scale-[0.98]";
  };

  return (
    <section
      id="agent-network"
      className={`scroll-mt-16 border-t border-[#E5E7EB] py-5 transition-colors duration-500 ${
        isCriticalFinal
          ? "animate-pulse bg-[#FEF2F2]/70"
          : "bg-[#F8FAFC]"
      }`}
      style={
        isCriticalFinal
          ? { animationDuration: "2.4s" }
          : undefined
      }
    >
      <div className="mx-auto max-w-6xl px-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-2 md:flex-row md:items-center">
          <div>
            <h2 className="text-[22px] leading-[1.15] font-semibold tracking-[-0.025em] text-[#0F172A] sm:text-[26px]">
              Four agents run the safety pipeline live
            </h2>
            <p className="mt-0.5 text-[13px] text-[#475569]">
              Data flows left to right from sensing and triage to parent alerts and dispatch.
            </p>
          </div>

          <div className="flex shrink-0 flex-row flex-wrap items-center gap-2 sm:flex-nowrap">
            <a
              href="/agent-manifest.json"
              target="_blank"
              rel="noreferrer"
              className="tactile-btn inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-[11.5px] font-medium whitespace-nowrap text-[#0F172A] hover:border-[#CBD5E1]"
            >
              <span>agent-manifest.json</span>
              <ExternalLink className="h-3 w-3 text-[#0EA5E9]" />
            </a>

            <button
              type="button"
              onClick={() => setShowOtari((s) => !s)}
              className="tactile-btn inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-[11.5px] font-medium whitespace-nowrap text-[#0F172A] hover:border-[#CBD5E1]"
            >
              <Settings2 className="h-3 w-3 text-[#64748B]" />
              <span>AI Summary Settings</span>
            </button>
          </div>
        </div>

        {/* Scenario Bar + Run CTA right above the 4 cards so everything stays in 1 screen */}
        <div className="mt-2.5 flex flex-col justify-between gap-2 rounded-2xl border border-[#E5E7EB] bg-white px-3.5 py-2 shadow-2xs sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-medium text-[#64748B]">
              Scenario:
            </span>
            {SCENARIOS.map((sc) => {
              const selected = sc.id === scenarioId;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleSelectAgentScenario(sc.id)}
                  className={`tactile-btn rounded-lg border px-2.5 py-1 text-[11.5px] font-medium ${
                    selected
                      ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8]"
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
            className="tactile-btn inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-1.5 text-[12.5px] font-semibold text-white shadow-xs hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            <Play className="h-3 w-3 fill-current" />
            <span>
              {running
                ? "Running..."
                : runResult
                  ? "Re-run Pipeline"
                  : "Run 4-Agent Network"}
            </span>
          </button>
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

        {/* 4-Card Left-to-Right Pipeline (2x2 on mobile so all 4 show together) */}
        <div className="mt-2.5 grid grid-cols-2 items-stretch gap-2 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr]">
          {/* Card 1: WatchSensorAgent */}
          <div
            className={`flex min-w-0 flex-col justify-between overflow-hidden rounded-[16px] border p-2.5 transition-all duration-300 sm:p-3 ${cardStateClass(0)}`}
          >
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB] sm:h-7 sm:w-7">
                    <Activity className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="truncate text-[11px] font-semibold tracking-tight text-[#0F172A] sm:text-[13.5px]">
                    WatchSensorAgent
                  </h3>
                </div>
                <span className="hidden rounded-md border border-[#E5E7EB] px-1.5 py-0.5 text-[10px] font-medium text-[#64748B] sm:inline-block">
                  1
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#64748B]">
                Collects live signals from the watch.
              </p>

              <div className="mt-2 space-y-1 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-2 text-[11px]">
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

            <div className="mt-2 flex items-center justify-between border-t border-[#F1F5F9] pt-1.5 text-[10.5px] text-[#64748B]">
              <span className="font-mono">sensor.stream</span>
              {(completedSteps >= 1 || activeStepIndex === 0) && (
                <span className="font-medium text-[#2563EB]">
                  {activeStepIndex === 0 ? "reading..." : "ran"}
                </span>
              )}
            </div>
          </div>

          <PipelineConnector
            active={handoverIndex === 0}
            passed={completedSteps >= 2}
          />

          {/* Card 2: ThreatTriageAgent */}
          <div
            className={`flex min-w-0 flex-col justify-between overflow-hidden rounded-[16px] border p-2.5 transition-all duration-300 sm:p-3 ${cardStateClass(1)}`}
          >
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FFFBEB] text-[#D97706] sm:h-7 sm:w-7">
                    <Shield className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="truncate text-[11px] font-semibold tracking-tight text-[#0F172A] sm:text-[13.5px]">
                    ThreatTriageAgent
                  </h3>
                </div>
                <span className="hidden rounded-md border border-[#E5E7EB] px-1.5 py-0.5 text-[10px] font-medium text-[#64748B] sm:inline-block">
                  2
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#64748B]">
                Scores risk from 0–100 in context.
              </p>

              <div className="mt-2 flex flex-col items-center rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-2">
                <svg viewBox="0 0 120 72" className="h-11 w-22">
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
                    style={{ transition: "stroke 120ms ease" }}
                  />
                </svg>
                <p
                  className="-mt-2.5 font-mono tabular-nums text-[26px] leading-none font-bold transition-colors duration-150"
                  style={{ color: scoreColor }}
                >
                  {displayScore}
                  <span className="ml-0.5 text-[11px] font-normal text-[#64748B]">
                    /100
                  </span>
                </p>
                <span
                  className="mt-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors duration-150"
                  style={{
                    backgroundColor: `${scoreColor}18`,
                    color: scoreColor,
                  }}
                >
                  {scoreLabel}
                </span>
                <div className="mt-1.5 flex w-full justify-between border-t border-[#E5E7EB] pt-1 text-[10.5px]">
                  <span className="text-[#64748B]">Confidence</span>
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {preview.assessment.modelInference.confidencePct}%
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-[#F1F5F9] pt-1.5 text-[10.5px] text-[#64748B]">
              <span className="font-mono">triage.score</span>
              {(completedSteps >= 2 || activeStepIndex === 1) && (
                <span
                  className="font-medium"
                  style={{ color: scoreColor }}
                >
                  {activeStepIndex === 1 ? "scoring..." : "ran"}
                </span>
              )}
            </div>
          </div>

          <PipelineConnector
            active={handoverIndex === 1}
            passed={completedSteps >= 3}
          />

          {/* Card 3: ParentAlertAgent */}
          <div
            className={`flex min-w-0 flex-col justify-between overflow-hidden rounded-[16px] border p-2.5 transition-all duration-300 sm:p-3 ${cardStateClass(2)}`}
          >
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#7C3AED] sm:h-7 sm:w-7">
                    <Bell className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="truncate text-[11px] font-semibold tracking-tight text-[#0F172A] sm:text-[13.5px]">
                    ParentAlertAgent
                  </h3>
                </div>
                <span className="hidden rounded-md border border-[#E5E7EB] px-1.5 py-0.5 text-[10px] font-medium text-[#64748B] sm:inline-block">
                  3
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#64748B]">
                Sends a clear summary to parents.
              </p>

              <div className="mt-2 space-y-1.5">
                <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-2 text-[11px] leading-snug text-[#0F172A]">
                  {parentStep
                    ? parentStep.summary
                    : preview.scenario.description}
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#0F172A]">
                    <Lock className="h-3 w-3 text-[#7C3AED]" />
                    <span>
                      {scenarioId === "strap_cut_tamper"
                        ? "Tamper — strap cut"
                        : strapLocked
                          ? "Clasp locked"
                          : "Unlocked by parent"}
                    </span>
                  </span>
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                </div>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-[#F1F5F9] pt-1.5 text-[10.5px] text-[#64748B]">
              <span className="font-mono">alert.parent</span>
              {(completedSteps >= 3 || activeStepIndex === 2) && (
                <span className="font-medium text-[#7C3AED]">
                  {activeStepIndex === 2
                    ? "drafting..."
                    : parentStep?.status === "skipped"
                      ? "standby"
                      : "ran"}
                </span>
              )}
            </div>
          </div>

          <PipelineConnector
            active={handoverIndex === 2}
            passed={completedSteps >= 4}
          />

          {/* Card 4: RescueDispatchAgent */}
          <div
            className={`flex min-w-0 flex-col justify-between overflow-hidden rounded-[16px] border p-2.5 transition-all duration-300 sm:p-3 ${cardStateClass(3)}`}
          >
            <div>
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#ECFDF5] text-[#10B981] sm:h-7 sm:w-7">
                    <Target className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="truncate text-[11px] font-semibold tracking-tight text-[#0F172A] sm:text-[13.5px]">
                    RescueDispatchAgent
                  </h3>
                </div>
                <span className="hidden rounded-md border border-[#E5E7EB] px-1.5 py-0.5 text-[10px] font-medium text-[#64748B] sm:inline-block">
                  4
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-[#64748B]">
                Shares GPS to trusted contacts.
              </p>

              <div className="mt-2 space-y-1.5">
                <div className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F0FDF4] p-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
                  <div className="font-mono text-[10.5px] text-[#0F172A]">
                    <p>{preview.scenario.coords.lat.toFixed(4)}° N</p>
                    <p>{preview.scenario.coords.lng.toFixed(4)}° E</p>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px]">
                  <div>
                    <p className="font-semibold text-[#0F172A]">
                      Trusted contact
                    </p>
                    <p className="text-[10px] text-[#64748B]">
                      {runResult?.criticalDispatched
                        ? "Preview ready (simulated)"
                        : "Guardian · Primary (demo)"}
                    </p>
                  </div>
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                </div>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-[#F1F5F9] pt-1.5 text-[10.5px] text-[#64748B]">
              <span className="font-mono">rescue.dispatch</span>
              {(completedSteps >= 4 || activeStepIndex === 3) && (
                <span
                  className={
                    activeStepIndex === 3
                      ? "font-medium text-[#2563EB]"
                      : rescueStep?.status === "executed"
                        ? "font-semibold text-[#EF4444]"
                        : "text-[#64748B]"
                  }
                >
                  {activeStepIndex === 3
                    ? "checking..."
                    : rescueStep?.status === "skipped"
                      ? "standby"
                      : "preview ready"}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Live Typewriter Run Log */}
        <div className="mt-2.5 rounded-[16px] border border-[#E5E7EB] bg-white p-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-1.5">
            <span className="text-[12.5px] font-semibold text-[#0F172A]">
              Run log
            </span>
            <span className="inline-flex items-center gap-1 text-[10.5px] text-[#64748B]">
              <Clock className="h-3 w-3" />
              <span>Last run · {nowTime}</span>
            </span>
          </div>

          <div className="mt-1.5 space-y-0.5 font-mono text-[11px]">
            {logEntries.length > 0 ? (
              logEntries.map((entry, idx) => (
                <TypewriterLogLine
                  key={`${entry.agentId}-${entry.time}-${idx}`}
                  entry={entry}
                  isLatest={idx === logEntries.length - 1}
                />
              ))
            ) : (
              <p className="text-[#64748B]">
                Select any scenario above or in the simulator and click{" "}
                <strong className="text-[#0F172A]">Run 4-Agent Network</strong>{" "}
                to stream the live pipeline execution log.
              </p>
            )}
          </div>
        </div>

        {/* Verdict Stamp Banner (after run finishes) */}
        <AnimatePresence>
          {runResult && !running && (
            <motion.div
              key={`${runResult.runId}-verdict`}
              initial={{ opacity: 0, scale: 0.94, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 320, damping: 24 }}
              className={`mt-2.5 flex flex-col items-center justify-between gap-2 rounded-2xl border-2 px-4 py-2 sm:flex-row ${
                isCriticalFinal
                  ? "border-[#EF4444] bg-[#FEF2F2] text-[#B91C1C]"
                  : isPreAlertFinal
                    ? "border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]"
                    : "border-[#10B981] bg-[#ECFDF5] text-[#047857]"
              }`}
            >
              <div className="flex items-center gap-2">
                {isCriticalFinal ? (
                  <ShieldAlert className="h-4.5 w-4.5 shrink-0 text-[#EF4444]" />
                ) : (
                  <Check className="h-4.5 w-4.5 shrink-0 text-[#10B981]" />
                )}
                <span className="font-mono text-[13px] font-bold tracking-wider uppercase sm:text-[14px]">
                  {isCriticalFinal
                    ? "PARENT ALERTED · LOCATION SENT"
                    : isPreAlertFinal
                      ? "WATCH CLOSELY · PARENT NOTIFIED"
                      : "SAFE — NO FALSE ALARM"}
                </span>
              </div>
              <span className="font-mono text-[11.5px] font-semibold opacity-85">
                Score {runResult.finalThreatScore}/100 · {nowTime}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
