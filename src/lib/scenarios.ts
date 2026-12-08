import type { BiometricSample, ScenarioId } from "./types";

export interface ScenarioDefinition {
  id: ScenarioId;
  label: string;
  shortTag: string;
  description: string;
  defaultInsideSafeZone: boolean;
  coords: { lat: number; lng: number; zoneLabel: string };
}

export const SAFE_ZONE_CENTER = {
  lat: 24.8607,
  lng: 67.0011,
  radiusMeters: 180,
  name: "School Safe Zone",
};

export const UNVERIFIED_ZONE_COORDS = {
  lat: 24.8634,
  lng: 67.0046,
  zoneLabel: "Unverified Side Street (380m from School)",
};

export const SCENARIOS: ScenarioDefinition[] = [
  {
    id: "normal_walk",
    label: "Normal Walk",
    shortTag: "Baseline",
    description: "Calm walk inside School Safe Zone. Steady HRV and low GSR.",
    defaultInsideSafeZone: true,
    coords: {
      lat: 24.8608,
      lng: 67.0012,
      zoneLabel: "Inside School Safe Zone",
    },
  },
  {
    id: "park_running",
    label: "Park Running",
    shortTag: "False-Alarm Test",
    description:
      "High HR (138 BPM) + gradual thermal sweat + rhythmic cadence. AI suppresses false alarm.",
    defaultInsideSafeZone: true,
    coords: {
      lat: 24.8611,
      lng: 67.0016,
      zoneLabel: "School Playground Safe Zone",
    },
  },
  {
    id: "bad_touch_panic",
    label: "Bad Touch / Panic",
    shortTag: "Critical AI",
    description:
      "Sudden HRV plunge + steep GSR micro-sweat spike + wrist grab followed by tonic freeze.",
    defaultInsideSafeZone: false,
    coords: UNVERIFIED_ZONE_COORDS,
  },
  {
    id: "silent_wrist_sos",
    label: "Silent 3× Wrist SOS",
    shortTag: "Conscious SOS",
    description:
      "Child executes rapid 3x wrist-twist gesture to trigger a silent critical alert.",
    defaultInsideSafeZone: false,
    coords: UNVERIFIED_ZONE_COORDS,
  },
  {
    id: "strap_cut_tamper",
    label: "Strap Cut Tamper",
    shortTag: "Anti-Tamper",
    description:
      "Conductive strap wire severed; backup supercapacitor fires emergency burst packet.",
    defaultInsideSafeZone: false,
    coords: UNVERIFIED_ZONE_COORDS,
  },
];

