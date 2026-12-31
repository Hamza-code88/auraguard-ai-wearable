"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Bell,
  Check,
  Copy,
  Download,
  MapPin,
  Minus,
  Plus,
  Shield,
  ShieldAlert,
} from "lucide-react";
import type { ScenarioId } from "@/lib/types";
import { getCanonicalScenarioSnapshot } from "@/lib/scenarios";

export interface InspectorTraceEvent {
  id?: string;
  phase?: string;
  kind?: string;
  input?: string;
  agent?: string;
  model?: string;
  respModel?: string;
  tool?: string;
  toolKind?: string;
  durationMs?: number;
  status?: string;
  error?: string;
  args?: Record<string, unknown>;
  result?: unknown;
  preview?: string;
}

export interface AgentOriginItem {
  name: string;
  role: string;
  tools: string[];
  accent: "slate" | "blue" | "amber" | "indigo" | "green";
}

interface AgentGraphInspectorProps {
  events: InspectorTraceEvent[];
  scenarioId: ScenarioId;
  strapLocked: boolean;
  insideSafeZone: boolean;
  origins: AgentOriginItem[];
  onExportJson: () => void;
}

type InspectorTab = "timeline" | "payload" | "origins";

const SPECIALIST_NODES = [
  {
    id: "WatchSensorAgent",
    label: "WatchSensor",
    fullLabel: "WatchSensorAgent",
    accent: "blue" as const,
  },
  {
    id: "ThreatTriageAgent",
    label: "ThreatTriage",
    fullLabel: "ThreatTriageAgent",
    accent: "amber" as const,
  },
  {
    id: "ParentAlertAgent",
    label: "ParentAlert",
    fullLabel: "ParentAlertAgent",
    accent: "indigo" as const,
  },
  {
    id: "RescueDispatchAgent",
    label: "RescueDispatch",
    fullLabel: "RescueDispatchAgent",
    accent: "green" as const,
  },
] as const;

