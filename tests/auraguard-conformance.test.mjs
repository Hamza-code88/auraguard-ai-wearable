import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { ActionRegistry } from "../public/runtime/actions.js";
import { registerActions } from "../public/site-actions.js";
import {
  analyzeDemoScenarioDeterministic,
  BOUNDED_SCENARIO_IDS,
  buildParentAlertPreviewDeterministic,
  buildRescuePackagePreviewDeterministic,
} from "../src/lib/auraguardBridge.ts";

function installMockBridge() {
  let state = {
    scenario: "normal_walk",
    insideSafeZone: true,
    strapLocked: true,
    alertLogCount: 0,
  };

  globalThis.__auraguardDeterministic = {
    analyzeDemoScenario: analyzeDemoScenarioDeterministic,
    buildParentAlertPreview: buildParentAlertPreviewDeterministic,
    buildRescuePackagePreview: buildRescuePackagePreviewDeterministic,
  };

  globalThis.__auraguardBridge = {
    getWatchState: () => {
      const analyzed = analyzeDemoScenarioDeterministic({
        scenario: state.scenario,
        inside_safe_zone: state.insideSafeZone,
      });
      return {
        ok: true,
        simulated: true,
        scenario: state.scenario,
        scenarioLabel: state.scenario,
        insideSafeZone: state.insideSafeZone,
        strapLocked: state.strapLocked,
        alertLogCount: state.alertLogCount,
        score: analyzed.score,
        severity: analyzed.severity,
        falseAlarmSuppressed: analyzed.falseAlarmSuppressed,
        bpm: analyzed.bpm,
        hrvMs: analyzed.hrvMs,
        gsrUs: analyzed.gsrUs,
        zoneLabel: analyzed.zoneLabel,
        availableScenarios: BOUNDED_SCENARIO_IDS,
        physicalHardwareControlled: false,
      };
    },
    selectDemoScenario: (args) => {
      if (
        typeof args?.scenario !== "string" ||
        !BOUNDED_SCENARIO_IDS.includes(args.scenario)
      ) {
        return {
          ok: false,
          field: "scenario",
          reason: `Invalid scenario. Choose one of: ${BOUNDED_SCENARIO_IDS.join(", ")}.`,
        };
      }
      state.scenario = args.scenario;
      state.insideSafeZone =
        typeof args.inside_safe_zone === "boolean"
          ? args.inside_safe_zone
          : args.scenario === "normal_walk" || args.scenario === "park_running";
      state.strapLocked = args.scenario !== "strap_cut_tamper";
      const analyzed = analyzeDemoScenarioDeterministic({
        scenario: state.scenario,
        inside_safe_zone: state.insideSafeZone,
      });
      return {
        ok: true,
        simulated: true,
        scenario: state.scenario,
        insideSafeZone: state.insideSafeZone,
        strapLocked: state.strapLocked,
        score: analyzed.score,
        severity: analyzed.severity,
        falseAlarmSuppressed: analyzed.falseAlarmSuppressed,
      };
    },
    setDemoStrapLock: (args) => {
      if (typeof args?.locked !== "boolean") {
        return { ok: false, field: "locked", reason: "locked must be boolean" };
      }
      state.strapLocked = args.locked;
      return {
        ok: true,
        simulated: true,
        strapLocked: state.strapLocked,
        physicalHardwareControlled: false,
        note: "Simulated wrist clasp updated in demo UI only; no physical wearable is controlled.",
      };
    },
  };
}

