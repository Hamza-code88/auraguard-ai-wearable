"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BatteryCharging,
  Brain,
  CheckCircle2,
  Cpu,
  Database,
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
  const [localDbReady, setLocalDbReady] = useState<boolean>(false);
  const [supabaseReady, setSupabaseReady] = useState<boolean>(false);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [incidents, setIncidents] = useState<IncidentAlert[]>([]);

  const sessionId = useMemo(
    () => `AG-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    []
  );

  const lastEscalatedKeyRef = useRef<string>("");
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

        setIncidents((prev) => [alertRecord, ...prev].slice(0, 20));

        if (supabaseReady) {
          const client = getSupabaseClient();
          if (client) {
            void client.from("incident_alerts").insert({
              device_id: deviceId,
              event_type: alertRecord.event_type,
              threat_score: alertRecord.threat_score,
              lat: alertRecord.lat,
              lng: alertRecord.lng,
              zone_label: alertRecord.zone_label,
              strap_locked_at_event: alertRecord.strap_locked_at_event,
              audio_clip_duration_s: alertRecord.audio_clip_duration_s,
              ai_summary: alertRecord.ai_summary,
              triage_provider: alertRecord.triage_provider,
            });
          }
        } else {
          void fetch("/api/incidents", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(alertRecord),
          });
        }
        broadcastRef.current?.postMessage({
          type: "INCIDENT_ADDED",
          incident: alertRecord,
        });
      } catch {
        // Ignore network interruption in demo
      }
    },
    [
      insideSafeZone,
      strapLocked,
      currentSample.tamperLoopIntact,
      supabaseReady,
      deviceId,
    ]
  );

  const activeCoords = useMemo(() => {
    if (insideSafeZone) {
      return {
        lat: SAFE_ZONE_CENTER.lat + 0.0001,
        lng: SAFE_ZONE_CENTER.lng + 0.0001,
        zoneLabel: SAFE_ZONE_CENTER.name,
      };
    }
    return UNVERIFIED_ZONE_COORDS;
  }, [insideSafeZone]);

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

  useEffect(() => {
    let active = true;
    let cleanupSupabase: (() => void) | null = null;

    void (async () => {
      try {
        const statusRes = await fetch("/api/supabase-status", {
          cache: "no-store",
        });
        const { ready } = (await statusRes.json()) as { ready: boolean };

        if (ready && active) {
          const client = getSupabaseClient();
          if (client) {
            const [{ data: devData }, { data: incData }] = await Promise.all([
              client
                .from("devices")
                .select("id")
                .eq("device_code", DEMO_DEVICE_CODE)
                .maybeSingle(),
              client
                .from("incident_alerts")
                .select("*")
                .order("created_at", { ascending: false })
                .limit(20),
            ]);

            if (devData && active) {
              setDeviceId(devData.id);
              // Initial normal_walk state always starts with clasp locked
              setStrapLocked(true);
              setSupabaseReady(true);
              void client
                .from("devices")
                .update({ strap_locked: true, updated_at: new Date().toISOString() })
                .eq("device_code", DEMO_DEVICE_CODE);
            }
            if (Array.isArray(incData) && active) {
              setIncidents(incData as IncidentAlert[]);
            }

            const deviceChannel = client
              .channel("devices-sync")
              .on(
                "postgres_changes",
                {
                  event: "UPDATE",
                  schema: "public",
                  table: "devices",
                  filter: `device_code=eq.${DEMO_DEVICE_CODE}`,
                },
                (payload) => {
                  const updated = payload.new as { strap_locked?: boolean };
                  if (typeof updated.strap_locked === "boolean") {
                    setStrapLocked(updated.strap_locked);
                  }
                }
              )
              .subscribe();

            const motionChannel = client
              .channel(`motion-bridge:${sessionId}`)
              .on("broadcast", { event: "motion" }, ({ payload }) => {
                const packet = payload as MotionBridgePacket;
                setPhoneConnected(true);
                setPhoneOverride(packet);
                if (packet.twistDetected) {
                  setScenarioId("silent_wrist_sos");
                } else if (packet.shakeDetected) {
                  setScenarioId("bad_touch_panic");
                  setInsideSafeZone(false);
                }
                if (phoneTimeoutRef.current)
                  clearTimeout(phoneTimeoutRef.current);
                phoneTimeoutRef.current = setTimeout(() => {
                  setPhoneOverride(null);
                }, 2500);
              })
              .subscribe();

            cleanupSupabase = () => {
              void client.removeChannel(deviceChannel);
              void client.removeChannel(motionChannel);
            };
            return;
          }
        }

        const [devRes, incRes] = await Promise.all([
          fetch("/api/device"),
          fetch("/api/incidents"),
        ]);
        if (devRes.ok && active) {
          await devRes.json();
          // Initial normal_walk scenario always starts with clasp locked
          setStrapLocked(true);
          setLocalDbReady(true);
        }
        if (incRes.ok && active) {
          const { incidents: saved } = (await incRes.json()) as {
            incidents: IncidentAlert[];
          };
          if (Array.isArray(saved) && saved.length > 0) {
            setIncidents(saved);
          }
        }
      } catch {
        // Fallback to in-memory state
      }
    })();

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
          setIncidents((prev) => [msg.incident, ...prev].slice(0, 20));
        } else if (msg.type === "INCIDENTS_CLEARED") {
          setIncidents([]);
        }
      };
      broadcastRef.current = bc;
    }

    return () => {
      active = false;
      cleanupSupabase?.();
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

          setPhoneConnected(true);
          setPhoneOverride(packet);
          if (packet.twistDetected) {
            setScenarioId("silent_wrist_sos");
          } else if (packet.shakeDetected) {
            setScenarioId("bad_touch_panic");
            setInsideSafeZone(false);
          }
          if (phoneTimeoutRef.current) clearTimeout(phoneTimeoutRef.current);
          phoneTimeoutRef.current = setTimeout(() => {
            setPhoneOverride(null);
          }, 2500);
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

    if (supabaseReady) {
      const client = getSupabaseClient();
      if (client) {
        void client
          .from("devices")
          .update({
            strap_locked: meta.defaultStrapLocked,
            updated_at: new Date().toISOString(),
          })
          .eq("device_code", DEMO_DEVICE_CODE);
      }
    } else {
      void fetch("/api/device", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strap_locked: meta.defaultStrapLocked }),
      });
    }
  };

  const handleToggleStrapLock = async () => {
    const nextLocked = !strapLocked;
    setStrapLocked(nextLocked);
    broadcastRef.current?.postMessage({
      type: "STRAP_LOCK",
      strapLocked: nextLocked,
    });

    if (supabaseReady) {
      const client = getSupabaseClient();
      if (client) {
        await client
          .from("devices")
          .update({
            strap_locked: nextLocked,
            updated_at: new Date().toISOString(),
          })
          .eq("device_code", DEMO_DEVICE_CODE);
        return;
      }
    }

    void fetch("/api/device", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ strap_locked: nextLocked }),
    });
  };

  const handleClearIncidents = async () => {
    setIncidents([]);
    broadcastRef.current?.postMessage({ type: "INCIDENTS_CLEARED" });
    if (supabaseReady && deviceId) {
      const client = getSupabaseClient();
      if (client) {
        await client
          .from("incident_alerts")
          .delete()
          .eq("device_id", deviceId);
        return;
      }
    }
    void fetch("/api/incidents", { method: "DELETE" });
  };

  const isCritical = assessment.threatLevel === "CRITICAL";
  const isTampered = !currentSample.tamperLoopIntact;
  const persistenceLabel = supabaseReady
    ? "Synced with Supabase"
    : localDbReady
      ? "Saved on this device (demo)"
      : "Saved on this device (demo)";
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

          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#475569]">
            <Database className="h-3.5 w-3.5 text-[#10B981]" />
            <span>{persistenceLabel}</span>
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
                    ? "Inside School Safe Zone"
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
              lat={activeCoords.lat}
              lng={activeCoords.lng}
              insideSafeZone={insideSafeZone}
              isCritical={isCritical}
            />
            <p className="mt-1.5 text-[11px] text-[#64748B]">
              Demo location: Karachi
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-semibold text-[#64748B]">
                Parent alert log
              </p>
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-[#64748B]">
                  {persistenceLabel}
                </span>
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
            </div>

            <div className="mt-2.5 max-h-[200px] space-y-2.5 overflow-y-auto pr-1">
              {incidents.length === 0 ? (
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
                incidents.map((inc) => (
                  <div
                    key={inc.id}
                    className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#EF4444]">
                        {inc.event_type} (Score {inc.threat_score}/100)
                      </span>
                      <span className="rounded-full border border-[#E5E7EB] bg-white px-2 py-0.5 text-[10px] font-medium text-[#64748B]">
                        {inc.triage_provider === "local-fallback"
                          ? "Built-in summary"
                          : inc.triage_provider}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#0F172A]">
                      {inc.ai_summary}
                    </p>
                  </div>
                ))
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
