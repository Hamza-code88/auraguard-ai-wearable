import { evaluateThreat } from "./threatEngine.ts";
import {
  generateScenarioSample,
  SAFE_ZONE_CENTER,
  SCENARIOS,
  UNVERIFIED_ZONE_COORDS,
} from "./scenarios.ts";
import type {
  BiometricSample,
  ScenarioId,
  ThreatAssessment,
} from "./types.ts";

export type AgentId =
  | "WatchSensorAgent"
  | "ThreatTriageAgent"
  | "ParentAlertAgent"
  | "RescueDispatchAgent";

export interface OtariGatewayConfig {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface AgentStepResult {
  agentId: AgentId;
  role: string;
  status: "executed" | "skipped";
  durationMs: number;
  summary: string;
  payload: Record<string, unknown>;
}

export interface NetworkRunResult {
  runId: string;
  scenarioId: ScenarioId;
  timestamp: string;
  steps: AgentStepResult[];
  finalThreatScore: number;
  criticalDispatched: boolean;
}

export function runWatchSensorAgent(
  scenarioId: ScenarioId,
  insideSafeZoneOverride?: boolean,
  tick: number = 2
): {
  sample: BiometricSample;
  coords: { lat: number; lng: number; zoneLabel: string };
} {
  const meta = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const insideSafeZone = insideSafeZoneOverride ?? meta.defaultInsideSafeZone;
  const sample = generateScenarioSample(scenarioId, tick, insideSafeZone);
  const coords = insideSafeZone
    ? {
        lat: meta.coords.lat,
        lng: meta.coords.lng,
        zoneLabel: meta.coords.zoneLabel,
      }
    : UNVERIFIED_ZONE_COORDS;

  return { sample, coords };
}

export function runThreatTriageAgent(sample: BiometricSample): ThreatAssessment {
  return evaluateThreat(sample);
}

function buildPlainParentBrief(
  sample: BiometricSample,
  assessment: ThreatAssessment,
  zoneLabel: string,
  strapLocked: boolean
): string {
  const lockText = !sample.tamperLoopIntact
    ? "Someone cut the strap wire, so backup power generated a simulated alert (no real message sent)."
    : strapLocked
      ? "The wrist clasp is still locked."
      : "Warning: the wrist clasp is unlocked.";

  if (assessment.eventType === "STRAP_TAMPER") {
    return `Someone broke the strap loop near ${zoneLabel} (score ${assessment.threatScore}/100). ${lockText}`;
  }
  if (assessment.eventType === "SILENT_WRIST_SOS") {
    return `The child twisted their wrist three times for a silent SOS near ${zoneLabel} (heart rate ${sample.bpm} BPM). ${lockText}`;
  }
  if (assessment.eventType === "PRE_ALERT") {
    return `Heart rate rose to ${sample.bpm} BPM with rising sweat (${sample.gsrUs} µS) near ${zoneLabel}. ${lockText}`;
  }
  return `Heart rate jumped to ${sample.bpm} BPM with sudden fear sweat (${sample.gsrUs} µS) and wrist struggle near ${zoneLabel}. ${lockText}`;
}

export async function runParentAlertAgent(params: {
  sample: BiometricSample;
  assessment: ThreatAssessment;
  zoneLabel: string;
  strapLocked: boolean;
  otariConfig?: OtariGatewayConfig;
}): Promise<{
  alertDispatched: boolean;
  simulated?: boolean;
  smsSent?: boolean;
  notificationDelivered?: boolean;
  summary: string;
  strapLocked: boolean;
  provider: string;
}> {
  const { sample, assessment, zoneLabel, strapLocked, otariConfig } = params;

  if (!assessment.eventType) {
    return {
      alertDispatched: false,
      summary: assessment.falseAlarmSuppressed
        ? "Steady running detected. Parent alert skipped to prevent false alarms."
        : "Vitals look calm. No parent alert needed.",
      strapLocked,
      provider: "built-in-edge",
    };
  }

  // Optional BYOK Mozilla Otari / OpenAI-compatible browser gateway
  if (
    otariConfig?.enabled &&
    otariConfig.baseUrl.trim() &&
    otariConfig.apiKey.trim()
  ) {
    try {
      const cleanUrl = otariConfig.baseUrl.replace(/\/+$/, "");
      const endpoint = cleanUrl.endsWith("/chat/completions")
        ? cleanUrl
        : `${cleanUrl}/chat/completions`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${otariConfig.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: otariConfig.model.trim() || "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content:
                "Write two clear, calm plain-English sentences for a parent explaining this child-safety watch alert. Mention location and strap lock status.",
            },
            {
              role: "user",
              content: JSON.stringify({
                eventType: assessment.eventType,
                threatScore: assessment.threatScore,
                bpm: sample.bpm,
                gsrUs: sample.gsrUs,
                zoneLabel,
                strapLocked,
                tamperLoopIntact: sample.tamperLoopIntact,
              }),
            },
          ],
          temperature: 0.2,
          max_tokens: 120,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) {
          return {
            alertDispatched: true,
            summary: text,
            strapLocked,
            provider: "mozilla-otari",
          };
        }
      }
    } catch {
      // Fall back honestly if Otari endpoint blocks CORS or fails
    }
  }

  return {
    alertDispatched: true,
    simulated: true,
    smsSent: false,
    notificationDelivered: false,
    summary: buildPlainParentBrief(sample, assessment, zoneLabel, strapLocked),
    strapLocked,
    provider: "built-in-edge",
  };
}