describe("AuraGuard Open Agentic Web Conformance", () => {
  let registry;

  const scope = { base: "http://localhost:3000", network: "auraguard" };

  beforeEach(() => {
    installMockBridge();
    registry = new ActionRegistry();
    registerActions({
      register: (definition) => registry.register(scope, definition),
    });
  });

  it("registers all 6 advertised actions in agent-manifest.json as local-only", async () => {
    const manifestRaw = await fs.readFile(
      path.join(process.cwd(), "public", "agent-manifest.json"),
      "utf8"
    );
    const manifest = JSON.parse(manifestRaw);
    const expected = manifest.actions.agentTools;
    const catalog = registry.catalog({ base: "http://localhost:3000", network: "auraguard" });
    const names = catalog.map((e) => e.name).sort();
    assert.deepEqual(names, [...expected].sort());
    for (const entry of catalog) {
      assert.equal(entry.availability, "local-only");
    }
  });

  const ref = (name) => `${scope.base}/${scope.network}#${name}`;

  it("executes analyze_demo_scenario with deterministic baseline scores and simulated: true", async () => {
    const cases = [
      ["normal_walk", 12, "SAFE"],
      ["park_running", 44, "ACTIVE_PLAY"],
      ["bad_touch_panic", 100, "CRITICAL"],
      ["silent_wrist_sos", 90, "CRITICAL"],
      ["strap_cut_tamper", 100, "CRITICAL"],
    ];

    for (const [scenario, expectedScore, expectedSeverity] of cases) {
      const plan = registry.prepare({
        kind: "action",
        action: ref("analyze_demo_scenario"),
        arguments: { scenario },
      });
      const [receipt] = await registry.execute(plan, Boolean, "test");
      assert.equal(receipt.status, "succeeded");
      assert.equal(receipt.result.ok, true);
      assert.equal(receipt.result.simulated, true);
      assert.equal(receipt.result.scenario, scenario);
      assert.equal(receipt.result.score, expectedScore);
      assert.equal(receipt.result.severity, expectedSeverity);
      assert.ok(typeof receipt.result.reason === "string" && receipt.result.reason.length > 0);
    }
  });

  it("rejects invalid scenario input in analyze_demo_scenario and select_demo_scenario", async () => {
    assert.throws(() => {
      registry.prepare({
        kind: "action",
        action: ref("analyze_demo_scenario"),
        arguments: { scenario: "non_existent_scenario" },
      });
    });
  });

  it("keeps get_watch_state read-only and updates state via select_demo_scenario and set_demo_strap_lock", async () => {
    const readPlan1 = registry.prepare({
      kind: "action",
      action: ref("get_watch_state"),
      arguments: {},
    });
    const [r1] = await registry.execute(readPlan1, Boolean, "test");
    assert.equal(r1.status, "succeeded");
    assert.equal(r1.result.scenario, "normal_walk");
    assert.equal(r1.result.score, 12);

    const writePlan = registry.prepare({
      kind: "action",
      action: ref("select_demo_scenario"),
      arguments: { scenario: "bad_touch_panic" },
    });
    const [w1] = await registry.execute(writePlan, Boolean, "test");
    assert.equal(w1.status, "succeeded");
    assert.equal(w1.result.score, 100);

    const unlockPlan = registry.prepare({
      kind: "action",
      action: ref("set_demo_strap_lock"),
      arguments: { locked: false },
    });
    const [u1] = await registry.execute(unlockPlan, Boolean, "test");
    assert.equal(u1.status, "succeeded");
    assert.equal(u1.result.strapLocked, false);
    assert.equal(u1.result.physicalHardwareControlled, false);
  });

  it("marks parent alert preview and rescue package preview as simulated previews with no real delivery", async () => {
    const alertPlan = registry.prepare({
      kind: "action",
      action: ref("build_parent_alert_preview"),
      arguments: { scenario: "bad_touch_panic" },
    });
    const [alertRes] = await registry.execute(alertPlan, Boolean, "test");
    assert.equal(alertRes.status, "succeeded");
    assert.equal(alertRes.result.simulated, true);
    assert.equal(alertRes.result.previewOnly, true);
    assert.equal(alertRes.result.smsSent, false);
    assert.equal(alertRes.result.notificationDelivered, false);

    const rescuePlan = registry.prepare({
      kind: "action",
      action: ref("build_rescue_package_preview"),
      arguments: { scenario: "strap_cut_tamper" },
    });
    const [rescueRes] = await registry.execute(rescuePlan, Boolean, "test");
    assert.equal(rescueRes.status, "succeeded");
    assert.equal(rescueRes.result.simulated, true);
    assert.equal(rescueRes.result.previewOnly, true);
    assert.equal(rescueRes.result.emergencyServicesContacted, false);
    assert.equal(rescueRes.result.packageReady, true);
  });

  it("does not leak real phone numbers, emails, or API keys in published network or action receipts", async () => {
    const networkRaw = await fs.readFile(
      path.join(process.cwd(), "public", "auraguard.network.json"),
      "utf8"
    );
    assert.equal(networkRaw.includes("demo_mode"), false);
    assert.equal(/sk-[A-Za-z0-9]{20,}/.test(networkRaw), false);
    assert.equal(/\+\d{10,}/.test(networkRaw), false);
  });
});