function formatDuration(ms?: number): string {
  if (ms == null || Number.isNaN(ms)) return "—";
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.round(ms)}ms`;
}

function safeParseJson(text?: string): Record<string, unknown> | null {
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function tagMeta(ev: InspectorTraceEvent): { label: string; cls: string } {
  const isCritical =
    String(ev.preview ?? "").includes("CRITICAL") ||
    JSON.stringify(ev.result ?? "").includes("CRITICAL");
  switch (ev.kind) {
    case "run":
      return {
        label: "RUN",
        cls: "bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]",
      };
    case "agent":
      return {
        label: "AGENT",
        cls: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]",
      };
    case "model_call":
      return {
        label: "LLM",
        cls: "bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]",
      };
    case "tool_call":
      return {
        label: "TOOL",
        cls: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
      };
    case "tool_result":
      return isCritical
        ? {
            label: "RESULT",
            cls: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
          }
        : {
            label: "RESULT",
            cls: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
          };
    default:
      return {
        label: (ev.kind || "EVENT").slice(0, 6).toUpperCase(),
        cls: "bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]",
      };
  }
}

function eventSummary(ev: InspectorTraceEvent): string {
  switch (ev.kind) {
    case "run":
      return ev.input || "Assistant run";
    case "agent":
      return ev.agent === "AuraGuardFrontAgent"
        ? "AuraGuard Front Agent"
        : ev.agent || "Agent";
    case "model_call":
      return ev.respModel || ev.model || "Model call";
    case "tool_call":
      return (ev.tool || "tool").replace(/^website_/, "");
    case "tool_result": {
      const parsed =
        (ev.result && typeof ev.result === "object"
          ? (ev.result as Record<string, unknown>)
          : null) ?? safeParseJson(ev.preview);
      if (parsed) {
        const score = parsed.score ?? parsed.threatScore;
        const sev = parsed.severity ?? parsed.threatLevel;
        if (score != null && sev != null) return `score ${score} · ${sev}`;
        if (parsed.scenario) return `scenario: ${String(parsed.scenario)}`;
      }
      return (ev.tool || "result").replace(/^website_/, "");
    }
    default:
      return ev.kind || "Event";
  }
}

function extractDisplayFields(
  ev: InspectorTraceEvent | null,
  fallback: Array<{ key: string; value: string; critical?: boolean }>
): Array<{ key: string; value: string; critical?: boolean }> {
  if (!ev) return fallback;
  const obj =
    (ev.result && typeof ev.result === "object"
      ? (ev.result as Record<string, unknown>)
      : null) ??
    safeParseJson(ev.preview) ??
    (ev.args && Object.keys(ev.args).length > 0 ? ev.args : null);

  if (!obj) {
    const basic: Array<{ key: string; value: string; critical?: boolean }> = [
      { key: "event", value: ev.kind || "event" },
    ];
    if (ev.agent) basic.push({ key: "agent", value: ev.agent });
    if (ev.tool)
      basic.push({ key: "tool", value: ev.tool.replace(/^website_/, "") });
    if (ev.respModel || ev.model)
      basic.push({ key: "model", value: ev.respModel || ev.model || "" });
    if (ev.durationMs != null)
      basic.push({ key: "duration", value: formatDuration(ev.durationMs) });
    if (ev.status)
      basic.push({
        key: "status",
        value: ev.status,
        critical: ev.status === "error",
      });
    return basic;
  }

  const preferredOrder = [
    "scenario",
    "score",
    "threatScore",
    "severity",
    "threatLevel",
    "zoneLabel",
    "simulated",
    "smsSent",
    "dispatched",
    "strapLocked",
    "insideSafeZone",
  ];
  const entries: Array<{ key: string; value: string; critical?: boolean }> = [];
  const used = new Set<string>();

  for (const key of preferredOrder) {
    if (key in obj && obj[key] !== undefined && obj[key] !== null) {
      const val = String(obj[key]);
      const isCrit =
        (key === "severity" || key === "threatLevel") &&
        val.toUpperCase() === "CRITICAL";
      const isHighScore =
        (key === "score" || key === "threatScore") && Number(obj[key]) >= 80;
      entries.push({ key, value: val, critical: isCrit || isHighScore });
      used.add(key);
    }
  }

  for (const [k, v] of Object.entries(obj)) {
    if (entries.length >= 6) break;
    if (used.has(k) || k === "action" || k === "requestId" || k === "ok")
      continue;
    if (v === undefined || v === null || typeof v === "object") continue;
    entries.push({ key: k, value: String(v).slice(0, 42) });
  }

  return entries.length > 0 ? entries : fallback;
}

function NodeIcon({
  accent,
  critical,
}: {
  accent: "slate" | "blue" | "amber" | "indigo" | "green";
  critical?: boolean;
}) {
  if (critical) {
    return (
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]">
        <ShieldAlert className="h-3.5 w-3.5" />
      </span>
    );
  }
  switch (accent) {
    case "slate":
      return (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] text-[#0F172A]">
          <Shield className="h-3.5 w-3.5" />
        </span>
      );
    case "blue":
      return (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#BAE6FD] bg-[#EFF6FF] text-[#0284C7]">
          <Activity className="h-3.5 w-3.5" />
        </span>
      );
    case "amber":
      return (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]">
          <ShieldAlert className="h-3.5 w-3.5" />
        </span>
      );
    case "indigo":
      return (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] text-[#4F46E5]">
          <Bell className="h-3.5 w-3.5" />
        </span>
      );
    case "green":
      return (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]">
          <MapPin className="h-3.5 w-3.5" />
        </span>
      );
  }
}

export function AgentGraphInspector({
  events,
  scenarioId,
  strapLocked,
  insideSafeZone,
  origins,
  onExportJson,
}: AgentGraphInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>("timeline");
  const [zoom, setZoom] = useState(100);
  const [selectedEventIdx, setSelectedEventIdx] = useState<number | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showAllEvents, setShowAllEvents] = useState(false);
  const [copied, setCopied] = useState(false);

  const liveSnapshot = useMemo(
    () => getCanonicalScenarioSnapshot(scenarioId),
    [scenarioId]
  );
  const isCriticalScenario = liveSnapshot.assessment.threatLevel === "CRITICAL";

  // Deduplicate start/end pairs by event id so Timeline stays crisp and readable
  const timelineEvents = useMemo(() => {
    const map = new Map<string, InspectorTraceEvent>();
    const list: InspectorTraceEvent[] = [];
    for (const ev of events) {
      if (ev.phase === "update") continue;
      if (ev.kind === "agent" && ev.phase === "start") {
        // Keep agent events for route highlighting, show once
      }
      if (ev.id) {
        const prev = map.get(ev.id);
        if (prev) {
          const merged = { ...prev, ...ev };
          map.set(ev.id, merged);
          const idx = list.indexOf(prev);
          if (idx >= 0) list[idx] = merged;
          continue;
        }
        map.set(ev.id, ev);
      }
      list.push(ev);
    }
    // Prioritize crisp concise events (most recent first or execution order)
    return list.filter((e) =>
      ["run", "tool_call", "tool_result", "model_call", "agent"].includes(
        e.kind || ""
      )
    );
  }, [events]);

  // Scope graph highlighting strictly to the latest run START -> END
  // (engine emits both phase="start" and phase="end" for kind="run", so matching
  // without phase==="start" would slice at the trailing END event and drop every child call).
  const latestRunStartId = useMemo(() => {
    for (let i = events.length - 1; i >= 0; i--) {
      if (events[i]?.kind === "run" && events[i]?.phase === "start") {
        return events[i].id || `idx-${i}`;
      }
    }
    return null;
  }, [events]);

  // Clear stale selection whenever a new run begins so Selected Output never shows a prior run's tool
  useEffect(() => {
    setSelectedEventIdx(null);
    setSelectedNodeId(null);
  }, [latestRunStartId]);

  const latestRunEvents = useMemo(() => {
    let lastStartIdx = -1;
    for (let i = events.length - 1; i >= 0; i--) {
      if (events[i]?.kind === "run" && events[i]?.phase === "start") {
        lastStartIdx = i;
        break;
      }
    }
    return lastStartIdx >= 0 ? events.slice(lastStartIdx) : events;
  }, [events]);

  // Determine which specialist nodes actually ran in the latest trace
  const activeAgents = useMemo(() => {
    const active = new Set<string>();
    for (const ev of latestRunEvents) {
      if (ev.kind === "agent" && ev.agent && ev.agent !== "AuraGuardFrontAgent") {
        active.add(ev.agent);
      }
      if (ev.tool) {
        if (
          ev.tool.includes("get_watch_state") ||
          ev.tool.includes("select_demo") ||
          ev.tool.includes("strap_lock")
        ) {
          active.add("WatchSensorAgent");
        }
        if (ev.tool.includes("analyze_demo_scenario")) {
          active.add("ThreatTriageAgent");
        }
        if (ev.tool.includes("parent_alert")) {
          active.add("ParentAlertAgent");
        }
        if (ev.tool.includes("rescue")) {
          active.add("RescueDispatchAgent");
        }
      }
    }
    return active;
  }, [latestRunEvents]);

  const nodeHasNoExecution = useMemo(() => {
    if (!selectedNodeId || selectedNodeId === "AuraGuardFrontAgent") return false;
    return !activeAgents.has(selectedNodeId);
  }, [activeAgents, selectedNodeId]);

  const selectedEvent = useMemo(() => {
    // User explicitly clicked a Timeline row (historical inspection allowed)
    if (selectedEventIdx != null && timelineEvents[selectedEventIdx]) {
      return timelineEvents[selectedEventIdx];
    }

    // Scope automatic/node selection strictly to the latest run START -> END
    // so a no-tool turn never displays a prior turn's tool output as its own.
    const latestPool = latestRunEvents.filter((e) =>
      ["run", "tool_call", "tool_result", "model_call", "agent"].includes(
        e.kind || ""
      )
    );

    if (selectedNodeId) {
      if (selectedNodeId !== "AuraGuardFrontAgent" && !activeAgents.has(selectedNodeId)) {
        return null;
      }
      const match = [...latestPool]
        .reverse()
        .find(
          (ev) =>
            ev.agent === selectedNodeId ||
            (selectedNodeId === "WatchSensorAgent" &&
              (ev.tool?.includes("watch_state") ||
                ev.tool?.includes("select_demo") ||
                ev.tool?.includes("strap_lock"))) ||
            (selectedNodeId === "ThreatTriageAgent" &&
              ev.tool?.includes("analyze_demo")) ||
            (selectedNodeId === "ParentAlertAgent" &&
              ev.tool?.includes("parent_alert")) ||
            (selectedNodeId === "RescueDispatchAgent" &&
              ev.tool?.includes("rescue"))
        );
      return match ?? null;
    }

    const lastResult = [...latestPool]
      .reverse()
      .find((ev) => ev.kind === "tool_result");
    return lastResult ?? latestPool[latestPool.length - 1] ?? null;
  }, [activeAgents, latestRunEvents, selectedEventIdx, selectedNodeId, timelineEvents]);

  const fallbackFields = useMemo(
    () => [
      { key: "scenario", value: scenarioId },
      {
        key: "score",
        value: String(liveSnapshot.assessment.threatScore),
        critical: isCriticalScenario,
      },
      {
        key: "severity",
        value: liveSnapshot.assessment.threatLevel,
        critical: isCriticalScenario,
      },
      { key: "strapLocked", value: String(strapLocked) },
      { key: "insideSafeZone", value: String(insideSafeZone) },
      { key: "simulated", value: "true" },
    ],
    [
      insideSafeZone,
      isCriticalScenario,
      liveSnapshot.assessment.threatLevel,
      liveSnapshot.assessment.threatScore,
      scenarioId,
      strapLocked,
    ]
  );

  const selectedFields = useMemo(
    () => extractDisplayFields(selectedEvent, fallbackFields),
    [fallbackFields, selectedEvent]
  );

  const payloadJson = useMemo(() => {
    if (selectedEvent) {
      const matchingResult =
        selectedEvent.kind === "tool_call" && selectedEvent.tool
          ? [...latestRunEvents]
              .reverse()
              .find(
                (e) =>
                  e.kind === "tool_result" && e.tool === selectedEvent.tool
              )
          : undefined;
      const parsedResult =
        selectedEvent.result ??
        safeParseJson(selectedEvent.preview) ??
        matchingResult?.result ??
        safeParseJson(matchingResult?.preview) ??
        undefined;
      const rawPreview =
        parsedResult === undefined
          ? selectedEvent.preview ?? matchingResult?.preview
          : undefined;
      const clean = {
        kind: selectedEvent.kind,
        agent: selectedEvent.agent,
        tool: selectedEvent.tool?.replace(/^website_/, ""),
        model: selectedEvent.respModel || selectedEvent.model,
        durationMs: selectedEvent.durationMs,
        status: selectedEvent.status,
        args: selectedEvent.args,
        ...(parsedResult !== undefined ? { result: parsedResult } : {}),
        ...(rawPreview ? { preview: rawPreview } : {}),
      };
      return JSON.stringify(clean, null, 2);
    }
    return JSON.stringify(
      {
        scenario: scenarioId,
        score: liveSnapshot.assessment.threatScore,
        severity: liveSnapshot.assessment.threatLevel,
        strapLocked,
        insideSafeZone,
        simulated: true,
        smsSent: false,
      },
      null,
      2
    );
  }, [
    insideSafeZone,
    liveSnapshot.assessment.threatLevel,
    liveSnapshot.assessment.threatScore,
    scenarioId,
    selectedEvent,
    strapLocked,
  ]);

  const handleCopyPayload = async () => {
    try {
      await navigator.clipboard.writeText(payloadJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

  const handleZoomOut = () => setZoom((z) => Math.max(85, z - 15));
  const handleZoomIn = () => setZoom((z) => Math.min(115, z + 15));

  const frontActive = events.length > 0;
  const watchActive = activeAgents.has("WatchSensorAgent");
  const triageActive = activeAgents.has("ThreatTriageAgent");
  const alertActive = activeAgents.has("ParentAlertAgent");
  const rescueActive = activeAgents.has("RescueDispatchAgent");

  return (
    <div
      className="flex h-full min-h-0 flex-col bg-white"
      aria-label="Agent graph and origins inspector"
    >
      {/* Top header */}
      <div className="flex h-[58px] shrink-0 items-center justify-between gap-2 border-b border-[#EEF2F6] px-4 sm:px-5">
        <h3 className="text-[15.5px] font-bold tracking-[-0.02em] text-[#0F172A]">
          Agent graph &amp; origins
        </h3>
        <div className="flex items-center gap-2">
          <div
            className="hidden items-center overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] sm:inline-flex"
            aria-label="Graph zoom controls"
          >
            <button
              type="button"
              onClick={handleZoomOut}
              aria-label="Zoom out"
              className="flex h-7 w-7 items-center justify-center border-r border-[#E2E8F0] text-[#475569] transition-colors hover:bg-white hover:text-[#0F172A]"
            >
              <Minus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(100)}
              className="px-2 font-mono text-[11px] font-medium tabular-nums text-[#475569] hover:text-[#0F172A]"
              title="Reset zoom"
            >
              {zoom}%
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              aria-label="Zoom in"
              className="flex h-7 w-7 items-center justify-center border-l border-[#E2E8F0] text-[#475569] transition-colors hover:bg-white hover:text-[#0F172A]"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[11.5px] font-medium text-[#334155] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-[#94A3B8] hover:text-[#0F172A]"
          >
            <Download className="h-3 w-3" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* Top half: Dot-grid drafting canvas — exact 4-across Variant 4 fanning Bezier topology */}
      <div
        className="relative flex min-h-[268px] flex-1 basis-[49%] items-center justify-center overflow-hidden border-b border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-4"
        style={{
          backgroundImage: "radial-gradient(#CBD5E1 1px, transparent 1px)",
          backgroundSize: "18px 18px",
        }}
      >
        <div
          className="relative w-full transition-transform duration-200 ease-out"
          style={{ transform: `scale(${zoom / 100})` }}
        >
          {/* Desktop 4-across hub-and-spoke canvas matching Variant 4 exactly */}
          <div className="relative hidden h-[212px] w-full sm:block">
            <svg
              viewBox="0 0 600 212"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              {/* Front -> WatchSensor (card 1 center x=72) */}
              <path
                d="M300 66 C 300 108, 72 90, 72 146"
                fill="none"
                stroke={watchActive ? "#0EA5E9" : "#CBD5E1"}
                strokeWidth={watchActive ? 2.2 : 1.6}
              />
              {/* Front -> ThreatTriage (card 2 center x=224) */}
              <path
                d="M300 66 C 300 104, 224 94, 224 146"
                fill="none"
                stroke={triageActive ? "#0EA5E9" : "#CBD5E1"}
                strokeWidth={triageActive ? 2.2 : 1.6}
              />
              {/* Front -> ParentAlert (card 3 center x=376) */}
              <path
                d="M300 66 C 300 104, 376 94, 376 146"
                fill="none"
                stroke={alertActive ? "#0EA5E9" : "#CBD5E1"}
                strokeWidth={alertActive ? 2.2 : 1.6}
              />
              {/* Front -> RescueDispatch (card 4 center x=528) */}
              <path
                d="M300 66 C 300 108, 528 90, 528 146"
                fill="none"
                stroke={rescueActive ? "#0EA5E9" : "#CBD5E1"}
                strokeWidth={rescueActive ? 2.2 : 1.6}
                strokeDasharray={rescueActive ? undefined : "4 4"}
              />
            </svg>

            {/* Exact curve midpoint pills: analyze & preview */}
            <span
              className={`pointer-events-none absolute left-[43.7%] top-[101px] z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border bg-white px-2 py-0.5 font-mono text-[9.5px] font-semibold leading-none transition-colors ${
                triageActive
                  ? "border-[#BAE6FD] text-[#0369A1]"
                  : "border-[#E2E8F0] text-[#64748B]"
              }`}
            >
              analyze
            </span>
            <span
              className={`pointer-events-none absolute left-[56.3%] top-[101px] z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border bg-white px-2 py-0.5 font-mono text-[9.5px] font-semibold leading-none transition-colors ${
                alertActive
                  ? "border-[#BAE6FD] text-[#0369A1]"
                  : "border-[#E2E8F0] text-[#64748B]"
              }`}
            >
              preview
            </span>

            {/* Root Coordinator Node */}
            <button
              type="button"
              onClick={() => {
                setSelectedNodeId("AuraGuardFrontAgent");
                setSelectedEventIdx(null);
              }}
              className={`absolute left-1/2 top-[18px] z-10 flex h-[48px] -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-[13px] border-[1.5px] bg-white px-4 text-[12.5px] font-bold text-[#0F172A] transition-all ${
                selectedNodeId === "AuraGuardFrontAgent" || frontActive
                  ? "border-[#0EA5E9] shadow-[0_12px_28px_-14px_rgba(14,165,233,0.42)]"
                  : "border-[#0EA5E9] shadow-[0_12px_28px_-14px_rgba(14,165,233,0.34)]"
              }`}
            >
              <NodeIcon accent="slate" />
              <span>AuraGuard Front Agent</span>
            </button>

            {/* 4 Specialist Nodes in ONE crisp horizontal row */}
            <div className="absolute inset-x-0 top-[142px] z-10 grid grid-cols-4 gap-2">
              {SPECIALIST_NODES.map((node) => {
                const isSelected = selectedNodeId === node.id;
                const isActive = activeAgents.has(node.id);
                const isTriageCritical =
                  node.id === "ThreatTriageAgent" && isCriticalScenario;
                const isRescueIdle =
                  node.id === "RescueDispatchAgent" && !isActive && !isSelected;

                return (
                  <button
                    key={node.id}
                    type="button"
                    title={node.fullLabel}
                    onClick={() => {
                      setSelectedNodeId(isSelected ? null : node.id);
                      setSelectedEventIdx(null);
                    }}
                    className={`flex h-[46px] w-full items-center gap-1.5 rounded-[13px] border bg-white px-2 text-left text-[10.8px] font-bold tracking-[-0.015em] text-[#0F172A] transition-all hover:shadow-[0_10px_24px_-14px_rgba(15,23,42,0.24)] ${
                      isSelected
                        ? isTriageCritical
                          ? "border-[1.5px] border-[#EF4444] shadow-[0_10px_24px_-12px_rgba(239,68,68,0.28)]"
                          : "border-[1.5px] border-[#0EA5E9] shadow-[0_10px_24px_-12px_rgba(14,165,233,0.3)]"
                        : isTriageCritical
                          ? "border-[1.5px] border-[#EF4444] shadow-[0_10px_24px_-12px_rgba(239,68,68,0.26)]"
                          : isActive
                            ? "border-[#93C5FD] shadow-[0_8px_22px_-12px_rgba(14,165,233,0.22)]"
                            : "border-[#CBD5E1] shadow-[0_8px_20px_-14px_rgba(15,23,42,0.16)]"
                    } ${isRescueIdle ? "opacity-78 hover:opacity-100" : "opacity-100"}`}
                  >
                    <NodeIcon accent={node.accent} critical={isTriageCritical} />
                    <span className="truncate whitespace-nowrap">
                      {node.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mobile compact stack fallback */}
          <div className="flex flex-col gap-3 sm:hidden">
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setSelectedNodeId("AuraGuardFrontAgent");
                  setSelectedEventIdx(null);
                }}
                className="flex items-center gap-2 rounded-[13px] border-[1.5px] border-[#0EA5E9] bg-white px-4 py-2 text-[12px] font-bold text-[#0F172A] shadow-[0_8px_20px_-12px_rgba(14,165,233,0.3)]"
              >
                <NodeIcon accent="slate" />
                <span>AuraGuard Front Agent</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SPECIALIST_NODES.map((node) => {
                const isSelected = selectedNodeId === node.id;
                const isTriageCritical =
                  node.id === "ThreatTriageAgent" && isCriticalScenario;
                return (
                  <button
                    key={node.id}
                    type="button"
                    title={node.fullLabel}
                    onClick={() => {
                      setSelectedNodeId(isSelected ? null : node.id);
                      setSelectedEventIdx(null);
                    }}
                    className={`flex items-center gap-1.5 rounded-[12px] border bg-white px-2.5 py-2 text-left text-[11px] font-bold text-[#0F172A] ${
                      isTriageCritical
                        ? "border-[#EF4444]"
                        : isSelected
                          ? "border-[#0EA5E9]"
                          : "border-[#CBD5E1]"
                    }`}
                  >
                    <NodeIcon accent={node.accent} critical={isTriageCritical} />
                    <span className="truncate">{node.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom half: Tabbed Inspector */}
      <div className="flex min-h-[268px] flex-1 basis-[54%] flex-col overflow-hidden bg-white">
        <div
          className="flex shrink-0 items-center gap-6 border-b border-[#E2E8F0] px-5"
          role="tablist"
          aria-label="Inspector views"
        >
          {(
            [
              { id: "timeline", label: "Timeline" },
              { id: "payload", label: "Payload" },
              { id: "origins", label: "Origins" },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`border-b-2 py-2.5 text-[12.5px] font-semibold transition-colors ${
                  active
                    ? "border-[#0F172A] text-[#0F172A]"
                    : "border-transparent text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-[#FCFDFE] p-4">
          {tab === "timeline" && (
            <div className="grid h-full grid-cols-1 gap-3.5 sm:grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)]">
              <div className="flex flex-col gap-2 overflow-y-auto pr-0.5">
                {timelineEvents.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedNodeId(null);
                      setSelectedEventIdx(null);
                    }}
                    className="grid grid-cols-[62px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[10px] border border-[#0F172A] bg-[#F8FAFC] px-3 py-2.5 text-left text-[12px]"
                  >
                    <span className="inline-flex justify-center rounded-md border border-[#E2E8F0] bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[9.5px] font-bold tracking-[0.04em] text-[#334155]">
                      SYNC
                    </span>
                    <span className="truncate font-semibold text-[#0F172A]">
                      {liveSnapshot.scenario.label}
                    </span>
                    <span className="font-mono text-[10.5px] tabular-nums text-[#64748B]">
                      live
                    </span>
                  </button>
                ) : (
                  <>
                    {(showAllEvents ? timelineEvents : timelineEvents.slice(-8)).map(
                      (ev, localIdx, arr) => {
                        const actualIdx = showAllEvents
                          ? localIdx
                          : timelineEvents.length - arr.length + localIdx;
                        const active =
                          selectedEvent === ev ||
                          (selectedNodeId === null && selectedEventIdx === actualIdx);
                        const tag = tagMeta(ev);
                        return (
                          <button
                            key={ev.id || `${ev.kind}-${actualIdx}`}
                            type="button"
                            onClick={() => {
                              setSelectedNodeId(null);
                              setSelectedEventIdx(actualIdx);
                            }}
                            className={`grid grid-cols-[62px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[10px] border px-3 py-2 text-left text-[11.8px] transition-colors ${
                              active
                                ? "border-[#0F172A] bg-[#F8FAFC]"
                                : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1]"
                            }`}
                          >
                            <span
                              className={`inline-flex justify-center rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] font-bold tracking-[0.04em] ${tag.cls}`}
                            >
                              {tag.label}
                            </span>
                            <span className="break-words font-medium text-[#0F172A]">
                              {eventSummary(ev)}
                            </span>
                            <span className="font-mono text-[10.5px] tabular-nums text-[#64748B]">
                              {formatDuration(ev.durationMs)}
                            </span>
                          </button>
                        );
                      }
                    )}
                    {timelineEvents.length > 8 && (
                      <button
                        type="button"
                        onClick={() => setShowAllEvents((v) => !v)}
                        className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-[11px] font-medium text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                      >
                        {showAllEvents
                          ? "Show latest 8"
                          : `Show all ${timelineEvents.length} events`}
                      </button>
                    )}
                  </>
                )}
              </div>

              <div className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-3">
                <div className="mb-1.5 text-[12px] font-bold text-[#0F172A]">
                  {selectedNodeId ? selectedNodeId : "Selected Output"}
                </div>
                {nodeHasNoExecution ? (
                  <p className="py-3 text-[11.5px] leading-relaxed text-[#64748B]">
                    No execution yet for this agent in the latest run.
                  </p>
                ) : (
                  <>
                    {!selectedNodeId &&
                      selectedEventIdx === null &&
                      events.length > 0 &&
                      !latestRunEvents.some(
                        (e) =>
                          e.kind === "tool_call" || e.kind === "tool_result"
                      ) && (
                        <p className="mb-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] text-[#475569]">
                          No tool called in this request.
                        </p>
                      )}
                    <div className="flex flex-col divide-y divide-[#F1F5F9]">
                      {selectedFields.map((row) => (
                        <div
                          key={row.key}
                          className="flex items-start justify-between gap-2 py-1 text-[11.5px]"
                        >
                          <span className="shrink-0 text-[#64748B]">{row.key}</span>
                          <span
                            className={`break-words text-right font-mono font-semibold ${
                              row.critical ? "text-[#B91C1C]" : "text-[#0F172A]"
                            }`}
                          >
                            {row.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {tab === "payload" && (
            <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
              <div className="flex items-center justify-between border-b border-[#F1F5F9] px-3 py-2">
                <span className="text-[11.5px] font-semibold text-[#0F172A]">
                  JSON Payload
                </span>
                <button
                  type="button"
                  onClick={handleCopyPayload}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[11px] font-medium text-[#334155] hover:border-[#CBD5E1]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-[#059669]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="min-h-0 flex-1 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-[#334155]">
                {payloadJson}
              </pre>
            </div>
          )}

          {tab === "origins" && (
            <div className="flex flex-col gap-2">
              {origins.map((origin) => (
                <div
                  key={origin.name}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <NodeIcon accent={origin.accent} />
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold text-[#0F172A]">
                        {origin.name}
                      </div>
                      <div className="whitespace-normal break-words text-[11px] leading-snug text-[#64748B]">
                        {origin.role}
                      </div>
                    </div>
                  </div>
                  <div className="flex max-w-[46%] flex-wrap justify-end gap-1">
                    {origin.tools.map((tool) => (
                      <span
                        key={tool}
                        className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[9.5px] text-[#475569]"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
              <p className="pt-1 text-center text-[11px] text-[#64748B]">
                Deterministic browser simulator tools only — no real SMS or
                emergency calls.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