export function runRescueDispatchAgent(params: {
  assessment: ThreatAssessment;
  coords: { lat: number; lng: number; zoneLabel: string };
  summary: string;
  strapLocked: boolean;
  trustedContactLabel?: string;
}): {
  dispatched: boolean;
  dispatchPayload: Record<string, unknown> | null;
} {
  const { assessment, coords, summary, strapLocked, trustedContactLabel } =
    params;

  if (assessment.threatLevel !== "CRITICAL") {
    return {
      dispatched: false,
      dispatchPayload: null,
    };
  }

  return {
    dispatched: true,
    dispatchPayload: {
      simulated: true,
      previewOnly: true,
      emergencyServicesContacted: false,
      physicalHardwareControlled: false,
      recipient:
        trustedContactLabel ?? "Synthetic Demo Guardian & School Safety Desk",
      threatScore: assessment.threatScore,
      eventType: assessment.eventType,
      gps: { lat: coords.lat, lng: coords.lng },
      zoneLabel: coords.zoneLabel,
      strapLocked,
      audioClipArmedSeconds: assessment.recordAudioClip ? 10 : 0,
      brief: summary,
      dispatchedAt: new Date().toISOString(),
    },
  };
}

/**
 * Executes the full 4-agent Open Agentic Web pipeline directly inside the browser.
 */
export async function executeAgentNetworkInBrowser(params: {
  scenarioId: ScenarioId;
  insideSafeZone?: boolean;
  strapLocked?: boolean;
  trustedContactLabel?: string;
  otariConfig?: OtariGatewayConfig;
}): Promise<NetworkRunResult> {
  const steps: AgentStepResult[] = [];
  const strapLocked = params.strapLocked ?? true;

  // Step 1: WatchSensorAgent
  const t1 = performance.now();
  const sensorOut = runWatchSensorAgent(
    params.scenarioId,
    params.insideSafeZone
  );
  steps.push({
    agentId: "WatchSensorAgent",
    role: "Sensor publisher",
    status: "executed",
    durationMs: Math.max(1, Math.round(performance.now() - t1)),
    summary: `Published ${sensorOut.sample.bpm} BPM, ${sensorOut.sample.hrvMs} ms HRV (RMSSD), and ${sensorOut.sample.gsrUs} µS sweat near ${sensorOut.coords.zoneLabel}.`,
    payload: sensorOut as unknown as Record<string, unknown>,
  });

  // Step 2: ThreatTriageAgent
  const t2 = performance.now();
  const assessment = runThreatTriageAgent(sensorOut.sample);
  steps.push({
    agentId: "ThreatTriageAgent",
    role: "Edge neural classifier",
    status: "executed",
    durationMs: Math.max(1, Math.round(performance.now() - t2)),
    summary: assessment.falseAlarmSuppressed
      ? `Scored ${assessment.threatScore}/100 (Play). False alarm suppressed.`
      : `Scored ${assessment.threatScore}/100 (${assessment.threatLevel}) with ${assessment.modelInference.confidencePct}% model confidence.`,
    payload: {
      threatScore: assessment.threatScore,
      threatLevel: assessment.threatLevel,
      falseAlarmSuppressed: assessment.falseAlarmSuppressed,
      model: assessment.modelInference.modelName,
      probabilities: assessment.modelInference.probabilities,
    },
  });

  // Step 3: ParentAlertAgent
  const t3 = performance.now();
  const parentOut = await runParentAlertAgent({
    sample: sensorOut.sample,
    assessment,
    zoneLabel: sensorOut.coords.zoneLabel,
    strapLocked,
    otariConfig: params.otariConfig,
  });
  steps.push({
    agentId: "ParentAlertAgent",
    role: "Guardian notifier",
    status: parentOut.alertDispatched ? "executed" : "skipped",
    durationMs: Math.max(1, Math.round(performance.now() - t3)),
    summary: parentOut.summary,
    payload: parentOut as unknown as Record<string, unknown>,
  });

  // Step 4: RescueDispatchAgent
  const t4 = performance.now();
  const rescueOut = runRescueDispatchAgent({
    assessment,
    coords: sensorOut.coords,
    summary: parentOut.summary,
    strapLocked,
    trustedContactLabel: params.trustedContactLabel,
  });
  steps.push({
    agentId: "RescueDispatchAgent",
    role: "Emergency coordinator",
    status: rescueOut.dispatched ? "executed" : "skipped",
    durationMs: Math.max(1, Math.round(performance.now() - t4)),
    summary: rescueOut.dispatched
      ? `Simulated location packaged (${sensorOut.coords.lat.toFixed(4)}, ${sensorOut.coords.lng.toFixed(4)}) for preview only (no real dispatch).`
      : "Standing by. Only runs when threat level reaches Critical (80+).",
    payload: (rescueOut.dispatchPayload ?? {
      dispatched: false,
      reason: "Threat score below Critical threshold",
    }) as Record<string, unknown>,
  });

  return {
    runId: `RUN-${Date.now().toString(36).toUpperCase()}`,
    scenarioId: params.scenarioId,
    timestamp: new Date().toISOString(),
    steps,
    finalThreatScore: assessment.threatScore,
    criticalDispatched: rescueOut.dispatched,
  };
}
