import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { evaluateThreat, extractFeatureVector } from "../threatEngine.ts";
import { generateScenarioSample } from "../scenarios.ts";

describe("AuraGuard Edge-AI Threat Engine", () => {
  it("keeps normal_walk in Safe 0-30 range", () => {
    const sample = generateScenarioSample("normal_walk", 4);
    const result = evaluateThreat(sample);
    assert.equal(result.threatLevel, "SAFE");
    assert.ok(result.threatScore >= 0 && result.threatScore <= 30);
    assert.equal(result.falseAlarmSuppressed, false);
    assert.equal(result.recordAudioClip, false);
  });

  it("suppresses false alarms during rhythmic park_running (31-55)", () => {
    const sample = generateScenarioSample("park_running", 8);
    const result = evaluateThreat(sample);
    assert.equal(result.threatLevel, "ACTIVE_PLAY");
    assert.equal(result.falseAlarmSuppressed, true);
    assert.ok(result.threatScore >= 31 && result.threatScore <= 55);
    assert.equal(result.recordAudioClip, false);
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

  it("produces an 8-element normalized neural feature vector and trained model confidence", () => {
    const sample = generateScenarioSample("bad_touch_panic", 2);
    const vec = extractFeatureVector(sample);
    assert.equal(vec.length, 8);
    for (const v of vec) {
      assert.ok(v >= 0 && v <= 1);
    }
    const result = evaluateThreat(sample);
    assert.equal(result.modelInference.modelName, "auraguard-tiny-mlp-v1");
    assert.ok(result.modelInference.probabilities.CRITICAL > 0.8);
    assert.ok(result.modelInference.confidencePct >= 80);
  });
});
