"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BatteryCharging,
  Bell,
  Brain,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cpu,
  ExternalLink,
  Eye,
  Heart,
  Home,
  Layers,
  Lock,
  Map as MapIcon,
  MapPin,
  Menu,
  Mic,
  MicOff,
  Play,
  QrCode,
  Radio,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Wifi,
} from "lucide-react";
import {
  executeAgentNetworkInBrowser,
  type NetworkRunResult,
  type OtariGatewayConfig,
} from "@/lib/agentRuntime";
import { APP_NAME, DEMO_DEVICE_CODE } from "@/lib/config";
import { evaluateThreat } from "@/lib/threatEngine";
import {
  generateScenarioSample,
  SAFE_ZONE_CENTER,
  SCENARIOS,
  UNVERIFIED_ZONE_COORDS,
} from "@/lib/scenarios";
import { getSupabaseClient } from "@/lib/supabase";
import {
  subscribeSimulatorSyncState,
  updateSimulatorSyncState,
} from "@/lib/simulatorSync";
import {
  BOUNDED_SCENARIO_IDS,
  registerAuraGuardPageBridge,
} from "@/lib/auraguardBridge";
import type {
  IncidentAlert,
  MotionBridgePacket,
  ScenarioId,
} from "@/lib/types";
import { TelemetryWaveforms } from "@/components/TelemetryWaveforms";
import { ThreatGauge } from "@/components/ThreatGauge";
import { QRMotionBridgeModal } from "@/components/QRMotionBridgeModal";
import { WatchAgentOrbs } from "@/components/WatchAgentOrbs";

const AuraWatch3D = dynamic(
  () => import("@/components/AuraWatch3D").then((m) => m.AuraWatch3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[310px] w-full flex-col items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] sm:h-[380px]">
        <div className="flex flex-col items-center rounded-[28px] border border-[#CBD5E1] bg-white px-8 py-6 shadow-[0_14px_34px_-18px_rgba(15,23,42,0.2)]">
          <span className="h-9 w-9 animate-pulse rounded-full border-2 border-[#0EA5E9]/40 bg-[#EFF6FF]" />
          <span className="mt-3 text-[12px] font-semibold text-[#0F172A]">
            AuraGuard
          </span>
          <span className="mt-0.5 text-[11px] text-[#64748B]">
            Loading 3D watch…
          </span>
        </div>
      </div>
    ),
  }
);

const SafeZoneMap = dynamic(() => import("@/components/SafeZoneMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[210px] w-full items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] text-[13px] text-[#6B7280]">
      Loading Safe-Zone map...
    </div>
  ),
});

const PART_DETAILS: Record<string, { title: string; detail: string }> = {
  frame: {
    title: "Silver Case Frame",
    detail:
      "Aluminum case with the crown and side button. The parent-locked clasp anchors here.",
  },
  display: {
    title: "Curved Glass and Screen",
    detail:
      "Shows the threat ring and pulse on the watch without needing a button press.",
  },
  mcu: {
    title: "Main Chip, Motion Sensor, and Triggered Mic",
    detail:
      "Scores all sensors right on the wrist. The microphone stays off until the threat score reaches 80.",
  },
  power: {
    title: "Main Battery and Backup Supercapacitor",
    detail:
      "The backup capacitor holds 3 to 5 seconds of power so an alert still sends if someone rips the battery out.",
  },
  sensors: {
    title: "Heart Sensor and Skin Sweat Pads",
    detail:
      "Measures beat spacing, fear sweat speed, and whether the watch is touching skin.",
  },
  clasp: {
    title: "Electronic Clasp and Strap Wire",
    detail:
      "Parent app controls the wrist clasp. Cutting the strap breaks the thin wire inside and triggers an instant alert.",
  },
};


const MAX_VISIBLE_ALERTS = 6;

/**
 * Collapse repeat alerts (same event type + threat score) and cap the
 * visible log, so repeat scenario clicks never stack duplicates.
 */
function dedupeAndCapIncidents(list: IncidentAlert[]): IncidentAlert[] {
  const kept: IncidentAlert[] = [];
  for (const inc of list) {
    const isDuplicate = kept.some(
      (k) =>
        k.event_type === inc.event_type && k.threat_score === inc.threat_score
    );
    if (!isDuplicate) kept.push(inc);
    if (kept.length >= MAX_VISIBLE_ALERTS) break;
  }
  return kept;
}

function formatAlertTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
  const time = d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${date}, ${time}`;
}

export function SimulatorWorkspace() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>("normal_walk");
  const [insideSafeZone, setInsideSafeZone] = useState<boolean>(true);
  const [strapLocked, setStrapLocked] = useState<boolean>(true);
  const [exploded, setExploded] = useState<boolean>(false);
  const [bandOpen, setBandOpen] = useState<boolean>(false);
  const [selectedPart, setSelectedPart] = useState<string | null>(null);
  const [sirenMuted, setSirenMuted] = useState<boolean>(false);
  const [tick, setTick] = useState<number>(0);

  const [phoneModalOpen, setPhoneModalOpen] = useState<boolean>(false);
  const [phoneConnected, setPhoneConnected] = useState<boolean>(false);
  const [phoneOverride, setPhoneOverride] = useState<MotionBridgePacket | null>(
    null
  );
  const [incidents, setIncidents] = useState<IncidentAlert[]>([]);
  const [incidentsLoading] = useState<boolean>(false);
  const [appTab, setAppTab] = useState<"home" | "map" | "alerts" | "settings">("home");
  const [mobilePanel, setMobilePanel] = useState<"watch" | "phone">("watch");
  const [orbTrigger, setOrbTrigger] = useState<number>(0);
  const [committedPhone, setCommittedPhone] = useState<{
    scenarioId: ScenarioId;
    insideSafeZone: boolean;
  }>({ scenarioId: "normal_walk", insideSafeZone: true });
  const [pipelineRunning, setPipelineRunning] = useState<boolean>(false);
  const [showLiveLogOverlay, setShowLiveLogOverlay] = useState<boolean>(false);
  const logHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pipelineResult, setPipelineResult] = useState<NetworkRunResult | null>(
    null
  );
  const [pipelineLogs, setPipelineLogs] = useState<
    Array<{ agentId: string; time: string; summary: string }>
  >([]);
  const [otariConfig, setOtariConfig] = useState<OtariGatewayConfig>({
    enabled: false,
    baseUrl: "",
    apiKey: "",
    model: "gpt-4o-mini",
  });
  const pipelineTokenRef = useRef<number>(0);
  const [baseCenter, setBaseCenter] = useState<{
    lat: number;
    lng: number;
    name: string;
    isLiveGps: boolean;
  }>({
    lat: SAFE_ZONE_CENTER.lat,
    lng: SAFE_ZONE_CENTER.lng,
    name: SAFE_ZONE_CENTER.name,
    isLiveGps: false,
  });
  const [gpsNotice, setGpsNotice] = useState<string>("");
  const [locating, setLocating] = useState<boolean>(false);

  const requestRealLocation = useCallback((showFeedback = false) => {
    if (showFeedback) {
      setLocating(true);
      setGpsNotice("Requesting browser location permission...");
    }
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setLocating(false);
      if (showFeedback) {
        setGpsNotice("Location unavailable on this device — staying on simulated Karachi map.");
      }
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setGpsNotice("Browser location active (local view only — not sent to alerts).");
        setBaseCenter({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          name: "Your Safe Zone (local view)",
          isLiveGps: true,
        });
      },
      () => {
        setLocating(false);
        if (showFeedback) {
          setGpsNotice("Permission denied — staying on simulated Karachi map.");
        }
      },
      { enableHighAccuracy: false, timeout: 4500, maximumAge: 60000 }
    );
  }, []);

  // Keep Pakistan Safe Zone on initial load; only query device GPS when user clicks "Use my location"

  const scenarioIdRef = useRef<ScenarioId>("normal_walk");

  useEffect(() => {
    scenarioIdRef.current = scenarioId;
    updateSimulatorSyncState({ scenarioId, insideSafeZone, strapLocked });
  }, [scenarioId, insideSafeZone, strapLocked]);

  useEffect(() => {
    return subscribeSimulatorSyncState((next) => {
      if (next.scenarioId !== scenarioIdRef.current) {
        const meta =
          SCENARIOS.find((s) => s.id === next.scenarioId) ?? SCENARIOS[0];
        scenarioIdRef.current = meta.id;
        setPhoneOverride(null);
        setScenarioId(meta.id);
        setInsideSafeZone(meta.defaultInsideSafeZone);
        setStrapLocked(meta.defaultStrapLocked);
        void runAgentPipeline(
          meta.id,
          meta.defaultInsideSafeZone,
          meta.defaultStrapLocked
        );
      }
    });
  }, []);

  const [sessionId, setSessionId] = useState<string>("AG-LOCAL");

  useEffect(() => {
    setSessionId(
      `AG-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
    );
  }, []);

  const lastEscalatedKeyRef = useRef<string>("");
  const incidentsRef = useRef<IncidentAlert[]>([]);
  const lastPhoneLocationKeyRef = useRef<string>("");
  const phoneTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const broadcastRef = useRef<BroadcastChannel | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sirenTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [history, setHistory] = useState<
    Array<{ ppg: number; gsr: number; imu: number }>
  >(() =>
    Array.from({ length: 42 }, (_, idx) => ({
      ppg: Math.sin(idx * 0.45) * 0.4,
      gsr: 2.1,
      imu: 1.05,
    }))
  );

  useEffect(() => {
    const id = setInterval(() => {
      setTick((t) => t + 1);
    }, 750);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    incidentsRef.current = incidents;
  }, [incidents]);

  const currentSample = useMemo(
    () =>
      generateScenarioSample(scenarioId, tick, insideSafeZone, phoneOverride),
    [scenarioId, tick, insideSafeZone, phoneOverride]
  );

  const assessment = useMemo(
    () => evaluateThreat(currentSample),
    [currentSample]
  );

  // Parent Phone, Alert Log, and Emergency Siren wait until all 4 agents finish running
  const phoneSample = useMemo(
    () =>
      generateScenarioSample(
        committedPhone.scenarioId,
        tick,
        committedPhone.insideSafeZone,
        phoneOverride
      ),
    [committedPhone, tick, phoneOverride]
  );

  const phoneAssessment = useMemo(
    () => evaluateThreat(phoneSample),
    [phoneSample]
  );

  useEffect(() => {
    const phase = tick * 0.85;
    const isCritical = assessment.threatLevel === "CRITICAL";
    const beatFreq = currentSample.bpm / 60;
    const ppgWave =
      Math.sin(phase * beatFreq) * 0.4 +
      Math.pow(Math.max(0, Math.sin(phase * beatFreq * 0.5)), 8) *
        (isCritical ? 1.1 : 0.8);

    setHistory((prev) => [
      ...prev.slice(1),
      {
        ppg: ppgWave,
        gsr: currentSample.gsrUs,
        imu: currentSample.imuAccelG,
      },
    ]);
  }, [tick, currentSample, assessment.threatLevel]);

  const dispatchIncidentTriage = useCallback(
    async (
      eventType: NonNullable<typeof assessment.eventType>,
      score: number,
      bpm: number,
      hrvMs: number,
      gsrUs: number,
      coords: { lat: number; lng: number; zoneLabel: string },
      reasonCodes: string[]
    ) => {
      // One entry per event type + score per session: repeat scenario
      // clicks never stack near-duplicate alerts in the log.
      const isDuplicate = incidentsRef.current.some(
        (k) => k.event_type === eventType && k.threat_score === score
      );
      if (isDuplicate) return;

      // Immediately show deterministic simulated alert so Alerts tab never waits on AI triage
      const alertId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const fallbackSummary =
        eventType === "STRAP_TAMPER"
          ? `Simulated strap tamper alert near ${coords.zoneLabel} (score ${score}/100). No real message sent.`
          : eventType === "SILENT_WRIST_SOS"
            ? `Simulated 3x wrist SOS alert near ${coords.zoneLabel} (${bpm} BPM, score ${score}/100). No real message sent.`
            : `Simulated danger alert near ${coords.zoneLabel} (${bpm} BPM, ${gsrUs} µS, score ${score}/100). No real message sent.`;

      const alertRecord: IncidentAlert = {
        id: alertId,
        event_type: eventType,
        threat_score: score,
        lat: coords.lat,
        lng: coords.lng,
        zone_label: coords.zoneLabel,
        strap_locked_at_event: strapLocked,
        audio_clip_duration_s: score >= 80 ? 10 : 0,
        ai_summary: fallbackSummary,
        triage_provider: "local-deterministic",
        acknowledged: false,
        created_at: new Date().toISOString(),
      };

      setIncidents((prev) => dedupeAndCapIncidents([alertRecord, ...prev]));

      let finalRecord = alertRecord;
      try {
        const res = await fetch("/api/triage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            childName: "Demo Child",
            eventType,
            threatScore: score,
            bpm,
            hrvMs,
            gsrUs,
            zoneLabel: coords.zoneLabel,
            insideSafeZone,
            strapLocked,
            tamperIntact: currentSample.tamperLoopIntact,
            reasonCodes,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            summary?: string;
            provider?: string;
          };
          if (data.summary) {
            finalRecord = {
              ...alertRecord,
              ai_summary: data.summary,
              triage_provider: data.provider ?? "groq",
            };
            setIncidents((prev) =>
              prev.map((item) => (item.id === alertId ? finalRecord : item))
            );
          }
        }
      } catch {
        // Keep deterministic simulated alert visible if AI summary fails
      }

      try {
        const resInc = await fetch("/api/incidents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(finalRecord),
        });
        if (resInc.ok) {
          const savedJson = (await resInc.json()) as {
            incident?: IncidentAlert | null;
          };
          if (savedJson.incident) {
            finalRecord = savedJson.incident;
            setIncidents((prev) =>
              prev.map((item) => (item.id === alertId ? finalRecord : item))
            );
          }
        }
        broadcastRef.current?.postMessage({
          type: "INCIDENT_ADDED",
          incident: finalRecord,
        });
      } catch {
        // Keep local simulated alert visible on network failure
      }
    },
    [insideSafeZone, strapLocked, currentSample.tamperLoopIntact]
  );

  const activeCoords = useMemo(() => {
    if (insideSafeZone) {
      return {
        lat: baseCenter.lat + 0.0001,
        lng: baseCenter.lng + 0.0001,
        zoneLabel: baseCenter.name,
      };
    }
    return {
      lat:
        baseCenter.lat + (UNVERIFIED_ZONE_COORDS.lat - SAFE_ZONE_CENTER.lat),
      lng:
        baseCenter.lng + (UNVERIFIED_ZONE_COORDS.lng - SAFE_ZONE_CENTER.lng),
      zoneLabel: UNVERIFIED_ZONE_COORDS.zoneLabel,
    };
  }, [insideSafeZone, baseCenter]);

  const phoneCoords = useMemo(() => {
    if (committedPhone.insideSafeZone) {
      return {
        lat: baseCenter.lat + 0.0001,
        lng: baseCenter.lng + 0.0001,
        zoneLabel: baseCenter.name,
      };
    }
    return {
      lat:
        baseCenter.lat + (UNVERIFIED_ZONE_COORDS.lat - SAFE_ZONE_CENTER.lat),
      lng:
        baseCenter.lng + (UNVERIFIED_ZONE_COORDS.lng - SAFE_ZONE_CENTER.lng),
      zoneLabel: UNVERIFIED_ZONE_COORDS.zoneLabel,
    };
  }, [committedPhone.insideSafeZone, baseCenter]);

  // Strictly synthetic coordinates for simulated incident records & AI summaries —
  // NEVER derive persisted/sent incident lat/lng from real browser or paired-phone GPS.
  const simulatedIncidentCoords = useMemo(() => {
    const meta =
      SCENARIOS.find((s) => s.id === committedPhone.scenarioId) ?? SCENARIOS[0];
    if (committedPhone.insideSafeZone) {
      return {
        lat: meta.coords.lat,
        lng: meta.coords.lng,
        zoneLabel: meta.coords.zoneLabel,
      };
    }
    return {
      lat: UNVERIFIED_ZONE_COORDS.lat,
      lng: UNVERIFIED_ZONE_COORDS.lng,
      zoneLabel: UNVERIFIED_ZONE_COORDS.zoneLabel,
    };
  }, [committedPhone.scenarioId, committedPhone.insideSafeZone]);

  useEffect(() => {
    if (!phoneAssessment.eventType) {
      lastEscalatedKeyRef.current = "";
      return;
    }

    const key = `${committedPhone.scenarioId}-${phoneAssessment.eventType}-${committedPhone.insideSafeZone}`;
    if (lastEscalatedKeyRef.current === key) return;
    lastEscalatedKeyRef.current = key;

    void dispatchIncidentTriage(
      phoneAssessment.eventType,
      phoneAssessment.threatScore,
      phoneSample.bpm,
      phoneSample.hrvMs,
      phoneSample.gsrUs,
      simulatedIncidentCoords,
      phoneAssessment.reasonCodes
    );
  }, [
    phoneAssessment.eventType,
    phoneAssessment.threatScore,
    phoneAssessment.reasonCodes,
    committedPhone.scenarioId,
    committedPhone.insideSafeZone,
    phoneSample.bpm,
    phoneSample.hrvMs,
    phoneSample.gsrUs,
    simulatedIncidentCoords,
    dispatchIncidentTriage,
  ]);


  // Single entry point for phone packets (Supabase broadcast + polling).
  // Location-only packets move the map center and nothing else; motion or
  // scenario packets behave exactly as before and may also carry GPS.
  const applyPhonePacket = (packet: MotionBridgePacket) => {
    setPhoneConnected(true);

    if (
      typeof packet.lat === "number" &&
      typeof packet.lng === "number" &&
      Number.isFinite(packet.lat) &&
      Number.isFinite(packet.lng)
    ) {
      const accuracy =
        typeof packet.accuracyMeters === "number" &&
        Number.isFinite(packet.accuracyMeters)
          ? Math.round(packet.accuracyMeters)
          : null;
      const key = `${packet.lat.toFixed(5)},${packet.lng.toFixed(5)},${accuracy ?? ""}`;
      if (key !== lastPhoneLocationKeyRef.current) {
        lastPhoneLocationKeyRef.current = key;
        setBaseCenter({
          lat: packet.lat,
          lng: packet.lng,
          name: "Phone Safe Zone",
          isLiveGps: true,
        });
        setGpsNotice(
          accuracy !== null
            ? `Live phone location \u00b7 \u00b1${accuracy}m \u00b7 session only, not saved`
            : "Live phone location \u00b7 session only, not saved"
        );
      }
    }

    if (packet.locationOnly) return;

    setPhoneOverride(packet);
    if (packet.scenarioId) {
      handleSelectScenario(packet.scenarioId);
    } else if (packet.twistDetected) {
      handleSelectScenario("silent_wrist_sos");
    } else if (packet.shakeDetected) {
      handleSelectScenario("bad_touch_panic");
    }
    if (phoneTimeoutRef.current) clearTimeout(phoneTimeoutRef.current);
    phoneTimeoutRef.current = setTimeout(() => {
      setPhoneOverride(null);
    }, 2500);
  };

  useEffect(() => {
    let active = true;
    let cleanupMotionChannel: (() => void) | null = null;

    // Alert log is session-only: a fresh visitor starts with an empty log
    // instead of persisted test alerts from earlier sessions.
    void active;

    const client = getSupabaseClient();
    if (client) {
      const motionChannel = client
        .channel(`motion-bridge:${sessionId}`)
        .on("broadcast", { event: "motion" }, ({ payload }) => {
          applyPhonePacket(payload as MotionBridgePacket);
        })
        .subscribe();

      cleanupMotionChannel = () => {
        void client.removeChannel(motionChannel);
      };
    }

    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel("auraguard-local-sync");
      bc.onmessage = (evt: MessageEvent) => {
        const msg = evt.data as
          | { type: "STRAP_LOCK"; strapLocked: boolean }
          | { type: "INCIDENT_ADDED"; incident: IncidentAlert }
          | { type: "INCIDENTS_CLEARED" };
        if (msg.type === "STRAP_LOCK") {
          setStrapLocked(msg.strapLocked);
        } else if (msg.type === "INCIDENT_ADDED") {
          setIncidents((prev) => dedupeAndCapIncidents([msg.incident, ...prev]));
        } else if (msg.type === "INCIDENTS_CLEARED") {
          setIncidents([]);
        }
      };
      broadcastRef.current = bc;
    }

    return () => {
      active = false;
      cleanupMotionChannel?.();
      broadcastRef.current?.close();
      broadcastRef.current = null;
    };
  }, [sessionId]);

  useEffect(() => {
    if (!phoneModalOpen && !phoneConnected) return;
    const timer = setInterval(() => {
      void (async () => {
        try {
          const res = await fetch(`/api/motion/${sessionId}`);
          if (!res.ok) return;
          const { packet } = (await res.json()) as {
            packet: MotionBridgePacket | null;
          };
          if (!packet) return;
          applyPhonePacket(packet);
        } catch {
          // Ignore polling hiccup
        }
      })();
    }, 1000);

    return () => clearInterval(timer);
  }, [phoneModalOpen, phoneConnected, sessionId]);

  const runAgentPipeline = useCallback(
    async (
      targetScenario: ScenarioId,
      targetSafeZone: boolean,
      targetLocked: boolean
    ) => {
      const token = ++pipelineTokenRef.current;
      if (logHideTimerRef.current) {
        clearTimeout(logHideTimerRef.current);
        logHideTimerRef.current = null;
      }
      setShowLiveLogOverlay(true);
      setPipelineRunning(true);
      setPipelineResult(null);
      setPipelineLogs([]);
      setOrbTrigger((c) => c + 1);

      const fmt = () =>
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        });

      try {
        const res = await executeAgentNetworkInBrowser({
          scenarioId: targetScenario,
          insideSafeZone: targetSafeZone,
          strapLocked: targetLocked,
          otariConfig,
        });
        if (pipelineTokenRef.current !== token) return;

        for (let i = 0; i < res.steps.length; i++) {
          if (i > 0) {
            await new Promise((r) => setTimeout(r, 200));
          }
          if (pipelineTokenRef.current !== token) return;
          const step = res.steps[i];
          setPipelineLogs((prev) => [
            ...prev,
            { agentId: step.agentId, time: fmt(), summary: step.summary },
          ]);
        }
        await new Promise((r) => setTimeout(r, 220));
        if (pipelineTokenRef.current !== token) return;
        setPipelineResult(res);
      } finally {
        if (pipelineTokenRef.current === token) {
          // Always commit latest scenario to parent phone so it never lags behind on error or cancel
          setCommittedPhone({
            scenarioId: targetScenario,
            insideSafeZone: targetSafeZone,
          });
          setPipelineRunning(false);
          logHideTimerRef.current = setTimeout(() => {
            setShowLiveLogOverlay(false);
          }, 6000);
        }
      }
    },
    [otariConfig]
  );

  const handleSelectScenario = (id: ScenarioId) => {
    const meta = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
    scenarioIdRef.current = meta.id;
    setPhoneOverride(null);
    setScenarioId(meta.id);
    setInsideSafeZone(meta.defaultInsideSafeZone);
    setStrapLocked(meta.defaultStrapLocked);
    updateSimulatorSyncState({
      scenarioId: meta.id,
      insideSafeZone: meta.defaultInsideSafeZone,
      strapLocked: meta.defaultStrapLocked,
      runNonce: Date.now(),
    });
    void runAgentPipeline(
      meta.id,
      meta.defaultInsideSafeZone,
      meta.defaultStrapLocked
    );

    void fetch("/api/device", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ strap_locked: meta.defaultStrapLocked }),
    });
  };

  const handleToggleStrapLock = async () => {
    const nextLocked = !strapLocked;
    setStrapLocked(nextLocked);
    broadcastRef.current?.postMessage({
      type: "STRAP_LOCK",
      strapLocked: nextLocked,
    });

    void fetch("/api/device", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ strap_locked: nextLocked }),
    });
  };

  // Register the official Open Agentic Web site-actions bridge on window
  useEffect(() => {
    return registerAuraGuardPageBridge({
      getWatchState: () => {
        const meta =
          SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
        const coords = insideSafeZone
          ? {
              lat: SAFE_ZONE_CENTER.lat + 0.0001,
              lng: SAFE_ZONE_CENTER.lng + 0.0001,
              zoneLabel: SAFE_ZONE_CENTER.name,
            }
          : UNVERIFIED_ZONE_COORDS;
        return {
          ok: true,
          simulated: true,
          scenario: scenarioId,
          scenarioLabel: meta.label,
          insideSafeZone,
          strapLocked,
          alertLogCount: incidentsRef.current.length,
          score: assessment.threatScore,
          severity: assessment.threatLevel,
          falseAlarmSuppressed: assessment.falseAlarmSuppressed,
          bpm: currentSample.bpm,
          hrvMs: currentSample.hrvMs,
          gsrUs: currentSample.gsrUs,
          zoneLabel: coords.zoneLabel,
          availableScenarios: BOUNDED_SCENARIO_IDS,
          physicalHardwareControlled: false,
        };
      },
      selectDemoScenario: (args) => {
        if (
          typeof args?.scenario !== "string" ||
          !(BOUNDED_SCENARIO_IDS as readonly string[]).includes(args.scenario)
        ) {
          return {
            ok: false,
            field: "scenario",
            reason: `Invalid scenario. Choose one of: ${BOUNDED_SCENARIO_IDS.join(", ")}.`,
          };
        }
        const nextScenario = args.scenario as ScenarioId;
        const meta =
          SCENARIOS.find((s) => s.id === nextScenario) ?? SCENARIOS[0];
        const nextZone =
          typeof args.inside_safe_zone === "boolean"
            ? args.inside_safe_zone
            : meta.defaultInsideSafeZone;
        scenarioIdRef.current = meta.id;
        setPhoneOverride(null);
        setScenarioId(meta.id);
        setInsideSafeZone(nextZone);
        setStrapLocked(meta.defaultStrapLocked);
        updateSimulatorSyncState({
          scenarioId: meta.id,
          insideSafeZone: nextZone,
          strapLocked: meta.defaultStrapLocked,
          runNonce: Date.now(),
        });
        void runAgentPipeline(meta.id, nextZone, meta.defaultStrapLocked);
        const evalSample = generateScenarioSample(meta.id, 2, nextZone);
        const evalResult = evaluateThreat(evalSample);
        return {
          ok: true,
          simulated: true,
          scenario: meta.id,
          scenarioLabel: meta.label,
          insideSafeZone: nextZone,
          strapLocked: meta.defaultStrapLocked,
          score: evalResult.threatScore,
          severity: evalResult.threatLevel,
          falseAlarmSuppressed: evalResult.falseAlarmSuppressed,
          bpm: evalSample.bpm,
          hrvMs: evalSample.hrvMs,
          gsrUs: evalSample.gsrUs,
        };
      },
      setDemoStrapLock: (args) => {
        if (typeof args?.locked !== "boolean") {
          return {
            ok: false,
            field: "locked",
            reason: "locked must be a boolean.",
          };
        }
        setStrapLocked(args.locked);
        broadcastRef.current?.postMessage({
          type: "STRAP_LOCK",
          strapLocked: args.locked,
        });
        return {
          ok: true,
          simulated: true,
          strapLocked: args.locked,
          physicalHardwareControlled: false,
          note: "Simulated wrist clasp updated in demo UI only; no physical wearable is controlled.",
        };
      },
    });
  }, [
    scenarioId,
    insideSafeZone,
    strapLocked,
    assessment,
    currentSample,
    runAgentPipeline,
  ]);

  const handleClearIncidents = async () => {
    const confirmed = window.confirm(
      "Clear simulated alert history for this demo session?"
    );
    if (!confirmed) return;
    try {
      const res = await fetch("/api/incidents", { method: "DELETE" });
      if (!res.ok) {
        window.alert("Could not clear simulated alerts right now. Please try again.");
        return;
      }
      incidentsRef.current = [];
      setIncidents([]);
      broadcastRef.current?.postMessage({ type: "INCIDENTS_CLEARED" });
    } catch {
      window.alert("Could not reach the server to clear simulated alerts.");
    }
  };

  const isCritical = assessment.threatLevel === "CRITICAL";
  const isTampered = !currentSample.tamperLoopIntact;
  const phoneCritical = phoneAssessment.threatLevel === "CRITICAL";
  const phoneTampered = !phoneSample.tamperLoopIntact;

  // Web Audio dual-tone emergency siren ONLY after all 4 agents finish and commit CRITICAL
  useEffect(() => {
    if (!phoneCritical || sirenMuted || pipelineRunning) {
      if (sirenTimerRef.current) {
        clearInterval(sirenTimerRef.current);
        sirenTimerRef.current = null;
      }
      return;
    }

    const playBeep = () => {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;

        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          void ctx.resume();
        }

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(660, ctx.currentTime + 0.25);

        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.36);
      } catch {
        // Browser autoplay policy may block until user interacts
      }
    };

    playBeep();
    sirenTimerRef.current = setInterval(playBeep, 900);

    return () => {
      if (sirenTimerRef.current) {
        clearInterval(sirenTimerRef.current);
        sirenTimerRef.current = null;
      }
    };
  }, [phoneCritical, sirenMuted, pipelineRunning]);
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h2 className="text-[24px] font-semibold tracking-tight text-[#0F172A] sm:text-[30px]">
            Interactive 3D Watch and Parent Command Center
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPhoneModalOpen(true)}
            className="tactile-btn inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#0F172A] hover:border-[#CBD5E1]"
          >
            <QrCode className="h-3.5 w-3.5 text-[#0EA5E9]" />
            <span>
              {phoneConnected ? "Phone Linked" : "Connect Phone Motion (QR)"}
            </span>
          </button>

          <button
            type="button"
            title="AI Summary Settings"
            aria-label="Open AI Summary Settings in parent phone"
            onClick={() => setAppTab("settings")}
            className="tactile-btn inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Mobile-only Sticky Panel Switcher (< 768px only; desktop/tablet always shows both side by side) */}
      <div className="sticky top-[68px] z-30 mt-4 grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E5E7EB] bg-white/95 p-1 shadow-xs backdrop-blur-sm md:hidden">
        <button
          type="button"
          onClick={() => setMobilePanel("watch")}
          className={`rounded-xl py-2 text-[12.5px] font-semibold transition-colors ${
            mobilePanel === "watch"
              ? "bg-[#0F172A] text-white"
              : "text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          3D Watch &amp; Agents
        </button>
        <button
          type="button"
          onClick={() => setMobilePanel("phone")}
          className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2 text-[12.5px] font-semibold transition-colors ${
            mobilePanel === "phone"
              ? "bg-[#0F172A] text-white"
              : "text-[#64748B] hover:text-[#0F172A]"
          }`}
        >
          <span>Parent App</span>
          {(phoneCritical || incidents.length > 0) && (
            <span className="h-2 w-2 rounded-full bg-[#EF4444]" />
          )}
        </button>
      </div>

      {/* Split-Screen Grid */}
      <div className="mt-4 grid grid-cols-1 gap-6 md:mt-6 md:grid-cols-[1fr_355px] lg:grid-cols-[1fr_380px]">
        {/* LEFT PANEL: CHILD'S WATCH */}
        <section
          className={`space-y-4 rounded-[24px] border border-[#E5E7EB] bg-white p-4 sm:p-6 ${
            mobilePanel === "watch" ? "block" : "hidden md:block"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[18px] font-semibold tracking-tight text-[#0F172A]">
              Watch 3D Digital Twin
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setBandOpen((b) => !b);
                  setExploded(false);
                  setSelectedPart(null);
                }}
                className={`tactile-btn inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium ${
                  bandOpen
                    ? "border-[#0F172A] bg-[#0F172A] text-white"
                    : "border-[#E5E7EB] bg-[#FAFAFA] text-[#0F172A] hover:border-[#CBD5E1]"
                }`}
              >
                <span>{bandOpen ? "Close Band" : "Open Band"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setExploded((e) => !e);
                  setBandOpen(false);
                  setSelectedPart(null);
                }}
                className={`tactile-btn inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium ${
                  exploded
                    ? "border-[#0F172A] bg-[#0F172A] text-white"
                    : "border-[#E5E7EB] bg-[#FAFAFA] text-[#0F172A] hover:border-[#CBD5E1]"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>
                  {exploded ? "Assemble Watch" : "Exploded Hardware View"}
                </span>
              </button>
            </div>
          </div>

          <div
            id="agent-orbs"
            className={`grid scroll-mt-20 grid-cols-1 items-center gap-3 ${
              exploded ? "" : "md:grid-cols-[215px_1fr]"
            }`}
          >
            {!exploded && (
              <div className="order-2 md:order-1">
                <WatchAgentOrbs
                  scenarioId={scenarioId}
                  threatScore={assessment.threatScore}
                  threatLevel={assessment.threatLevel}
                  confidencePct={assessment.modelInference.confidencePct}
                  falseAlarmSuppressed={assessment.falseAlarmSuppressed}
                  bpm={currentSample.bpm}
                  gsrUs={currentSample.gsrUs}
                  tamperIntact={currentSample.tamperLoopIntact}
                  insideSafeZone={insideSafeZone}
                  lat={activeCoords.lat}
                  lng={activeCoords.lng}
                  triggerCount={orbTrigger}
                />
              </div>
            )}
            <div
              className={`relative min-w-0 ${exploded ? "" : "order-1 md:order-2"}`}
            >
              <AuraWatch3D
                bpm={phoneSample.bpm}
                threatScore={phoneAssessment.threatScore}
                threatLevel={phoneAssessment.threatLevel}
                strapLocked={strapLocked}
                tamperIntact={phoneSample.tamperLoopIntact}
                exploded={exploded}
                bandOpen={bandOpen}
                selectedPart={selectedPart}
                onSelectPart={setSelectedPart}
              />

              {/* Floating Light Frosted Glass Live Agent Log + Verdict Overlay (auto-fades out when idle) */}
              {!exploded && pipelineLogs.length > 0 && (
                <div
                  className={`pointer-events-none absolute inset-x-2.5 bottom-2.5 z-20 rounded-2xl border border-[#E5E7EB]/90 bg-white/78 p-2.5 text-[#0F172A] shadow-[0_12px_32px_-10px_rgba(15,23,42,0.14)] backdrop-blur-xl transition-all duration-500 ${
                    showLiveLogOverlay
                      ? "translate-y-0 opacity-100"
                      : "translate-y-2 opacity-0"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-[#64748B]">
                    <span className="text-[#0F172A]">Live agent pipeline</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="h-2.5 w-2.5" />
                      {pipelineLogs[pipelineLogs.length - 1]?.time}
                    </span>
                  </div>
                  <div className="space-y-1 font-mono text-[10px]">
                    {pipelineLogs.map((entry, idx) => (
                      <div
                        key={`${entry.agentId}-${entry.time}-${idx}`}
                        className="flex items-baseline gap-1.5 leading-snug text-[#475569]"
                      >
                        <span className="shrink-0 text-[#64748B]">
                          {entry.time}
                        </span>
                        <span className="shrink-0 font-semibold text-[#0F172A]">
                          {entry.agentId.replace("Agent", "")}
                        </span>
                        <span className="min-w-0 break-words text-[#475569]">
                          · {entry.summary}
                        </span>
                      </div>
                    ))}
                  </div>
                  {pipelineResult && !pipelineRunning && (
                    <div
                      className={`mt-1.5 flex items-center justify-between rounded-lg border px-2.5 py-1 font-mono text-[10.5px] font-bold tracking-wide uppercase ${
                        pipelineResult.criticalDispatched ||
                        pipelineResult.finalThreatScore >= 80
                          ? "border-[#EF4444]/35 bg-[#FEF2F2]/90 text-[#B91C1C]"
                          : pipelineResult.finalThreatScore >= 56
                            ? "border-[#F59E0B]/35 bg-[#FFFBEB]/90 text-[#B45309]"
                            : "border-[#10B981]/35 bg-[#ECFDF5]/90 text-[#047857]"
                      }`}
                    >
                      <span>
                        {pipelineResult.criticalDispatched ||
                        pipelineResult.finalThreatScore >= 80
                          ? "SIMULATED ALERT · LOCATION PREVIEW"
                          : pipelineResult.finalThreatScore >= 56
                            ? "WATCH CLOSELY"
                            : "SAFE — NO FALSE ALARM"}
                      </span>
                      <span>{pipelineResult.finalThreatScore}/100</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Persistent last scenario summary so judges can always read the outcome after overlay fades */}
          {pipelineResult && !pipelineRunning && !exploded && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-[11.5px]">
              <span className="font-medium text-[#475569]">
                Last scenario result:{" "}
                <strong className="text-[#0F172A]">
                  {pipelineResult.criticalDispatched ||
                  pipelineResult.finalThreatScore >= 80
                    ? "Simulated alert generated · Location preview (no real message sent)"
                    : pipelineResult.finalThreatScore >= 56
                      ? "Watch closely"
                      : "Safe — no false alarm"}
                </strong>
              </span>
              <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                Threat score {pipelineResult.finalThreatScore}/100
              </span>
            </div>
          )}

          {exploded && selectedPart && PART_DETAILS[selectedPart] && (
            <div className="rounded-2xl border border-[#111827]/15 bg-[#FAFAFA] px-4 py-3">
              <p className="text-[13px] font-semibold text-[#111827]">
                {PART_DETAILS[selectedPart].title}
              </p>
              <p className="mt-0.5 text-[12px] text-[#6B7280]">
                {PART_DETAILS[selectedPart].detail}
              </p>
            </div>
          )}

          {/* 5 Scenario Triggers */}
          <div>
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-semibold text-[#64748B]">
                Test scenarios
              </p>
              <button
                type="button"
                onClick={() => {
                  const nextZone = !insideSafeZone;
                  setInsideSafeZone(nextZone);
                  setCommittedPhone((prev) => ({
                    ...prev,
                    insideSafeZone: nextZone,
                  }));
                }}
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#0F172A] underline-offset-2 hover:underline"
              >
                <MapPin className="h-3.5 w-3.5 text-[#10B981]" />
                <span>
                  {insideSafeZone
                    ? (() => {
                        const lbl = baseCenter.isLiveGps
                          ? baseCenter.name
                          : (
                              SCENARIOS.find((s) => s.id === scenarioId) ??
                              SCENARIOS[0]
                            ).coords.zoneLabel;
                        return lbl.startsWith("Inside ") ? lbl : `Inside ${lbl}`;
                      })()
                    : "Outside Safe Zone"}
                </span>
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {SCENARIOS.map((sc) => {
                const active = sc.id === scenarioId;
                const dangerScenario =
                  sc.id === "bad_touch_panic" ||
                  sc.id === "silent_wrist_sos" ||
                  sc.id === "strap_cut_tamper";

                return (
                  <button
                    key={sc.id}
                    type="button"
                    title={sc.shortTag}
                    onClick={() => handleSelectScenario(sc.id)}
                    className={`tactile-btn shrink-0 rounded-full border px-3 py-1.5 text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                      active
                        ? dangerScenario
                          ? "border-[#EF4444] bg-[#FEF2F2] text-[#DC2626]"
                          : "border-[#0F172A] bg-[#0F172A] text-white"
                        : "border-[#E5E7EB] bg-[#FAFAFA] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]"
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={pipelineRunning}
                onClick={() =>
                  void runAgentPipeline(scenarioId, insideSafeZone, strapLocked)
                }
                className="tactile-btn inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#2563EB] px-3 py-1.5 text-[11.5px] font-semibold whitespace-nowrap text-white shadow-2xs hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                <Play className="h-3 w-3 fill-current" />
                <span>
                  {pipelineRunning ? "Running..." : "Re-run Pipeline"}
                </span>
              </button>
            </div>
          </div>

          <div className="hidden space-y-4 sm:block">
            <TelemetryWaveforms
              bpm={currentSample.bpm}
              gsrUs={currentSample.gsrUs}
              imuAccelG={currentSample.imuAccelG}
              threatLevel={assessment.threatLevel}
              history={history}
            />

            {/* Compact Neural Classifier + Browser Privacy Strip */}
            <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#0F172A]">
                <Brain className="h-3.5 w-3.5 text-[#0EA5E9]" />
                <span>On-watch neural classifier</span>
              </div>
              <span className="font-mono tabular-nums text-[10.5px] text-[#64748B]">
                {assessment.modelInference.modelName} ·{" "}
                {assessment.modelInference.validationAccuracyPct}% synthetic val acc
              </span>
            </div>

            <div className="mt-2 grid grid-cols-4 gap-1.5 text-[10.5px]">
              {(
                [
                  ["Safe", assessment.modelInference.probabilities.SAFE],
                  ["Play", assessment.modelInference.probabilities.ACTIVE_PLAY],
                  ["Watch", assessment.modelInference.probabilities.PRE_ALERT],
                  ["Danger", assessment.modelInference.probabilities.CRITICAL],
                ] as const
              ).map(([label, prob]) => {
                const pct = Math.min(98, Math.max(1, Math.round(prob * 100)));
                const isDanger = label === "Danger";
                return (
                  <div
                    key={label}
                    className="rounded-lg border border-[#E5E7EB] bg-white px-2 py-1.5"
                  >
                    <div className="flex items-center justify-between text-[#64748B]">
                      <span>{label}</span>
                      <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
                        {pct}%
                      </span>
                    </div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                      <div
                        className="h-full rounded-full transition-all duration-150"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: isDanger ? "#EF4444" : "#0EA5E9",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-2 flex items-center gap-2 border-t border-[#E5E7EB] pt-2 text-[11px] text-[#475569]">
              <Cpu className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
              <span className="truncate">{assessment.explanation}</span>
            </div>
          </div>
          </div>
        </section>

        {/* RIGHT PANEL: PARENT COMMAND CENTER */}
        <div
          className={`justify-center md:sticky md:top-20 md:items-start ${
            mobilePanel === "phone" ? "flex" : "hidden md:flex"
          }`}
        >
          <section
            aria-label="AuraGuard Parent Mobile App"
            className="flex h-[615px] w-full max-w-[355px] flex-col overflow-hidden rounded-[40px] border-[7px] border-[#111827] bg-white shadow-[0_24px_60px_-24px_rgba(15,23,42,0.24)] ring-1 ring-[#E5E7EB]"
          >
            {/* Dark Navy Header (matching reference UI) */}
            <div className="bg-[#0B2240] px-5 pt-3 pb-6 text-white">
              {/* iOS Status Bar */}
              <div className="flex items-center justify-between text-[11px] font-semibold text-white">
                <span className="font-mono tabular-nums">9:41</span>
                <span className="h-[14px] w-[70px] rounded-full bg-[#020617]" />
                <div className="flex items-center gap-1.5">
                  <Wifi className="h-3 w-3" />
                  <div className="flex h-2.5 w-4.5 items-center rounded-[2.5px] border border-white/75 p-[1px]">
                    <div className="h-full w-3 rounded-[1px] bg-white" />
                  </div>
                </div>
              </div>

              {/* App Header: Shield + AURA-GUARD + Settings Gear */}
              <div className="mt-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1E3A8A]/70 text-[#38BDF8] ring-1 ring-[#38BDF8]/30">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                  <span className="text-[14px] font-bold tracking-wide text-white uppercase">
                    AURA-GUARD
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Open device settings"
                  onClick={() => setAppTab("settings")}
                  className="rounded-full p-1 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <Settings className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>

            {/* Overlapping Rounded White Sheet */}
            <div className="relative -mt-3.5 flex flex-1 flex-col overflow-hidden rounded-t-[24px] bg-white">
              <div className="relative z-10 flex-1 overflow-y-auto px-4 pt-3.5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {appTab === "home" && (
                  <div className="space-y-3">
                    {/* Big Status Card: Green (Safe), Amber (Play/Watch), Red (Critical) */}
                    <div
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 transition-colors duration-200 ${
                        phoneCritical
                          ? "border-[#FECACA] bg-[#FEE2E2]"
                          : phoneAssessment.falseAlarmSuppressed ||
                              phoneAssessment.threatLevel === "PRE_ALERT"
                            ? "border-[#FDE68A] bg-[#FEF3C7]"
                            : "border-[#BBF7D0] bg-[#DCFCE7]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ${
                            phoneCritical
                              ? "bg-[#EF4444]"
                              : phoneAssessment.falseAlarmSuppressed ||
                                  phoneAssessment.threatLevel === "PRE_ALERT"
                                ? "bg-[#F59E0B]"
                                : "bg-[#10B981]"
                          }`}
                        >
                          {phoneCritical ? (
                            <ShieldAlert className="h-5 w-5" />
                          ) : (
                            <CheckCircle2 className="h-5 w-5" />
                          )}
                        </span>
                        <div>
                          <p className="text-[14.5px] font-bold tracking-tight text-[#0F172A]">
                            {pipelineRunning
                              ? "Agents checking..."
                              : phoneCritical
                                ? "Danger alert"
                                : phoneAssessment.falseAlarmSuppressed
                                  ? "Active play"
                                  : phoneAssessment.threatLevel === "PRE_ALERT"
                                    ? "Watch closely"
                                    : "All looks good"}
                          </p>
                          <p className="text-[11.5px] text-[#334155]">
                            {pipelineRunning
                              ? "Waiting for 4-agent pipeline"
                              : phoneCritical
                                ? phoneTampered
                                  ? "Strap cut tamper detected (demo)"
                                  : "Simulated alert generated (no SMS)"
                                : phoneAssessment.falseAlarmSuppressed
                                  ? "Running · No danger alert"
                                  : phoneAssessment.threatLevel === "PRE_ALERT"
                                    ? "Elevated stress detected"
                                    : "No danger detected in this scenario"}
                          </p>
                        </div>
                      </div>

                      {phoneCritical && !pipelineRunning && (
                        <button
                          type="button"
                          onClick={() => setSirenMuted((m) => !m)}
                          className="shrink-0 rounded-full bg-[#EF4444] px-2.5 py-1 text-[10.5px] font-semibold text-white hover:bg-[#DC2626]"
                        >
                          {sirenMuted ? "Unmute" : "Mute"}
                        </button>
                      )}
                    </div>

                    {/* Safety Score Card with Shield Icon, Big Score, and Mini Graph */}
                    <div className="flex items-center justify-between rounded-2xl border border-[#E5E7EB] bg-white px-3.5 py-3 shadow-2xs">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            phoneCritical
                              ? "bg-[#FEF2F2] text-[#EF4444]"
                              : phoneAssessment.falseAlarmSuppressed ||
                                  phoneAssessment.threatLevel === "PRE_ALERT"
                                ? "bg-[#FFFBEB] text-[#D97706]"
                                : "bg-[#EFF6FF] text-[#2563EB]"
                          }`}
                        >
                          <Shield className="h-5 w-5 fill-current opacity-85" />
                        </span>
                        <div>
                          <p className="text-[11.5px] font-medium text-[#64748B]">
                            Threat score
                          </p>
                          <p className="mt-0.5 flex items-baseline gap-1 font-mono tabular-nums">
                            <span className="text-[24px] leading-none font-bold text-[#0F172A]">
                              {phoneAssessment.threatScore}
                            </span>
                            <span className="text-[12px] font-medium text-[#64748B]">
                              /100
                            </span>
                          </p>
                          <p className="mt-0.5 text-[10px] text-[#64748B]">
                            Higher = higher risk
                          </p>
                        </div>
                      </div>

                      {/* Mini Illustrative Sparkline Graph */}
                      <div className="flex shrink-0 flex-col items-end">
                        <svg
                          viewBox="0 0 88 34"
                          className="h-8 w-20 shrink-0"
                          aria-hidden="true"
                        >
                          <polyline
                            fill="none"
                            stroke={
                              phoneCritical
                                ? "#EF4444"
                                : phoneAssessment.falseAlarmSuppressed ||
                                    phoneAssessment.threatLevel === "PRE_ALERT"
                                  ? "#F59E0B"
                                  : "#10B981"
                            }
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={
                              phoneCritical
                                ? "2,28 18,26 34,20 50,12 68,8 86,4"
                                : phoneAssessment.falseAlarmSuppressed
                                  ? "2,24 18,16 34,22 50,14 68,18 86,15"
                                  : "2,26 18,22 34,24 50,18 68,19 86,14"
                            }
                          />
                        </svg>
                        <span className="text-[9.5px] text-[#64748B]">
                          Illustrative trend
                        </span>
                      </div>
                    </div>

                    {/* 3 Clean List Rows: Child Location, Heart Rate, Strap Status */}
                    <div className="divide-y divide-[#F1F5F9] px-0.5">
                      {/* Row 1: Child Location */}
                      <button
                        type="button"
                        onClick={() => setAppTab("map")}
                        className="flex w-full items-center justify-between py-2.5 text-left transition-colors hover:bg-[#F8FAFC]"
                      >
                        <span className="flex items-center gap-2.5">
                          <MapPin className="h-4 w-4 shrink-0 text-[#2563EB]" />
                          <span className="text-[12.5px] font-medium text-[#0F172A]">
                            Child Location
                          </span>
                        </span>
                        <span className="flex items-center gap-1">
                          <span
                            className={`text-[12px] font-semibold ${
                              !committedPhone.insideSafeZone || phoneCritical
                                ? "text-[#EF4444]"
                                : "text-[#10B981]"
                            }`}
                          >
                            {committedPhone.insideSafeZone
                              ? (() => {
                                  const raw = baseCenter.isLiveGps
                                    ? baseCenter.name
                                    : (
                                        SCENARIOS.find(
                                          (s) =>
                                            s.id === committedPhone.scenarioId
                                        ) ?? SCENARIOS[0]
                                      ).coords.zoneLabel;
                                  return raw.replace(/^Inside\s+/i, "");
                                })()
                              : "Unverified Zone"}
                          </span>
                          <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" />
                        </span>
                      </button>

                      {/* Row 2: Heart Rate */}
                      <div className="flex items-center justify-between py-2.5">
                        <span className="flex items-center gap-2.5">
                          <Heart className="h-4 w-4 shrink-0 fill-[#2563EB] text-[#2563EB]" />
                          <span className="text-[12.5px] font-medium text-[#0F172A]">
                            Heart Rate
                          </span>
                        </span>
                        <span className="flex items-center gap-1">
                          <span
                            className={`font-mono tabular-nums text-[12.5px] font-semibold ${
                              phoneCritical
                                ? "text-[#EF4444]"
                                : phoneAssessment.falseAlarmSuppressed
                                  ? "text-[#D97706]"
                                  : "text-[#0F172A]"
                            }`}
                          >
                            {phoneSample.bpm} bpm
                          </span>
                          <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" />
                        </span>
                      </div>

                      {/* Row 3: Strap Status (tap to Lock/Unlock without clearing alerts) */}
                      <button
                        type="button"
                        disabled={phoneTampered}
                        onClick={handleToggleStrapLock}
                        className="flex w-full items-center justify-between py-2.5 text-left transition-colors hover:bg-[#F8FAFC] disabled:cursor-default"
                      >
                        <span className="flex items-center gap-2.5">
                          {strapLocked && !phoneTampered ? (
                            <Lock className="h-4 w-4 shrink-0 text-[#2563EB]" />
                          ) : (
                            <Unlock className="h-4 w-4 shrink-0 text-[#EF4444]" />
                          )}
                          <span className="text-[12.5px] font-medium text-[#0F172A]">
                            Strap Status
                          </span>
                        </span>
                        <span className="flex items-center gap-1">
                          <span
                            className={`text-[12px] font-semibold ${
                              phoneTampered
                                ? "text-[#EF4444]"
                                : strapLocked
                                  ? "text-[#10B981]"
                                  : "text-[#D97706]"
                            }`}
                          >
                            {phoneTampered
                              ? "Cut / Tamper"
                              : strapLocked
                                ? "Locked"
                                : "Unlocked"}
                          </span>
                          <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" />
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {appTab === "map" && (
                  <div className="space-y-2.5 pt-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-semibold text-[#0F172A]">
                        {baseCenter.isLiveGps
                          ? "Browser location (local)"
                          : "Simulated location"}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[#64748B]">
                        {phoneCoords.lat.toFixed(4)},{" "}
                        {phoneCoords.lng.toFixed(4)}
                      </span>
                    </div>
                    <SafeZoneMap
                      centerLat={baseCenter.lat}
                      centerLng={baseCenter.lng}
                      lat={phoneCoords.lat}
                      lng={phoneCoords.lng}
                      insideSafeZone={committedPhone.insideSafeZone}
                      isCritical={phoneCritical}
                    />
                    <div className="flex items-center justify-between pt-1 text-[11.5px]">
                      <span className="text-[#64748B]">
                        {gpsNotice
                          ? gpsNotice
                          : baseCenter.isLiveGps
                            ? "Live device GPS"
                            : "Demo: Karachi"}
                      </span>
                      <div className="flex items-center gap-3">
                        {baseCenter.isLiveGps && (
                          <button
                            type="button"
                            onClick={() => {
                              lastPhoneLocationKeyRef.current = "";
                              setGpsNotice("");
                              setBaseCenter({
                                lat: SAFE_ZONE_CENTER.lat,
                                lng: SAFE_ZONE_CENTER.lng,
                                name: SAFE_ZONE_CENTER.name,
                                isLiveGps: false,
                              });
                            }}
                            className="font-medium text-[#64748B] hover:text-[#0F172A]"
                          >
                            Reset
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={locating}
                          onClick={() => requestRealLocation(true)}
                          className="font-semibold text-[#0284C7] hover:underline disabled:opacity-60"
                        >
                          {locating ? "Locating..." : "Use my location"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {appTab === "alerts" && (
                  <div className="space-y-2.5 pt-1">
                    <div className="flex items-center justify-between">
                      <p className="text-[13px] font-semibold text-[#0F172A]">
                        Alert history
                      </p>
                      {incidents.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearIncidents}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Clear simulated alerts</span>
                        </button>
                      )}
                    </div>

                    {incidentsLoading ? (
                      <p className="py-6 text-center text-[12px] text-[#64748B]">
                        Loading alert log...
                      </p>
                    ) : incidents.length === 0 ? (
                      <div className="flex items-center gap-2.5 rounded-2xl bg-[#F8FAFC] p-3.5 text-[12px] text-[#64748B]">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
                        <span>
                          No alerts yet. Trigger Panic, 3x Wrist SOS, or Strap
                          Cut on the watch to test.
                        </span>
                      </div>
                    ) : (
                      <div className="divide-y divide-[#F1F5F9]">
                        {incidents.map((inc) => (
                          <div key={inc.id} className="py-2.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-semibold text-[#EF4444]">
                                {inc.event_type} · {inc.threat_score}/100
                              </span>
                              <span className="font-mono tabular-nums text-[#64748B]">
                                {formatAlertTimestamp(inc.created_at)}
                              </span>
                            </div>
                            <p className="mt-1 text-[12px] leading-snug text-[#0F172A]">
                              {inc.ai_summary}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {appTab === "settings" && (
                  <div className="divide-y divide-[#F1F5F9] pt-1">
                    <div className="flex items-center justify-between py-2.5 text-[12.5px]">
                      <span className="text-[#64748B]">Device ID</span>
                      <span className="font-mono text-[11.5px] font-semibold text-[#0F172A]">
                        {DEMO_DEVICE_CODE}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5 text-[12.5px]">
                      <span className="text-[#64748B]">Radio link</span>
                      <span className="font-medium text-[#0F172A]">
                        {assessment.supercapActive ? "Emergency burst" : "LTE-M eSIM"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5 text-[12.5px]">
                      <span className="text-[#64748B]">Strap wire</span>
                      <span
                        className={`font-semibold ${
                          currentSample.tamperLoopIntact
                            ? "text-[#10B981]"
                            : "text-[#EF4444]"
                        }`}
                      >
                        {currentSample.tamperLoopIntact ? "Intact" : "Cut"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5 text-[12.5px]">
                      <span className="text-[#64748B]">Skin contact</span>
                      <span
                        className={`font-semibold ${
                          currentSample.skinContactOptical
                            ? "text-[#10B981]"
                            : "text-[#EF4444]"
                        }`}
                      >
                        {currentSample.skinContactOptical
                          ? "On wrist"
                          : "Removed"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5 text-[12.5px]">
                      <span className="text-[#64748B]">Backup power</span>
                      <span
                        className={`font-semibold ${
                          assessment.supercapActive
                            ? "text-[#EF4444]"
                            : "text-[#0F172A]"
                        }`}
                      >
                        {assessment.supercapActive ? "Active" : "Standby"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between py-2.5 text-[12.5px]">
                      <span className="text-[#64748B]">AI model</span>
                      <span className="font-mono text-[11px] text-[#0F172A]">
                        {assessment.modelInference.modelName}
                      </span>
                    </div>
                    <div className="pt-2.5 space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setPhoneModalOpen(true)}
                        className="flex w-full items-center justify-between rounded-xl bg-[#F8FAFC] px-3.5 py-2.5 text-[12.5px] font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
                      >
                        <span className="flex items-center gap-2">
                          <QrCode className="h-4 w-4 text-[#0284C7]" />
                          <span>
                            {phoneConnected
                              ? "Phone Motion Bridge Linked"
                              : "Link Phone Motion (QR)"}
                          </span>
                        </span>
                        <span className="text-[11px] text-[#64748B]">›</span>
                      </button>

                      {/* AI Summary Settings (Optional) */}
                      <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-[#0F172A]">
                            AI Summary Settings
                          </span>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-[#0F172A]">
                            <input
                              type="checkbox"
                              checked={otariConfig.enabled}
                              onChange={(e) =>
                                setOtariConfig((prev) => ({
                                  ...prev,
                                  enabled: e.target.checked,
                                }))
                              }
                              className="h-3.5 w-3.5 accent-[#0F172A]"
                            />
                            <span>Custom</span>
                          </label>
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-[#64748B]">
                          Optional Otari / OpenAI-compatible gateway (stays in
                          browser).
                        </p>
                        {otariConfig.enabled && (
                          <div className="mt-2 space-y-1.5">
                            <input
                              type="url"
                              placeholder="Gateway URL"
                              value={otariConfig.baseUrl}
                              onChange={(e) =>
                                setOtariConfig((prev) => ({
                                  ...prev,
                                  baseUrl: e.target.value,
                                }))
                              }
                              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
                            />
                            <input
                              type="password"
                              placeholder="API Key (sk-...)"
                              value={otariConfig.apiKey}
                              onChange={(e) =>
                                setOtariConfig((prev) => ({
                                  ...prev,
                                  apiKey: e.target.value,
                                }))
                              }
                              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
                            />
                            <input
                              type="text"
                              placeholder="Model (gpt-4o-mini)"
                              value={otariConfig.model}
                              onChange={(e) =>
                                setOtariConfig((prev) => ({
                                  ...prev,
                                  model: e.target.value,
                                }))
                              }
                              className="w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-[11px] text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Soft Blue Wave Decoration above Bottom Nav */}
              <div className="pointer-events-none relative h-9 w-full overflow-hidden bg-white">
                <svg
                  viewBox="0 0 360 48"
                  preserveAspectRatio="none"
                  className="h-full w-full"
                  aria-hidden="true"
                >
                  <path
                    d="M0,26 C70,42 135,10 215,24 C275,34 320,16 360,22 L360,48 L0,48 Z"
                    fill="#E0F2FE"
                  />
                  <path
                    d="M0,34 C85,18 165,44 250,28 C300,19 335,28 360,32 L360,48 L0,48 Z"
                    fill="#BAE6FD"
                    opacity="0.65"
                  />
                </svg>
              </div>

              {/* Clean Bottom Tab Dock (Home | Map | Alerts | More) */}
              <nav
                aria-label="Parent app navigation"
                className="grid grid-cols-4 border-t border-[#E5E7EB] bg-white px-2 py-2"
              >
                {[
                  { id: "home" as const, label: "Home", icon: Home },
                  { id: "map" as const, label: "Map", icon: MapIcon },
                  {
                    id: "alerts" as const,
                    label: "Alerts",
                    icon: Bell,
                    badge: incidents.length,
                  },
                  { id: "settings" as const, label: "More", icon: Menu },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = appTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setAppTab(tab.id)}
                      className={`relative flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10.5px] font-medium transition-colors ${
                        active
                          ? "text-[#2563EB]"
                          : "text-[#64748B] hover:text-[#0F172A]"
                      }`}
                    >
                      <span className="relative">
                        <Icon className="h-4 w-4" />
                        {tab.badge ? (
                          <span className="absolute -top-1.5 -right-2 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#EF4444] px-1 text-[8.5px] font-bold text-white">
                            {tab.badge}
                          </span>
                        ) : null}
                      </span>
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </section>
        </div>
      </div>

      <QRMotionBridgeModal
        open={phoneModalOpen}
        sessionId={sessionId}
        phoneConnected={phoneConnected}
        onClose={() => setPhoneModalOpen(false)}
      />
    </div>
  );
}
