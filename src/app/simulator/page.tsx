"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BatteryCharging,
  CheckCircle2,
  Cpu,
  Eye,
  Layers,
  Lock,
  MapPin,
  Mic,
  MicOff,
  QrCode,
  ShieldAlert,
  ShieldCheck,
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
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import type {
  IncidentAlert,
  MotionBridgePacket,
  ScenarioId,
} from "@/lib/types";
import { Navbar } from "@/components/Navbar";
import { TelemetryWaveforms } from "@/components/TelemetryWaveforms";
import { ThreatGauge } from "@/components/ThreatGauge";
import { QRMotionBridgeModal } from "@/components/QRMotionBridgeModal";

const AuraWatch3D = dynamic(
  () => import("@/components/AuraWatch3D").then((m) => m.AuraWatch3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[410px] w-full items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] text-[13px] text-[#6B7280]">
        Loading 3D Watch Digital Twin...
      </div>
    ),
  }
);

const SafeZoneMap = dynamic(() => import("@/components/SafeZoneMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[210px] w-full items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] text-[13px] text-[#6B7280]">
      Loading Safe-Zone Map...
    </div>
  ),
});

const PART_DETAILS: Record<string, { title: string; detail: string }> = {
  display: {
    title: "Curved Sapphire Display + Status Ring",
    detail:
      "Shows threat ring & BPM locally without requiring a button press during panic.",
  },
  mcu: {
    title: "Espressif ESP32-S3 + Bosch BMI270 + Knowles SPH0645",
    detail:
      "Runs local Edge-AI sensor fusion on-wrist. SPH0645 MEMS mic stays OFF until Threat ≥ 80.",
  },
  power: {
    title: "400mAh LiPo + Backup Supercapacitor",
    detail:
      "Supercapacitor reserves 3–5s emergency burst power if the strap or main battery is severed.",
  },
  sensors: {
    title: "MAX30102 Optical PPG + Gold Ag/AgCl GSR Pads",
    detail:
      "Reads HRV drop, fear micro-sweat slope, and backside optical skin-contact continuity.",
  },
  clasp: {
    title: "Latching Solenoid Clasp + Conductive Strap Loop",
    detail:
      "App-locked wrist clasp with embedded continuity wire; cutting triggers instant tamper burst.",
  },
};

