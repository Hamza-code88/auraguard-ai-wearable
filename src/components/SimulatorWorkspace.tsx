"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BatteryCharging,
  Brain,
  CheckCircle2,
  Cpu,
  Eye,
  Layers,
  Lock,
  MapPin,
  Mic,
  MicOff,
  QrCode,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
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
      <div className="flex h-[410px] w-full items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] text-[13px] text-[#6B7280]">
        Loading 3D watch...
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
const ALERT_DEDUPE_WINDOW_MS = 60_000;

/**
 * Collapse repeat alerts (same event type + threat score within 60s of a
 * kept alert) and cap the visible log, so old test duplicates never fill
 * the parent alert log on first load.
 */
function dedupeAndCapIncidents(list: IncidentAlert[]): IncidentAlert[] {
  const kept: IncidentAlert[] = [];
  for (const inc of list) {
    const t = new Date(inc.created_at).getTime();
    const isDuplicate = kept.some(
      (k) =>
        k.event_type === inc.event_type &&
        k.threat_score === inc.threat_score &&
        Math.abs(new Date(k.created_at).getTime() - t) <
          ALERT_DEDUPE_WINDOW_MS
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
  const [modelMode, setModelMode] = useState<"blender" | "threejs">("blender");
  const [selectedPart, setSelectedPart] = useState<string | null>(null);
  const [sirenMuted, setSirenMuted] = useState<boolean>(false);
  const [tick, setTick] = useState<number>(0);

  const [phoneModalOpen, setPhoneModalOpen] = useState<boolean>(false);
  const [phoneConnected, setPhoneConnected] = useState<boolean>(false);
  const [phoneOverride, setPhoneOverride] = useState<MotionBridgePacket | null>(
    null
  );
  const [incidents, setIncidents] = useState<IncidentAlert[]>([]);
  const [incidentsLoading, setIncidentsLoading] = useState<boolean>(true);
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
      // Never stack a duplicate same-type/same-score alert within 60s.
      const now = Date.now();
      const isDuplicate = incidentsRef.current.some(
        (k) =>
          k.event_type === eventType &&
          k.threat_score === score &&
          now - new Date(k.created_at).getTime() < ALERT_DEDUPE_WINDOW_MS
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
      lat: baseCenter.lat + 0.0032,
      lng: baseCenter.lng + 0.0035,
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

    void (async () => {
      try {
        const incRes = await fetch("/api/incidents", { cache: "no-store" });
        if (incRes.ok && active) {
          const { incidents: saved } = (await incRes.json()) as {
            incidents?: IncidentAlert[];
          };
          setIncidents(Array.isArray(saved) ? dedupeAndCapIncidents(saved) : []);
        } else if (active) {
          setIncidents([]);
        }
      } catch {
        if (active) {
          setIncidents([]);
        }
      } finally {
        if (active) {
          setIncidentsLoading(false);
        }
      }
    })();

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
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* LEFT PANEL: CHILD'S WATCH */}
        <section className="space-y-4 rounded-[24px] border border-[#E5E7EB] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[18px] font-semibold tracking-tight text-[#0F172A]">
              Watch 3D Digital Twin
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-full border border-[#E5E7EB] bg-[#FAFAFA] p-0.5 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setModelMode("blender")}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    modelMode === "blender"
                      ? "bg-[#0F172A] text-white"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  Blender 3D
                </button>
                <button
                  type="button"
                  onClick={() => setModelMode("threejs")}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    modelMode === "threejs"
                      ? "bg-[#0F172A] text-white"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  Three.js
                </button>
              </div>

              <button
                type="button"
                onClick={() => setBandOpen((b) => !b)}
                className={`tactile-btn inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium ${
                  bandOpen
                    ? "border-[#0F172A] bg-[#0F172A] text-white"
                    : "border-[#E5E7EB] bg-[#FAFAFA] text-[#0F172A] hover:border-[#CBD5E1]"
                }`}
              >
                <span>{bandOpen ? "Close Loop Band" : "Open Band"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setExploded((e) => !e);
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
            modelMode={modelMode}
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

            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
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
                    onClick={() => handleSelectScenario(sc.id)}
                    className={`tactile-btn rounded-xl border px-3 py-2.5 text-left ${
                      active
                        ? dangerScenario
                          ? "border-[#EF4444] bg-[#EF4444]/8 text-[#0F172A]"
                          : "border-[#0F172A] bg-[#0F172A] text-white"
                        : "border-[#E5E7EB] bg-[#FAFAFA] text-[#0F172A] hover:border-[#CBD5E1]"
                    }`}
                  >
                    <p className="text-[12px] font-semibold">{sc.label}</p>
                    <p
                      className={`mt-0.5 text-[10px] ${
                        active && !dangerScenario
                          ? "text-white/75"
                          : "text-[#64748B]"
                      }`}
                    >
                      {sc.shortTag}
                    </p>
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

          {/* Live Neural Classifier Output */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-[#0F172A]">
                <Brain className="h-4 w-4 text-[#0EA5E9]" />
                <span>Trained neural classifier</span>
              </div>
              <span className="font-mono tabular-nums text-[11px] text-[#64748B]">
                {assessment.modelInference.modelName} (
                {assessment.modelInference.validationAccuracyPct}% val acc · n=
                {assessment.modelInference.totalSamples})
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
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
                    className="rounded-xl border border-[#E5E7EB] bg-white px-2.5 py-2"
                  >
                    <div className="flex items-center justify-between text-[#64748B]">
                      <span>{label}</span>
                      <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
                        {pct}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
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
          </div>

          <div className="flex items-start gap-3 rounded-2xl border border-[#10B981]/25 bg-[#10B981]/6 px-4 py-3">
            <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
            <div className="text-[12px]">
              <p className="font-semibold text-[#0F172A]">
                Sensor checks run in your browser without streaming raw data
              </p>
              <p className="mt-0.5 text-[#475569]">{assessment.explanation}</p>
            </div>
          </div>
        </section>

        {/* RIGHT PANEL: PARENT COMMAND CENTER */}
        <section className="space-y-4 rounded-[24px] border border-[#E5E7EB] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[18px] font-semibold tracking-tight text-[#0F172A]">
              Parent Command Center
            </h3>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-semibold ${
                isCritical
                  ? "border-[#EF4444]/30 bg-[#EF4444]/10 text-[#EF4444]"
                  : "border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]"
              }`}
            >
              {isCritical ? (
                <ShieldAlert className="h-3.5 w-3.5" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              {assessment.threatLevel}
            </span>
          </div>

          <ThreatGauge
            score={assessment.threatScore}
            level={assessment.threatLevel}
            falseAlarmSuppressed={assessment.falseAlarmSuppressed}
            sirenMuted={sirenMuted}
            onToggleMute={() => setSirenMuted((m) => !m)}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div
              className={`flex items-center justify-between rounded-2xl border p-4 ${
                isTampered
                  ? "border-[#EF4444]/40 bg-[#EF4444]/5"
                  : "border-[#E5E7EB] bg-[#FAFAFA]"
              }`}
            >
              <div>
                <p className="text-[12px] font-medium text-[#64748B]">
                  Wrist clasp
                </p>
                <p
                  className={`mt-1 text-[15px] font-semibold ${
                    isTampered ? "text-[#EF4444]" : "text-[#0F172A]"
                  }`}
                >
                  {isTampered
                    ? "Tamper alert (Strap cut)"
                    : strapLocked
                      ? "Locked by parent"
                      : "Unlocked"}
                </p>
              </div>

              {!isTampered && (
                <button
                  type="button"
                  onClick={handleToggleStrapLock}
                  className={`tactile-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-medium text-white ${
                    strapLocked ? "bg-[#0F172A]" : "bg-[#10B981]"
                  }`}
                >
                  {strapLocked ? (
                    <>
                      <Unlock className="h-3.5 w-3.5" />
                      <span>Unlock</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      <span>Lock</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
              <p className="text-[12px] font-medium text-[#64748B]">
                Microphone
              </p>
              <div className="mt-1 flex items-center gap-2">
                {assessment.recordAudioClip ? (
                  <>
                    <Mic className="h-4 w-4 text-[#EF4444]" />
                    <span className="text-[14px] font-semibold text-[#EF4444]">
                      Recording 10s clip
                    </span>
                  </>
                ) : (
                  <>
                    <MicOff className="h-4 w-4 text-[#64748B]" />
                    <span className="text-[14px] font-semibold text-[#0F172A]">
                      {assessment.audioBufferArmed ? "Ready to record" : "Off"}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-[12px]">
            <div className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5">
              <p className="text-[#64748B]">Strap wire</p>
              <p
                className={`mt-1 font-semibold ${
                  currentSample.tamperLoopIntact
                    ? "text-[#10B981]"
                    : "text-[#EF4444]"
                }`}
              >
                {currentSample.tamperLoopIntact ? "Intact" : "Cut"}
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5">
              <span className="flex items-center gap-1 text-[#64748B]">
                <Eye className="h-3 w-3" /> Skin contact
              </span>
              <p
                className={`mt-1 font-semibold ${
                  currentSample.skinContactOptical
                    ? "text-[#10B981]"
                    : "text-[#EF4444]"
                }`}
              >
                {currentSample.skinContactOptical ? "On wrist" : "Removed"}
              </p>
            </div>
            <div className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5">
              <span className="flex items-center gap-1 text-[#64748B]">
                <BatteryCharging className="h-3 w-3" /> Backup power
              </span>
              <p
                className={`mt-1 font-semibold ${
                  assessment.supercapActive
                    ? "text-[#EF4444]"
                    : "text-[#0F172A]"
                }`}
              >
                {assessment.supercapActive ? "Active" : "Standby"}
              </p>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#64748B]">
                Safe-Zone map
              </span>
              <span className="font-mono tabular-nums text-[#475569]">
                {activeCoords.lat.toFixed(4)}, {activeCoords.lng.toFixed(4)}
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
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#64748B]">
              <span>
                {gpsNotice
                  ? gpsNotice
                  : baseCenter.isLiveGps
                    ? "Live device GPS"
                    : "Demo location: Karachi"}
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
                    className="font-medium text-[#64748B] hover:text-[#0F172A] hover:underline"
                  >
                    Reset demo
                  </button>
                )}
                <button
                  type="button"
                  disabled={locating}
                  onClick={() => requestRealLocation(true)}
                  className="font-medium text-[#0EA5E9] hover:underline disabled:opacity-60"
                >
                  {locating ? "Locating..." : "Use my location"}
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-semibold text-[#64748B]">
                Parent alert log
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

            <div className="mt-2.5 max-h-[200px] space-y-2.5 overflow-y-auto pr-1">
              {incidentsLoading ? (
                <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3.5 text-[13px] text-[#64748B]">
                  Loading alert log...
                </div>
              ) : incidents.length === 0 ? (
                <div className="flex items-center gap-2.5 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3.5 text-[13px] text-[#64748B]">
                  <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                  <span>
                    No alerts yet. Pick{" "}
                    <strong className="text-[#0F172A]">
                      Bad Touch / Panic
                    </strong>
                    , <strong className="text-[#0F172A]">3x Wrist SOS</strong>,
                    or <strong className="text-[#0F172A]">Strap Cut</strong> on
                    the left to test a parent alert.
                  </span>
                </div>
              ) : (
                incidents.map((inc) => {
                  const formattedTime = formatAlertTimestamp(inc.created_at);
                  return (
                    <div
                      key={inc.id}
                      className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-[#EF4444]">
                          {inc.event_type} (Score {inc.threat_score}/100)
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono tabular-nums text-[10px] text-[#64748B]">
                            {formattedTime}
                          </span>
                          <span className="rounded-full border border-[#E5E7EB] bg-white px-2 py-0.5 text-[10px] font-medium text-[#64748B]">
                            {inc.triage_provider === "local-fallback"
                              ? "Built-in summary"
                              : inc.triage_provider}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-[#0F172A]">
                        {inc.ai_summary}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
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
