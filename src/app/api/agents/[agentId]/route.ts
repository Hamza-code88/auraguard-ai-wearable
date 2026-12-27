import { NextResponse } from "next/server";
import {
  runParentAlertAgent,
  runRescueDispatchAgent,
  runThreatTriageAgent,
  runWatchSensorAgent,
} from "@/lib/agentRuntime";
import type { BiometricSample, ScenarioId, ThreatAssessment } from "@/lib/types";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await context.params;
  return NextResponse.json(
    {
      agentId,
      status: "ready",
      simulated: true,
      previewOnly: true,
      manifest: "/agent-manifest.json",
      usage: "Send a POST JSON body for simulated demo agent execution.",
    },
    { headers: CORS_HEADERS }
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await context.params;

  try {
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    switch (agentId) {
      case "WatchSensorAgent": {
        const scenarioId =
          (body.scenarioId as ScenarioId | undefined) ?? "normal_walk";
        const insideSafeZone =
          typeof body.insideSafeZone === "boolean"
            ? body.insideSafeZone
            : undefined;
        const result = runWatchSensorAgent(scenarioId, insideSafeZone);
        return NextResponse.json(
          { agentId, result },
          { headers: CORS_HEADERS }
        );
      }

      case "ThreatTriageAgent": {
        const sample =
          (body.sample as BiometricSample | undefined) ??
          runWatchSensorAgent("bad_touch_panic").sample;
        const result = runThreatTriageAgent(sample);
        return NextResponse.json(
          { agentId, result },
          { headers: CORS_HEADERS }
        );
      }

      case "ParentAlertAgent": {
        const sample =
          (body.sample as BiometricSample | undefined) ??
          runWatchSensorAgent("bad_touch_panic").sample;
        const assessment =
          (body.assessment as ThreatAssessment | undefined) ??
          runThreatTriageAgent(sample);
        const zoneLabel =
          typeof body.zoneLabel === "string"
            ? body.zoneLabel
            : "Unverified Side Street";
        const strapLocked =
          typeof body.strapLocked === "boolean" ? body.strapLocked : true;
        const result = await runParentAlertAgent({
          sample,
          assessment,
          zoneLabel,
          strapLocked,
        });
        return NextResponse.json(
          { agentId, result },
          { headers: CORS_HEADERS }
        );
      }

      case "RescueDispatchAgent": {
        const fallbackSensor = runWatchSensorAgent("bad_touch_panic");
        const assessment =
          (body.assessment as ThreatAssessment | undefined) ??
          runThreatTriageAgent(fallbackSensor.sample);
        const coords =
          (body.coords as { lat: number; lng: number; zoneLabel: string }) ??
          fallbackSensor.coords;
        const summary =
          typeof body.summary === "string"
            ? body.summary
            : "Critical behavioral alert detected. Wrist clasp remains locked.";
        const strapLocked =
          typeof body.strapLocked === "boolean" ? body.strapLocked : true;
        const trustedContactLabel =
          typeof body.trustedContactLabel === "string"
            ? body.trustedContactLabel
            : undefined;
        const result = runRescueDispatchAgent({
          assessment,
          coords,
          summary,
          strapLocked,
          trustedContactLabel,
        });
        return NextResponse.json(
          { agentId, result },
          { headers: CORS_HEADERS }
        );
      }

      default:
        return NextResponse.json(
          { error: `Unknown agent: ${agentId}` },
          { status: 404, headers: CORS_HEADERS }
        );
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid agent invocation payload" },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}
