import {
  runParentAlertAgent,
  runRescueDispatchAgent,
  runThreatTriageAgent,
  runWatchSensorAgent,
} from "./agentRuntime.ts";
import { SCENARIOS } from "./scenarios.ts";
import type { ScenarioId } from "./types.ts";

export const BOUNDED_SCENARIO_IDS: readonly ScenarioId[] = [
  "normal_walk",
  "park_running",
  "bad_touch_panic",
  "silent_wrist_sos",
  "strap_cut_tamper",
] as const;

export interface AuraGuardWatchStateSnapshot {
  ok: true;
  simulated: true;
  scenario: ScenarioId;
  scenarioLabel: string;
  insideSafeZone: boolean;
  strapLocked: boolean;
  alertLogCount: number;
  score: number;
  severity: string;
  falseAlarmSuppressed: boolean;
  bpm: number;
  hrvMs: number;
  gsrUs: number;
  zoneLabel: string;
  availableScenarios: readonly ScenarioId[];
  physicalHardwareControlled: false;
}

export interface AuraGuardPageBridge {
  getWatchState: () => AuraGuardWatchStateSnapshot;
  selectDemoScenario: (args: {
    scenario: string;
    inside_safe_zone?: boolean;
  }) => Record<string, unknown>;
  setDemoStrapLock: (args: { locked: boolean }) => Record<string, unknown>;
}

declare global {
  interface Window {
    __auraguardBridge?: AuraGuardPageBridge;
    __auraguardDeterministic?: {
      analyzeDemoScenario: typeof analyzeDemoScenarioDeterministic;
      buildParentAlertPreview: typeof buildParentAlertPreviewDeterministic;
      buildRescuePackagePreview: typeof buildRescuePackagePreviewDeterministic;
    };
  }
}

function isValidScenarioId(value: unknown): value is ScenarioId {
  return (
    typeof value === "string" &&
    (BOUNDED_SCENARIO_IDS as readonly string[]).includes(value)
  );
}

export function analyzeDemoScenarioDeterministic(args: {
  scenario?: unknown;
  inside_safe_zone?: unknown;
}): Record<string, unknown> {
  if (!isValidScenarioId(args?.scenario)) {
    return {
      ok: false,
      field: "scenario",
      reason: `Invalid scenario. Choose one of: ${BOUNDED_SCENARIO_IDS.join(", ")}.`,
    };
  }
  if (
    args.inside_safe_zone !== undefined &&
    typeof args.inside_safe_zone !== "boolean"
  ) {
    return {
      ok: false,
      field: "inside_safe_zone",
      reason: "inside_safe_zone must be a boolean when provided.",
    };
  }

  const sensor = runWatchSensorAgent(args.scenario, args.inside_safe_zone);
  const assessment = runThreatTriageAgent(sensor.sample);

  return {
    ok: true,
    simulated: true,
    scenario: args.scenario,
    severity: assessment.threatLevel,
    score: assessment.threatScore,
    reason: assessment.explanation,
    falseAlarmSuppressed: assessment.falseAlarmSuppressed,
    bpm: sensor.sample.bpm,
    hrvMs: sensor.sample.hrvMs,
    gsrUs: sensor.sample.gsrUs,
    zoneLabel: sensor.coords.zoneLabel,
    supercapActive: assessment.supercapActive,
    reasonCodes: assessment.reasonCodes,
  };
}

export async function buildParentAlertPreviewDeterministic(args: {
  scenario?: unknown;
  inside_safe_zone?: unknown;
  strap_locked?: unknown;
}): Promise<Record<string, unknown>> {
  if (!isValidScenarioId(args?.scenario)) {
    return {
      ok: false,
      field: "scenario",
      reason: `Invalid scenario. Choose one of: ${BOUNDED_SCENARIO_IDS.join(", ")}.`,
    };
  }

  const meta = SCENARIOS.find((s) => s.id === args.scenario) ?? SCENARIOS[0];
  const strapLocked =
    typeof args.strap_locked === "boolean"
      ? args.strap_locked
      : meta.defaultStrapLocked;
  const insideSafeZone =
    typeof args.inside_safe_zone === "boolean"
      ? args.inside_safe_zone
      : undefined;

  const sensor = runWatchSensorAgent(args.scenario, insideSafeZone);
  const assessment = runThreatTriageAgent(sensor.sample);
  const parentOut = await runParentAlertAgent({
    sample: sensor.sample,
    assessment,
    zoneLabel: sensor.coords.zoneLabel,
    strapLocked,
  });

  return {
    ok: true,
    simulated: true,
    previewOnly: true,
    smsSent: false,
    notificationDelivered: false,
    physicalHardwareControlled: false,
    scenario: args.scenario,
    severity: assessment.threatLevel,
    score: assessment.threatScore,
    strapLocked,
    zoneLabel: sensor.coords.zoneLabel,
    summary: parentOut.summary,
  };
}

export function buildRescuePackagePreviewDeterministic(args: {
  scenario?: unknown;
  inside_safe_zone?: unknown;
  strap_locked?: unknown;
}): Record<string, unknown> {
  if (!isValidScenarioId(args?.scenario)) {
    return {
      ok: false,
      field: "scenario",
      reason: `Invalid scenario. Choose one of: ${BOUNDED_SCENARIO_IDS.join(", ")}.`,
    };
  }

  const meta = SCENARIOS.find((s) => s.id === args.scenario) ?? SCENARIOS[0];
  const strapLocked =
    typeof args.strap_locked === "boolean"
      ? args.strap_locked
      : meta.defaultStrapLocked;
  const insideSafeZone =
    typeof args.inside_safe_zone === "boolean"
      ? args.inside_safe_zone
      : undefined;

  const sensor = runWatchSensorAgent(args.scenario, insideSafeZone);
  const assessment = runThreatTriageAgent(sensor.sample);
  const rescueOut = runRescueDispatchAgent({
    assessment,
    coords: sensor.coords,
    summary: assessment.explanation,
    strapLocked,
    trustedContactLabel: "Synthetic Demo Guardian & School Safety Desk",
  });

  if (!rescueOut.dispatched) {
    return {
      ok: true,
      simulated: true,
      previewOnly: true,
      emergencyServicesContacted: false,
      packageReady: false,
      scenario: args.scenario,
      severity: assessment.threatLevel,
      score: assessment.threatScore,
      reason:
        "Threat score is below Critical (80+). Rescue preview package stays on standby.",
    };
  }

  return {
    ok: true,
    simulated: true,
    previewOnly: true,
    emergencyServicesContacted: false,
    packageReady: true,
    scenario: args.scenario,
    severity: assessment.threatLevel,
    score: assessment.threatScore,
    package: rescueOut.dispatchPayload,
  };
}

export function registerAuraGuardPageBridge(
  bridge: AuraGuardPageBridge
): () => void {
  if (typeof window !== "undefined") {
    window.__auraguardBridge = bridge;
    window.__auraguardDeterministic = {
      analyzeDemoScenario: analyzeDemoScenarioDeterministic,
      buildParentAlertPreview: buildParentAlertPreviewDeterministic,
      buildRescuePackagePreview: buildRescuePackagePreviewDeterministic,
    };
  }
  return () => {
    if (typeof window !== "undefined" && window.__auraguardBridge === bridge) {
      delete window.__auraguardBridge;
    }
  };
}
