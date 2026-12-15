import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { evaluateThreat, extractFeatureVector } from "../threatEngine.ts";
import {
  generateScenarioSample,
  getCanonicalScenarioSnapshot,
  SCENARIOS,
} from "../scenarios.ts";

describe("AuraGuard Edge-AI Threat Engine", () => {
  it("keeps normal_walk identical (12/100) across hero snapshot and live ticks", () => {
    const heroSnap = getCanonicalScenarioSnapshot("normal_walk");
    assert.equal(heroSnap.assessment.threatScore, 12);
    assert.equal(heroSnap.assessment.threatLevel, "SAFE");
    for (let t = 0; t < 20; t++) {
      const res = evaluateThreat(generateScenarioSample("normal_walk", t));
      assert.equal(res.threatScore, 12);
      assert.equal(res.threatLevel, "SAFE");
    }
  });

  it("suppresses false alarms during rhythmic park_running (31-55) and keeps clasp locked", () => {
    const park = SCENARIOS.find((s) => s.id === "park_running")!;
    assert.equal(park.defaultStrapLocked, true);
    const sample = generateScenarioSample("park_running", 8);
    const result = evaluateThreat(sample);
    assert.equal(result.threatLevel, "ACTIVE_PLAY");
    assert.equal(result.falseAlarmSuppressed, true);
    assert.ok(result.threatScore >= 31 && result.threatScore <= 55);
    assert.equal(result.recordAudioClip, false);
  });

  it("keeps clasp locked in every scenario except strap_cut_tamper", () => {
    for (const sc of SCENARIOS) {
      if (sc.id === "strap_cut_tamper") {
        assert.equal(sc.defaultStrapLocked, false);
        assert.equal(sc.defaultTamperIntact, false);
      } else {
        assert.equal(sc.defaultStrapLocked, true);
        assert.equal(sc.defaultTamperIntact, true);
      }
    }
  });

  it("escalates bad_touch_panic outside Safe Zone to Critical (>=80)", () => {
    const sample = generateScenarioSample("bad_touch_panic", 2);
    const result = evaluateThreat(sample);
    assert.equal(result.threatLevel, "CRITICAL");
    assert.equal(result.eventType, "PANIC_BAD_TOUCH");
    assert.ok(result.threatScore >= 80 && result.threatScore <= 100);
    assert.equal(result.recordAudioClip, true);
  });

  it("triggers immediate critical alert on silent 3x wrist twist SOS", () => {
    const sample = generateScenarioSample("silent_wrist_sos", 3);
    const result = evaluateThreat(sample);
    assert.equal(result.threatLevel, "CRITICAL");
    assert.equal(result.eventType, "SILENT_WRIST_SOS");
    assert.ok(result.threatScore >= 85);
    assert.equal(result.recordAudioClip, true);
  });

  it("activates supercapacitor burst and score 100 on strap_cut_tamper", () => {
    const sample = generateScenarioSample("strap_cut_tamper", 1);
    const result = evaluateThreat(sample);
    assert.equal(result.threatScore, 100);
    assert.equal(result.threatLevel, "CRITICAL");
    assert.equal(result.eventType, "STRAP_TAMPER");
    assert.equal(result.supercapActive, true);
  });

  it("keeps vitals deterministic across ticks so every panel matches", () => {
    for (const sc of SCENARIOS) {
      const canonical = getCanonicalScenarioSnapshot(sc.id);
      for (const t of [0, 1, 7, 23, 60]) {
        const sample = generateScenarioSample(
          sc.id,
          t,
          sc.defaultInsideSafeZone
        );
        assert.equal(sample.bpm, canonical.sample.bpm, `${sc.id} bpm tick ${t}`);
        assert.equal(sample.hrvMs, canonical.sample.hrvMs, `${sc.id} hrv tick ${t}`);
        assert.equal(sample.gsrUs, canonical.sample.gsrUs, `${sc.id} gsr tick ${t}`);
        assert.equal(
          evaluateThreat(sample).threatScore,
          canonical.assessment.threatScore,
          `${sc.id} score tick ${t}`
        );
      }
      const probSum = Object.values(
        canonical.assessment.modelInference.probabilities
      ).reduce((a, b) => a + b, 0);
      assert.ok(Math.abs(probSum - 1) < 0.001, `${sc.id} probabilities sum to 100%`);
    }
  });

  it("never reports fake-perfect 100% validation accuracy or 100% class probabilities", () => {
    const sample = generateScenarioSample("bad_touch_panic", 2);
    const vec = extractFeatureVector(sample);
    assert.equal(vec.length, 8);
    const result = evaluateThreat(sample);
    assert.equal(result.modelInference.modelName, "auraguard-tiny-mlp-v1");
    assert.ok(result.modelInference.validationAccuracyPct < 100);
    assert.ok(result.modelInference.confidencePct < 100);
    assert.equal(result.modelInference.totalSamples, 2400);
    for (const prob of Object.values(result.modelInference.probabilities)) {
      assert.ok(prob < 0.99);
    }
  });
});
