import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { executeAgentNetworkInBrowser } from "../agentRuntime.ts";

describe("AuraGuard Open Agentic Web Browser Runtime", () => {
  it("runs WatchSensor + ThreatTriage and skips rescue during park_running", async () => {
    const res = await executeAgentNetworkInBrowser({
      scenarioId: "park_running",
    });
    assert.equal(res.steps.length, 4);
    assert.equal(res.criticalDispatched, false);
    assert.ok(res.finalThreatScore >= 31 && res.finalThreatScore <= 55);
    assert.equal(res.steps[2].status, "skipped");
    assert.equal(res.steps[3].status, "skipped");
  });

  it("executes all 4 agents and dispatches rescue on bad_touch_panic", async () => {
    const res = await executeAgentNetworkInBrowser({
      scenarioId: "bad_touch_panic",
      strapLocked: true,
    });
    assert.equal(res.steps.length, 4);
    assert.equal(res.criticalDispatched, true);
    assert.ok(res.finalThreatScore >= 80);
    for (const step of res.steps) {
      assert.equal(step.status, "executed");
    }
  });
});
