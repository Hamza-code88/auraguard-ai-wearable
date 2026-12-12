import { evaluateThreat } from "./threatEngine.ts";
import type { BiometricSample, ScenarioId, ThreatAssessment } from "./types.ts";

export interface ScenarioDefinition {
  id: ScenarioId;
  label: string;
  shortTag: string;
  badgeText: string;
  verdict: string;
  description: string;
  defaultInsideSafeZone: boolean;
  defaultStrapLocked: boolean;
  defaultTamperIntact: boolean;
  defaultSkinContact: boolean;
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
    badgeText: "Safe",
    verdict: "Calm, everyday activity",
    description:
      "Heart beat timing and skin sweat stay steady inside the School Safe Zone. Nothing leaves the watch.",
    defaultInsideSafeZone: true,
    defaultStrapLocked: true,
    defaultTamperIntact: true,
    defaultSkinContact: true,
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
    badgeText: "Safe (Play ignored)",
    verdict: "Active play, so no alert fires",
    description:
      "Heart rate is high and sweat rises slowly, matching a steady running pace. The watch ignores this to prevent false alarms.",
    defaultInsideSafeZone: true,
    defaultStrapLocked: true,
    defaultTamperIntact: true,
    defaultSkinContact: true,
    coords: {
      lat: 24.8611,
      lng: 67.0016,
      zoneLabel: "Park Safe Zone",
    },
  },
  {
    id: "bad_touch_panic",
    label: "Bad Touch / Panic",
    shortTag: "Critical AI",
    badgeText: "Danger alert",
    verdict: "Sudden panic signs spotted",
    description:
      "Beat spacing drops fast and cold sweat spikes during a wrist pull outside the Safe Zone. The clasp stays locked and an alert goes to the parent.",
    defaultInsideSafeZone: false,
    defaultStrapLocked: true,
    defaultTamperIntact: true,
    defaultSkinContact: true,
    coords: UNVERIFIED_ZONE_COORDS,
  },
  {
    id: "silent_wrist_sos",
    label: "Silent 3x Wrist SOS",
    shortTag: "Conscious SOS",
    badgeText: "Danger alert",
    verdict: "Silent 3x wrist-twist SOS",
    description:
      "Child executes a rapid 3x wrist-twist gesture to trigger a silent critical alert while the clasp stays locked.",
    defaultInsideSafeZone: false,
    defaultStrapLocked: true,
    defaultTamperIntact: true,
    defaultSkinContact: true,
    coords: UNVERIFIED_ZONE_COORDS,
  },
  {
    id: "strap_cut_tamper",
    label: "Strap Cut Tamper",
    shortTag: "Anti-Tamper",
    badgeText: "Tamper alert",
    verdict: "Strap wire cut, emergency burst sent",
    description:
      "Conductive strap wire severed; backup supercapacitor fires emergency burst packet.",
    defaultInsideSafeZone: false,
    defaultStrapLocked: false,
    defaultTamperIntact: false,
    defaultSkinContact: false,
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
        bpm: Math.round(136 + Math.sin(tick * 0.4) * 4),
        hrvMs: Math.round(48 + Math.cos(tick * 0.3) * 3),
        gsrUs: Number((5.2 + Math.sin(tick * 0.15) * 0.3).toFixed(2)),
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
        gsrUs: Number((14.9 + Math.abs(Math.sin(tick * 0.5)) * 1.4).toFixed(2)),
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
        bpm: Math.round(84 + Math.sin(tick * 0.3) * 2),
        hrvMs: Math.round(64 + Math.cos(tick * 0.25) * 2),
        gsrUs: Number((2.1 + Math.sin(tick * 0.2) * 0.1).toFixed(2)),
        gsrSlopePerSec: 0.04,
        imuAccelG: Number((1.05 + Math.abs(Math.sin(tick * 0.8)) * 0.15).toFixed(2)),
        imuGyroDegPerSec: Math.round(24 + Math.sin(tick * 0.8) * 10),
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

/**
 * Single source of truth used by BOTH the Hero preview card and the Simulator
 * so threat scores, vitals, and clasp lock status can never drift apart.
 */
export function getCanonicalScenarioSnapshot(scenarioId: ScenarioId): {
  scenario: ScenarioDefinition;
  sample: BiometricSample;
  assessment: ThreatAssessment;
} {
  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const sample = generateScenarioSample(
    scenario.id,
    0,
    scenario.defaultInsideSafeZone
  );
  const assessment = evaluateThreat(sample);
  return { scenario, sample, assessment };
}