export function generateScenarioSample(
  scenarioId: ScenarioId,
  tick: number,
  insideSafeZoneOverride?: boolean,
  phoneMotionOverride?: {
    accelG: number;
    gyroDegPerSec: number;
    twistDetected: boolean;
    shakeDetected: boolean;
  } | null
): BiometricSample {
  const jitter = Math.sin(tick * 0.7) * 0.5 + Math.cos(tick * 1.3) * 0.5;
  const scenarioMeta =
    SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const insideSafeZone =
    insideSafeZoneOverride ?? scenarioMeta.defaultInsideSafeZone;

  let sample: BiometricSample;

  switch (scenarioId) {
    case "park_running":
      sample = {
        timestamp: Date.now(),
        bpm: Math.round(136 + Math.sin(tick * 0.4) * 5),
        hrvMs: Math.round(48 + Math.cos(tick * 0.3) * 3),
        gsrUs: Number((5.2 + Math.sin(tick * 0.15) * 0.4).toFixed(2)),
        gsrSlopePerSec: 0.25,
        imuAccelG: Number((1.85 + Math.abs(Math.sin(tick * 1.6)) * 1.1).toFixed(2)),
        imuGyroDegPerSec: Math.round(145 + Math.sin(tick * 1.6) * 65),
        imuPeriodicityScore: 0.91,
        imuJerkScore: 0.14,
        imuFreezeScore: 0.05,
        wristTwistCount: 0,
        insideSafeZone,
        tamperLoopIntact: true,
        skinContactOptical: true,
      };
      break;

    case "bad_touch_panic": {
      const inFreezePhase = tick % 16 >= 5;
      sample = {
        timestamp: Date.now(),
        bpm: Math.round(154 + jitter * 4),
        hrvMs: Math.round(16 + Math.abs(jitter) * 2),
        gsrUs: Number((14.9 + Math.abs(Math.sin(tick * 0.5)) * 1.6).toFixed(2)),
        gsrSlopePerSec: 2.85,
        imuAccelG: inFreezePhase
          ? Number((0.99 + jitter * 0.02).toFixed(2))
          : Number((3.4 + Math.abs(Math.sin(tick * 3.1)) * 1.4).toFixed(2)),
        imuGyroDegPerSec: inFreezePhase ? 8 : 340,
        imuPeriodicityScore: 0.08,
        imuJerkScore: inFreezePhase ? 0.42 : 0.92,
        imuFreezeScore: inFreezePhase ? 0.9 : 0.25,
        wristTwistCount: 0,
        insideSafeZone,
        tamperLoopIntact: true,
        skinContactOptical: true,
      };
      break;
    }

    case "silent_wrist_sos":
      sample = {
        timestamp: Date.now(),
        bpm: Math.round(126 + jitter * 3),
        hrvMs: Math.round(28 + Math.abs(jitter) * 3),
        gsrUs: Number((9.4 + jitter * 0.5).toFixed(2)),
        gsrSlopePerSec: 1.4,
        imuAccelG: Number((2.1 + Math.abs(Math.sin(tick * 2.8)) * 0.9).toFixed(2)),
        imuGyroDegPerSec: Math.round(420 + Math.sin(tick * 2.5) * 90),
        imuPeriodicityScore: 0.15,
        imuJerkScore: 0.55,
        imuFreezeScore: 0.1,
        wristTwistCount: 3,
        insideSafeZone,
        tamperLoopIntact: true,
        skinContactOptical: true,
      };
      break;

    case "strap_cut_tamper":
      sample = {
        timestamp: Date.now(),
        bpm: Math.round(148 + jitter * 5),
        hrvMs: 18,
        gsrUs: 13.6,
        gsrSlopePerSec: 2.4,
        imuAccelG: 4.1,
        imuGyroDegPerSec: 490,
        imuPeriodicityScore: 0.05,
        imuJerkScore: 0.95,
        imuFreezeScore: 0.1,
        wristTwistCount: 0,
        insideSafeZone,
        tamperLoopIntact: false,
        skinContactOptical: false,
      };
      break;

    case "normal_walk":
    default:
      sample = {
        timestamp: Date.now(),
        bpm: Math.round(84 + Math.sin(tick * 0.3) * 3),
        hrvMs: Math.round(64 + Math.cos(tick * 0.25) * 3),
        gsrUs: Number((2.1 + Math.sin(tick * 0.2) * 0.15).toFixed(2)),
        gsrSlopePerSec: 0.04,
        imuAccelG: Number((1.05 + Math.abs(Math.sin(tick * 0.8)) * 0.18).toFixed(2)),
        imuGyroDegPerSec: Math.round(24 + Math.sin(tick * 0.8) * 12),
        imuPeriodicityScore: 0.72,
        imuJerkScore: 0.05,
        imuFreezeScore: 0.02,
        wristTwistCount: 0,
        insideSafeZone,
        tamperLoopIntact: true,
        skinContactOptical: true,
      };
      break;
  }

  // Optional live Smartphone QR DeviceMotion override
  if (phoneMotionOverride) {
    sample.imuAccelG = Number(phoneMotionOverride.accelG.toFixed(2));
    sample.imuGyroDegPerSec = Math.round(phoneMotionOverride.gyroDegPerSec);
    if (phoneMotionOverride.twistDetected) {
      sample.wristTwistCount = 3;
      sample.bpm = Math.max(sample.bpm, 128);
      sample.hrvMs = Math.min(sample.hrvMs, 26);
    } else if (phoneMotionOverride.shakeDetected) {
      sample.imuJerkScore = 0.88;
      sample.imuPeriodicityScore = 0.12;
      sample.bpm = Math.max(sample.bpm, 146);
      sample.hrvMs = Math.min(sample.hrvMs, 20);
      sample.gsrUs = Math.max(sample.gsrUs, 13.4);
      sample.gsrSlopePerSec = Math.max(sample.gsrSlopePerSec, 2.3);
    }
  }

  return sample;
}