export default function SimulatorPage() {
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
  const [supabaseSynced, setSupabaseSynced] = useState<boolean>(false);
  const [incidents, setIncidents] = useState<IncidentAlert[]>([]);

  const sessionId = useMemo(
    () => `AG-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    []
  );

  const lastEscalatedKeyRef = useRef<string>("");
  const phoneTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [history, setHistory] = useState<
    Array<{ ppg: number; gsr: number; imu: number }>
  >(() =>
    Array.from({ length: 42 }, (_, idx) => ({
      ppg: Math.sin(idx * 0.45) * 0.4,
      gsr: 2.1,
      imu: 1.05,
    }))
  );

  // Live 5 Hz physiological simulation loop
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

  // Update waveform ring buffer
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

  // Trigger AI Triage when crossing into PRE_ALERT or CRITICAL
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

        setIncidents((prev) => [alertRecord, ...prev].slice(0, 8));

        // Optional Supabase persistence (non-blocking)
        const client = getSupabaseClient();
        if (client && supabaseSynced) {
          void client.from("incident_alerts").insert({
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
      } catch {
        // Ignore network interruption in local demo
      }
    },
    [insideSafeZone, strapLocked, currentSample.tamperLoopIntact, supabaseSynced]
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

  // Supabase Realtime setup (gracefully optional if SQL not yet applied)
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client || !isSupabaseConfigured()) return;

    let active = true;
    void (async () => {
      const { data, error } = await client
        .from("devices")
        .select("strap_locked")
        .eq("device_code", DEMO_DEVICE_CODE)
        .maybeSingle();

      if (!error && data && active) {
        setSupabaseSynced(true);
        setStrapLocked(Boolean(data.strap_locked));
      }
    })();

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

    // QR Phone Motion Bridge Broadcast Listener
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
        if (phoneTimeoutRef.current) clearTimeout(phoneTimeoutRef.current);
        phoneTimeoutRef.current = setTimeout(() => {
          setPhoneOverride(null);
        }, 2500);
      })
      .subscribe();

    return () => {
      active = false;
      void client.removeChannel(deviceChannel);
      void client.removeChannel(motionChannel);
    };
  }, [sessionId]);

  const handleSelectScenario = (id: ScenarioId) => {
    setPhoneOverride(null);
    setScenarioId(id);
    const meta = SCENARIOS.find((s) => s.id === id);
    if (meta) {
      setInsideSafeZone(meta.defaultInsideSafeZone);
    }
  };

  const handleToggleStrapLock = async () => {
    const nextLocked = !strapLocked;
    setStrapLocked(nextLocked);

    const client = getSupabaseClient();
    if (client && supabaseSynced) {
      await client
        .from("devices")
        .update({ strap_locked: nextLocked, updated_at: new Date().toISOString() })
        .eq("device_code", DEMO_DEVICE_CODE);
    }
  };

  const isCritical = assessment.threatLevel === "CRITICAL";

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#111827]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Top Simulator Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-5">
          <div>
            <div className="flex items-center gap-2 text-[12px] font-medium text-[#6B7280]">
              <span className="inline-block h-2 w-2 rounded-full bg-[#10B981]" />
              <span>{APP_NAME} Interactive Digital Twin</span>
              <span>•</span>
              <span>Device {DEMO_DEVICE_CODE}</span>
            </div>
            <h1 className="mt-1 text-[24px] font-semibold tracking-tight text-[#111827] sm:text-[28px]">
              Split-Screen Watch &amp; Parent Command Center
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#4B5563]">
              <Wifi className="h-3.5 w-3.5 text-[#10B981]" />
              <span>
                {supabaseSynced
                  ? "Supabase Realtime Connected"
                  : "Local Edge Twin Mode"}
              </span>
            </span>

            <button
              type="button"
              onClick={() => setPhoneModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#111827] transition-transform duration-100 hover:border-[#D1D5DB] active:scale-[0.97]"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>
                {phoneConnected ? "Phone Linked" : "Connect Phone Motion (QR)"}
              </span>
            </button>
          </div>
        </div>

        {/* Main Split-Screen Grid */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* LEFT PANEL: CHILD'S SMARTWATCH DIGITAL TWIN */}
          <section className="space-y-4 rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">
                  Left Panel • Child Wearable
                </p>
                <h2 className="text-[18px] font-semibold text-[#111827]">
                  Smartwatch 3D Digital Twin
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBandOpen((b) => !b)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-transform duration-100 active:scale-[0.97] ${
                    bandOpen
                      ? "border-[#111827] bg-[#111827] text-white"
                      : "border-[#E5E7EB] bg-[#FAFAFA] text-[#111827]"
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
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-transform duration-100 active:scale-[0.97] ${
                    exploded
                      ? "border-[#111827] bg-[#111827] text-white"
                      : "border-[#E5E7EB] bg-[#FAFAFA] text-[#111827]"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>
                    {exploded ? "Assemble Watch" : "Exploded Hardware View"}
                  </span>
                </button>
              </div>
            </div>

            {/* 3D Canvas */}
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

            {/* Exploded Component Detail Callout */}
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

            {/* 5 One-Click Scenario Triggers */}
            <div>
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-semibold text-[#6B7280] uppercase">
                  Scenario Triggers
                </p>
                <button
                  type="button"
                  onClick={() => setInsideSafeZone((z) => !z)}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#111827] underline-offset-2 hover:underline"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#10B981]" />
                  <span>
                    {insideSafeZone
                      ? "Zone: Inside School Safe Zone"
                      : "Zone: Outside Verified Zone"}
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
                      className={`rounded-xl border px-3 py-2.5 text-left transition-transform duration-100 active:scale-[0.97] ${
                        active
                          ? dangerScenario
                            ? "border-[#EF4444] bg-[#EF4444]/8 text-[#111827]"
                            : "border-[#111827] bg-[#111827] text-white"
                          : "border-[#E5E7EB] bg-[#FAFAFA] text-[#111827] hover:border-[#D1D5DB]"
                      }`}
                    >
                      <p className="text-[12px] font-semibold">{sc.label}</p>
                      <p
                        className={`mt-0.5 text-[10px] ${
                          active && !dangerScenario
                            ? "text-white/75"
                            : "text-[#6B7280]"
                        }`}
                      >
                        {sc.shortTag}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Fixed-Height Sensor Waveforms */}
            <TelemetryWaveforms
              bpm={currentSample.bpm}
              gsrUs={currentSample.gsrUs}
              imuAccelG={currentSample.imuAccelG}
              threatLevel={assessment.threatLevel}
              history={history}
            />

            {/* Privacy-First Edge AI Status */}
            <div className="flex items-start gap-3 rounded-2xl border border-[#10B981]/25 bg-[#10B981]/6 px-4 py-3">
              <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
              <div className="text-[12px]">
                <p className="font-semibold text-[#111827]">
                  Local Edge-AI Inference Active (0 continuous bytes uploaded)
                </p>
                <p className="mt-0.5 text-[#4B5563]">
                  {assessment.explanation}
                </p>
              </div>
            </div>
          </section>

          {/* RIGHT PANEL: PARENT LIVE COMMAND CENTER */}
          <section className="space-y-4 rounded-3xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">
                  Right Panel • Guardian View
                </p>
                <h2 className="text-[18px] font-semibold text-[#111827]">
                  Parent Live Command Center
                </h2>
              </div>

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

            {/* Circular Threat Score Gauge + Siren */}
            <ThreatGauge
              score={assessment.threatScore}
              level={assessment.threatLevel}
              falseAlarmSuppressed={assessment.falseAlarmSuppressed}
              sirenMuted={sirenMuted}
              onToggleMute={() => setSirenMuted((m) => !m)}
            />

            {/* Anti-Tamper Clasp Lock + Hardware Integrity Grid */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
                <div>
                  <p className="text-[11px] font-semibold text-[#6B7280] uppercase">
                    Solenoid Wrist Clasp
                  </p>
                  <p className="mt-1 text-[15px] font-semibold text-[#111827]">
                    {strapLocked ? "Locked by Parent" : "Unlocked"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleToggleStrapLock}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-medium text-white transition-transform duration-100 active:scale-[0.97] ${
                    strapLocked ? "bg-[#111827]" : "bg-[#10B981]"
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
              </div>

              <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] p-4">
                <p className="text-[11px] font-semibold text-[#6B7280] uppercase">
                  Triggered MEMS Mic
                </p>
                <div className="mt-1 flex items-center gap-2">
                  {assessment.recordAudioClip ? (
                    <>
                      <Mic className="h-4 w-4 text-[#EF4444]" />
                      <span className="text-[14px] font-semibold text-[#EF4444]">
                        10s Clip Recording
                      </span>
                    </>
                  ) : (
                    <>
                      <MicOff className="h-4 w-4 text-[#6B7280]" />
                      <span className="text-[14px] font-semibold text-[#111827]">
                        {assessment.audioBufferArmed
                          ? "Ring-Buffer Armed"
                          : "OFF (Privacy Default)"}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Strap Continuity, Skin Optical, HRV, Supercap Row */}
            <div className="grid grid-cols-3 gap-2.5 text-[12px]">
              <div className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5">
                <p className="text-[#6B7280]">Conductive Loop</p>
                <p
                  className={`mt-1 font-semibold ${
                    currentSample.tamperLoopIntact
                      ? "text-[#10B981]"
                      : "text-[#EF4444]"
                  }`}
                >
                  {currentSample.tamperLoopIntact ? "Intact" : "SEVERED"}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5">
                <span className="flex items-center gap-1 text-[#6B7280]">
                  <Eye className="h-3 w-3" /> Skin Optical
                </span>
                <p
                  className={`mt-1 font-semibold ${
                    currentSample.skinContactOptical
                      ? "text-[#10B981]"
                      : "text-[#EF4444]"
                  }`}
                >
                  {currentSample.skinContactOptical ? "On Wrist" : "REMOVED"}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E7EB] bg-white px-3 py-2.5">
                <span className="flex items-center gap-1 text-[#6B7280]">
                  <BatteryCharging className="h-3 w-3" /> Supercap
                </span>
                <p
                  className={`mt-1 font-semibold ${
                    assessment.supercapActive
                      ? "text-[#EF4444]"
                      : "text-[#111827]"
                  }`}
                >
                  {assessment.supercapActive ? "Burst Active" : "Standby"}
                </p>
              </div>
            </div>

            {/* Safe-Zone GPS Map */}
            <div>
              <div className="mb-2 flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[#6B7280] uppercase">
                  Live Safe-Zone GPS Map
                </span>
                <span className="tabular-nums text-[#4B5563]">
                  {activeCoords.lat.toFixed(4)}, {activeCoords.lng.toFixed(4)}
                </span>
              </div>
              <SafeZoneMap
                lat={activeCoords.lat}
                lng={activeCoords.lng}
                insideSafeZone={insideSafeZone}
                isCritical={isCritical}
              />
            </div>

            {/* AI Incident Summary Log */}
            <div>
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-semibold text-[#6B7280] uppercase">
                  AI Incident Triage Log
                </p>
                <span className="text-[11px] text-[#6B7280]">
                  Event-driven summaries only
                </span>
              </div>

              <div className="mt-2.5 max-h-[200px] space-y-2.5 overflow-y-auto pr-1">
                {incidents.length === 0 ? (
                  <div className="flex items-center gap-2.5 rounded-2xl border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-3.5 text-[13px] text-[#6B7280]">
                    <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                    <span>
                      No incidents escalated. Trigger{" "}
                      <strong className="text-[#111827]">
                        Bad Touch / Panic
                      </strong>
                      , <strong className="text-[#111827]">3× Wrist SOS</strong>
                      , or{" "}
                      <strong className="text-[#111827]">Strap Cut</strong> to
                      test AI triage.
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
                          {inc.event_type} • Score {inc.threat_score}/100
                        </span>
                        <span className="rounded-full border border-[#E5E7EB] bg-white px-2 py-0.5 text-[10px] font-medium text-[#6B7280]">
                          AI: {inc.triage_provider}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-[#111827]">
                        {inc.ai_summary}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>
      </main>

      <QRMotionBridgeModal
        open={phoneModalOpen}
        sessionId={sessionId}
        phoneConnected={phoneConnected}
        onClose={() => setPhoneModalOpen(false)}
      />
    </div>
  );
}
