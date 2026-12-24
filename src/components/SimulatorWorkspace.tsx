"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BatteryCharging,
  Bell,
  Brain,
  CheckCircle2,
  Cpu,
  Eye,
  Heart,
  Home,
  Layers,
  Lock,
  Map as MapIcon,
  MapPin,
  Mic,
  MicOff,
  QrCode,
  Radio,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Wifi,
} from "lucide-react";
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
import type {
  IncidentAlert,
  MotionBridgePacket,
  ScenarioId,
} from "@/lib/types";
import { TelemetryWaveforms } from "@/components/TelemetryWaveforms";
import { ThreatGauge } from "@/components/ThreatGauge";
import { QRMotionBridgeModal } from "@/components/QRMotionBridgeModal";

const AuraWatch3D = dynamic(
  () => import("@/components/AuraWatch3D").then((m) => m.AuraWatch3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[310px] w-full flex-col items-center justify-center gap-2.5 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] sm:h-[380px]">
        <span className="h-9 w-9 animate-pulse rounded-xl border border-[#CBD5E1] bg-white shadow-xs" />
        <span className="text-[12.5px] font-medium text-[#64748B]">
          Preparing 3D watch...
        </span>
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

  const fetchIpLocationFallback = useCallback(async (showFeedback: boolean) => {
    try {
      const res = await fetch("/api/location", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          lat: number | null;
          lng: number | null;
          city: string | null;
        };
        if (typeof data.lat === "number" && typeof data.lng === "number") {
          setBaseCenter({
            lat: data.lat,
            lng: data.lng,
            name: data.city ? `${data.city} Safe Zone` : "Your Safe Zone",
            isLiveGps: true,
          });
          setGpsNotice(
            data.city ? `Detected location: ${data.city}` : "Live location active"
          );
          setLocating(false);
          return true;
        }
      }
    } catch {
      // Ignore fallback error
    }
    setLocating(false);
    if (showFeedback) {
      setGpsNotice("Location unavailable on device (using Karachi)");
    }
    return false;
  }, []);

  const requestRealLocation = useCallback(
    (showFeedback = false) => {
      if (showFeedback) {
        setLocating(true);
        setGpsNotice("Detecting your location...");
      }
      if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
        void fetchIpLocationFallback(showFeedback);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocating(false);
          setGpsNotice("");
          setBaseCenter({
            lat: Number(pos.coords.latitude.toFixed(5)),
            lng: Number(pos.coords.longitude.toFixed(5)),
            name: "Your Safe Zone",
            isLiveGps: true,
          });
        },
        () => {
          void fetchIpLocationFallback(showFeedback);
        },
        { enableHighAccuracy: false, timeout: 4500, maximumAge: 60000 }
      );
    },
    [fetchIpLocationFallback]
  );

  // Keep Pakistan Safe Zone on initial load; only query device GPS when user clicks "Use my location"

  useEffect(() => {
    updateSimulatorSyncState({ scenarioId, insideSafeZone, strapLocked });
  }, [scenarioId, insideSafeZone, strapLocked]);

  useEffect(() => {
    return subscribeSimulatorSyncState((next) => {
      if (next.scenarioId !== scenarioId) {
        const meta =
          SCENARIOS.find((s) => s.id === next.scenarioId) ?? SCENARIOS[0];
        setPhoneOverride(null);
        setScenarioId(meta.id);
        setInsideSafeZone(meta.defaultInsideSafeZone);
        setStrapLocked(meta.defaultStrapLocked);
      }
    });
  }, [scenarioId]);

  const sessionId = useMemo(
    () => `AG-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    []
  );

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
    }, 220);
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
      try {
        const res = await fetch("/api/triage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            childName: "Ayaan (Age 8)",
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
        const data = (await res.json()) as {
          summary: string;
          provider: string;
        };

        const alertRecord: IncidentAlert = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          event_type: eventType,
          threat_score: score,
          lat: coords.lat,
          lng: coords.lng,
          zone_label: coords.zoneLabel,
          strap_locked_at_event: strapLocked,
          audio_clip_duration_s: score >= 80 ? 10 : 0,
          ai_summary: data.summary,
          triage_provider: data.provider,
          acknowledged: false,
          created_at: new Date().toISOString(),
        };

        setIncidents((prev) => dedupeAndCapIncidents([alertRecord, ...prev]));

        const resInc = await fetch("/api/incidents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(alertRecord),
        });
        let persistedRecord = alertRecord;
        if (resInc.ok) {
          const savedJson = (await resInc.json()) as {
            incident?: IncidentAlert | null;
          };
          if (savedJson.incident) {
            persistedRecord = savedJson.incident;
            setIncidents((prev) =>
              prev.map((item) =>
                item.id === alertRecord.id ? persistedRecord : item
              )
            );
          }
        }

        broadcastRef.current?.postMessage({
          type: "INCIDENT_ADDED",
          incident: persistedRecord,
        });
      } catch {
        // Ignore network interruption silently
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

  useEffect(() => {
    if (!assessment.eventType) {
      lastEscalatedKeyRef.current = "";
      return;
    }

    const key = `${scenarioId}-${assessment.eventType}-${insideSafeZone}`;
    if (lastEscalatedKeyRef.current === key) return;
    lastEscalatedKeyRef.current = key;

    void dispatchIncidentTriage(
      assessment.eventType,
      assessment.threatScore,
      currentSample.bpm,
      currentSample.hrvMs,
      currentSample.gsrUs,
      activeCoords,
      assessment.reasonCodes
    );
  }, [
    assessment.eventType,
    assessment.threatScore,
    assessment.reasonCodes,
    scenarioId,
    insideSafeZone,
    currentSample.bpm,
    currentSample.hrvMs,
    currentSample.gsrUs,
    activeCoords,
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
    }, 300);

    return () => clearInterval(timer);
  }, [phoneModalOpen, phoneConnected, sessionId]);

  const handleSelectScenario = (id: ScenarioId) => {
    const meta = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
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

  const handleClearIncidents = async () => {
    incidentsRef.current = [];
    setIncidents([]);
    broadcastRef.current?.postMessage({ type: "INCIDENTS_CLEARED" });
    await fetch("/api/incidents", { method: "DELETE" });
  };

  const isCritical = assessment.threatLevel === "CRITICAL";
  const isTampered = !currentSample.tamperLoopIntact;

  // Web Audio dual-tone emergency siren when CRITICAL and unmuted
  useEffect(() => {
    if (!isCritical || sirenMuted) {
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
  }, [isCritical, sirenMuted]);
  const radioMode = assessment.supercapActive
    ? "Supercap emergency burst (LTE-M)"
    : isCritical
      ? "LTE-M eSIM active (sending alert)"
      : assessment.threatLevel === "PRE_ALERT"
        ? "LTE-M eSIM waking up"
        : "LTE-M sleep mode (saves battery)";

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h2 className="text-[24px] font-semibold tracking-tight text-[#0F172A] sm:text-[30px]">
            Interactive 3D Watch and Parent Command Center
          </h2>
          <p className="mt-1 font-mono text-[12px] text-[#64748B]">
            {APP_NAME} ({DEMO_DEVICE_CODE})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#475569]">
            <Radio
              className={`h-3.5 w-3.5 ${
                isCritical ? "text-[#EF4444]" : "text-[#0EA5E9]"
              }`}
            />
            <span>{radioMode}</span>
          </span>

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
        </div>
      </div>

      {/* Split-Screen Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        {/* LEFT PANEL: CHILD'S WATCH */}
        <section className="space-y-4 rounded-[24px] border border-[#E5E7EB] bg-white p-5 sm:p-6">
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

          <AuraWatch3D
            bpm={currentSample.bpm}
            threatScore={assessment.threatScore}
            threatLevel={assessment.threatLevel}
            strapLocked={strapLocked}
            tamperIntact={currentSample.tamperLoopIntact}
            exploded={exploded}
            bandOpen={bandOpen}
            selectedPart={selectedPart}
            onSelectPart={setSelectedPart}
          />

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
                onClick={() => setInsideSafeZone((z) => !z)}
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

            <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden">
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
            </div>
          </div>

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
                {assessment.modelInference.validationAccuracyPct}% acc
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
        </section>

        {/* RIGHT PANEL: PARENT COMMAND CENTER */}
        <div className="flex justify-center lg:sticky lg:top-20 lg:items-start">
          <section
            aria-label="AuraGuard Parent Mobile App"
            className="flex h-[610px] w-full max-w-[355px] flex-col overflow-hidden rounded-[38px] border-[7px] border-[#18181B] bg-white shadow-[0_24px_60px_-24px_rgba(15,23,42,0.24)] ring-1 ring-[#E5E7EB]"
          >
            {/* Full-Bleed Status Hero (Deep Slate / Amber / Critical Red) */}
            <div
              className={`px-5 pt-3.5 pb-7 text-white transition-colors duration-300 ${
                isCritical
                  ? "bg-[#DC2626]"
                  : assessment.falseAlarmSuppressed
                    ? "bg-[#B45309]"
                    : "bg-[#0F172A]"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-white/75">
                <span className="font-mono tabular-nums">9:41</span>
                <span className="font-semibold tracking-tight text-white">
                  {APP_NAME}
                </span>
                <span className="font-mono text-[10px]">LTE-M</span>
              </div>

              <div className="mt-4 flex items-end justify-between">
                <div>
                  <p className="text-[11px] font-medium text-white/75">
                    {isCritical
                      ? "Critical alert"
                      : assessment.falseAlarmSuppressed
                        ? "Active play"
                        : "Calm activity"}
                  </p>
                  <div className="mt-0.5 flex items-baseline gap-1">
                    <span className="font-mono tabular-nums text-[36px] leading-none font-bold">
                      {assessment.threatScore}
                    </span>
                    <span className="text-[12px] text-white/70">/100</span>
                  </div>
                </div>

                {isCritical ? (
                  <button
                    type="button"
                    onClick={() => setSirenMuted((m) => !m)}
                    className="rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-xs hover:bg-white/25"
                  >
                    {sirenMuted ? "Unmute siren" : "Mute siren"}
                  </button>
                ) : (
                  <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white">
                    {assessment.falseAlarmSuppressed ? "Play" : "Safe"}
                  </span>
                )}
              </div>
            </div>

            {/* Overlapping Clean White Sheet */}
            <div className="-mt-4 flex flex-1 flex-col overflow-hidden rounded-t-[24px] bg-white">
              <div className="flex-1 overflow-y-auto px-4 pt-3 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {appTab === "home" && (
                  <div className="space-y-3">
                    {/* Show live map on Home ONLY on Critical/Red alert */}
                    {isCritical && (
                      <div className="overflow-hidden rounded-2xl border border-[#EF4444]/30 bg-[#FEF2F2]/40 p-2">
                        <div className="mb-1.5 flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-[#DC2626]">
                            {insideSafeZone
                              ? "Inside Safe Zone"
                              : "Outside Safe Zone"}
                          </span>
                          <button
                            type="button"
                            disabled={locating}
                            onClick={() => requestRealLocation(true)}
                            className="font-medium text-[#0284C7] hover:underline disabled:opacity-60"
                          >
                            {locating ? "Locating..." : "Use my location"}
                          </button>
                        </div>
                        <SafeZoneMap
                          centerLat={baseCenter.lat}
                          centerLng={baseCenter.lng}
                          lat={activeCoords.lat}
                          lng={activeCoords.lng}
                          insideSafeZone={insideSafeZone}
                          isCritical={isCritical}
                        />
                      </div>
                    )}

                    {/* Native iOS-style List Rows (zero boxed cards) */}
                    <div className="divide-y divide-[#F1F5F9]">
                      {/* Row 1: Wrist Clasp with native pill switch */}
                      <div className="flex items-center justify-between py-3">
                        <div>
                          <p className="text-[13px] font-semibold text-[#0F172A]">
                            Wrist clasp
                          </p>
                          <p
                            className={`text-[11.5px] ${
                              isTampered ? "text-[#EF4444]" : "text-[#64748B]"
                            }`}
                          >
                            {isTampered
                              ? "Tamper alert — strap cut"
                              : strapLocked
                                ? "Locked by parent"
                                : "Unlocked"}
                          </p>
                        </div>
                        {!isTampered && (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={strapLocked}
                            aria-label={
                              strapLocked ? "Unlock watch" : "Lock watch"
                            }
                            onClick={handleToggleStrapLock}
                            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                              strapLocked ? "bg-[#0F172A]" : "bg-[#E2E8F0]"
                            }`}
                          >
                            <span
                              className={`h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                                strapLocked ? "translate-x-5" : "translate-x-0"
                              }`}
                            />
                          </button>
                        )}
                      </div>

                      {/* Row 2: Location */}
                      <div className="flex items-center justify-between py-3">
                        <div>
                          <p className="text-[13px] font-semibold text-[#0F172A]">
                            Location
                          </p>
                          <p className="text-[11.5px] text-[#64748B]">
                            {insideSafeZone
                              ? (() => {
                                  const lbl = baseCenter.isLiveGps
                                    ? baseCenter.name
                                    : (
                                        SCENARIOS.find(
                                          (s) => s.id === scenarioId
                                        ) ?? SCENARIOS[0]
                                      ).coords.zoneLabel;
                                  return lbl.startsWith("Inside ")
                                    ? lbl
                                    : `Inside ${lbl}`;
                                })()
                              : "Outside Safe Zone"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setAppTab("map")}
                          className="text-[12px] font-medium text-[#0284C7] hover:underline"
                        >
                          Map ›
                        </button>
                      </div>

                      {/* Row 3: Heart Rate */}
                      <div className="flex items-center justify-between py-3">
                        <div>
                          <p className="text-[13px] font-semibold text-[#0F172A]">
                            Heart rate
                          </p>
                          <p className="text-[11.5px] text-[#64748B]">
                            {assessment.falseAlarmSuppressed
                              ? "Steady running rhythm"
                              : "Live watch pulse"}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-[15px] font-semibold text-[#0F172A]">
                          {currentSample.bpm} bpm
                        </span>
                      </div>

                      {/* Row 4: Audio & Tamper Wire */}
                      <div className="flex items-center justify-between py-3">
                        <div>
                          <p className="text-[13px] font-semibold text-[#0F172A]">
                            Sensors &amp; audio
                          </p>
                          <p className="text-[11.5px] text-[#64748B]">
                            {assessment.recordAudioClip
                              ? "Recording 10s clip"
                              : assessment.audioBufferArmed
                                ? "Mic armed"
                                : "Mic off"}{" "}
                            ·{" "}
                            {currentSample.tamperLoopIntact
                              ? "Wire intact"
                              : "Wire cut"}
                          </p>
                        </div>
                        <span
                          className={`text-[12px] font-semibold ${
                            !currentSample.skinContactOptical ||
                            !currentSample.tamperLoopIntact
                              ? "text-[#EF4444]"
                              : "text-[#10B981]"
                          }`}
                        >
                          {currentSample.skinContactOptical
                            ? "On wrist"
                            : "Removed"}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {appTab === "map" && (
                  <div className="space-y-2.5 pt-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-semibold text-[#0F172A]">
                        Live GPS
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-[#64748B]">
                        {activeCoords.lat.toFixed(4)},{" "}
                        {activeCoords.lng.toFixed(4)}
                      </span>
                    </div>
                    <SafeZoneMap
                      centerLat={baseCenter.lat}
                      centerLng={baseCenter.lng}
                      lat={activeCoords.lat}
                      lng={activeCoords.lng}
                      insideSafeZone={insideSafeZone}
                      isCritical={isCritical}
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
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-[#EF4444]"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Clear</span>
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
                    <div className="pt-2.5">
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
                    </div>
                  </div>
                )}
              </div>

              {/* Clean Bottom Tab Dock */}
              <nav
                aria-label="Parent app navigation"
                className="grid grid-cols-4 border-t border-[#F1F5F9] bg-white px-2 py-2"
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
                  { id: "settings" as const, label: "Device", icon: Settings },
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
                          ? "text-[#0F172A]"
                          : "text-[#94A3B8] hover:text-[#0F172A]"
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
