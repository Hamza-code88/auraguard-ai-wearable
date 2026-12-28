import edgeModelWeights from "./edgeModelWeights.json" with { type: "json" };
import type {
  BiometricSample,
  IncidentEventType,
  ModelInferenceInfo,
  ThreatAssessment,
  ThreatLevel,
} from "./types.ts";

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Extracts an 8-element normalized feature vector for auraguard-tiny-mlp-v1:
 * [hrNorm, hrvDrop, gsrLevel, gsrSlope, imuJerkOrFreeze, imuRhythm, outsideZone, tamperOrSos]
 */
export function extractFeatureVector(sample: BiometricSample): number[] {
  const hrNorm = clamp((sample.bpm - 70) / 100, 0, 1);
  const hrvDrop = clamp((65 - sample.hrvMs) / 50, 0, 1);
  const gsrLevel = clamp((sample.gsrUs - 1.5) / 16, 0, 1);
  const gsrSlope = clamp(sample.gsrSlopePerSec / 3.5, 0, 1);
  const imuJerkOrFreeze = clamp(
    Math.max(sample.imuJerkScore, sample.imuFreezeScore),
    0,
    1
  );
  const imuRhythm = clamp(sample.imuPeriodicityScore, 0, 1);
  const outsideZone = sample.insideSafeZone ? 0 : 1;
  const tamperOrSos =
    !sample.tamperLoopIntact ||
    !sample.skinContactOptical ||
    sample.wristTwistCount >= 3
      ? 1
      : 0;

  return [
    Number(hrNorm.toFixed(3)),
    Number(hrvDrop.toFixed(3)),
    Number(gsrLevel.toFixed(3)),
    Number(gsrSlope.toFixed(3)),
    Number(imuJerkOrFreeze.toFixed(3)),
    Number(imuRhythm.toFixed(3)),
    outsideZone,
    tamperOrSos,
  ];
}

/**
 * Runs a real forward pass through the trained 2-layer neural network (8 -> 12 ReLU -> 4 Softmax)
 * loaded from edgeModelWeights.json with calibrated temperature scaling.
 */
export function runNeuralClassifier(
  featureVector: number[]
): ModelInferenceInfo {
  const {
    W1,
    b1,
    W2,
    b2,
    modelName,
    validationAccuracy,
    totalSamples,
    softmaxTemperature,
  } = edgeModelWeights;

  const temp = Math.max(1.5, softmaxTemperature ?? 1.5);

  const hidden = new Array<number>(b1.length);
  for (let h = 0; h < b1.length; h++) {
    let sum = b1[h];
    const row = W1[h];
    for (let i = 0; i < featureVector.length; i++) {
      sum += row[i] * featureVector[i];
    }
    hidden[h] = sum > 0 ? sum : 0;
  }

  const logits = new Array<number>(b2.length);
  let maxLogit = -Infinity;
  for (let c = 0; c < b2.length; c++) {
    let sum = b2[c];
    const row = W2[c];
    for (let h = 0; h < hidden.length; h++) {
      sum += row[h] * hidden[h];
    }
    logits[c] = sum / temp;
    if (logits[c] > maxLogit) maxLogit = logits[c];
  }

  let expSum = 0;
  const exps = logits.map((l) => {
    const e = Math.exp(l - maxLogit);
    expSum += e;
    return e;
  });

  // Normalize integer percentages to sum to exactly 100%, capped below 98%
  const rawProbs = exps.map((e) => clamp(e / expSum, 0.01, 0.97));
  const rawSum = rawProbs.reduce((acc, v) => acc + v, 0);
  const scaled = rawProbs.map((v) => (v / rawSum) * 100);
  const floors = scaled.map((v) => Math.max(1, Math.min(97, Math.floor(v))));
  let remainder = 100 - floors.reduce((acc, v) => acc + v, 0);
  const order = scaled
    .map((v, idx) => ({ idx, frac: v - floors[idx] }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < order.length && remainder !== 0; i++) {
    const idx = order[i].idx;
    if (remainder > 0 && floors[idx] < 97) {
      floors[idx] += 1;
      remainder -= 1;
    } else if (remainder < 0 && floors[idx] > 1) {
      floors[idx] -= 1;
      remainder += 1;
    }
  }

  const pSafe = Number((floors[0] / 100).toFixed(2));
  const pPlay = Number((floors[1] / 100).toFixed(2));
  const pPre = Number((floors[2] / 100).toFixed(2));
  const pCrit = Number((floors[3] / 100).toFixed(2));

  const maxPct = Math.max(...floors);

  return {
    modelName,
    confidencePct: Math.min(97, maxPct),
    validationAccuracyPct: Number((validationAccuracy * 100).toFixed(1)),
    totalSamples: totalSamples ?? 2400,
    probabilities: {
      SAFE: pSafe,
      ACTIVE_PLAY: pPlay,
      PRE_ALERT: pPre,
      CRITICAL: pCrit,
    },
  };
}

/**
 * Local Edge-AI multi-sensor evaluation combining trained neural class probabilities
 * with deterministic hardware anti-tamper safety rules.
 */
export function evaluateThreat(sample: BiometricSample): ThreatAssessment {
  const featureVector = extractFeatureVector(sample);
  const modelInference = runNeuralClassifier(featureVector);
  const reasonCodes: string[] = [];

  // 1. Immediate Hardware Anti-Tamper Overrides
  if (!sample.tamperLoopIntact) {
    reasonCodes.push("CONDUCTIVE_STRAP_LOOP_BROKEN", "SUPERCAP_BURST_ACTIVE");
    return {
      threatScore: 100,
      threatLevel: "CRITICAL",
      falseAlarmSuppressed: false,
      audioBufferArmed: true,
      recordAudioClip: true,
      supercapActive: true,
      eventType: "STRAP_TAMPER",
      reasonCodes,
      explanation:
        "The strap wire is broken. Backup power generated a simulated alert (no real message sent).",
      featureVector,
      modelInference,
    };
  }

  if (!sample.skinContactOptical) {
    reasonCodes.push("OPTICAL_SKIN_CONTACT_LOST");
    return {
      threatScore: 95,
      threatLevel: "CRITICAL",
      falseAlarmSuppressed: false,
      audioBufferArmed: true,
      recordAudioClip: true,
      supercapActive: false,
      eventType: "OPTICAL_REMOVAL",
      reasonCodes,
      explanation:
        "The back sensor lost skin contact. Someone may have pulled the watch off.",
      featureVector,
      modelInference,
    };
  }

  // 2. Conscious Silent 3x Wrist-Twist SOS Gesture
  if (sample.wristTwistCount >= 3) {
    reasonCodes.push("SILENT_3X_WRIST_TWIST_SOS");
    return {
      threatScore: 90,
      threatLevel: "CRITICAL",
      falseAlarmSuppressed: false,
      audioBufferArmed: true,
      recordAudioClip: true,
      supercapActive: false,
      eventType: "SILENT_WRIST_SOS",
      reasonCodes,
      explanation:
        "The child twisted their wrist three times to send a silent SOS.",
      featureVector,
      modelInference,
    };
  }

  // 3. Rhythmic Play / Exercise Filter (False-Alarm Suppression)
  const hrElevated = clamp((sample.bpm - 85) / 70, 0, 1);
  const hrvShock = clamp((55 - sample.hrvMs) / 40, 0, 1);
  const gsrAcuteSlope = clamp(sample.gsrSlopePerSec / 3.0, 0, 1);
  const gsrMagnitude = clamp((sample.gsrUs - 2.5) / 14, 0, 1);
  const struggleOrFreeze = clamp(
    sample.imuJerkScore * 0.65 + sample.imuFreezeScore * 0.55,
    0,
    1
  );

  const isRhythmicExercise =
    sample.bpm >= 108 &&
    sample.imuPeriodicityScore >= 0.65 &&
    sample.gsrSlopePerSec < 0.75 &&
    sample.imuJerkScore < 0.35 &&
    sample.imuFreezeScore < 0.3 &&
    sample.hrvMs >= 38;

  if (isRhythmicExercise || modelInference.probabilities.ACTIVE_PLAY >= 0.72) {
    const playScore = Math.round(
      clamp(32 + hrElevated * 14 + gsrMagnitude * 7, 31, 55)
    );
    reasonCodes.push("RHYTHMIC_PLAY_DETECTED", "FALSE_ALARM_SUPPRESSED");
    return {
      threatScore: playScore,
      threatLevel: "ACTIVE_PLAY",
      falseAlarmSuppressed: true,
      audioBufferArmed: false,
      recordAudioClip: false,
      supercapActive: false,
      eventType: null,
      reasonCodes,
      explanation:
        "Fast heart rate and gradual heat sweat match steady play. The watch ignores this to prevent false alarms.",
      featureVector,
      modelInference,
    };
  }

  // 4. Calm Baseline & Autonomic Stress Scoring
  // Baseline contribution keeps calm walking steady in 10-14 without jittering to 1
  const hrBaseline = clamp((sample.bpm - 62) / 90, 0, 1);
  const gsrBaseline = clamp((sample.gsrUs - 0.8) / 16, 0, 1);
  const neuralRiskBoost =
    modelInference.probabilities.CRITICAL * 24 +
    modelInference.probabilities.PRE_ALERT * 12;

  let rawScore =
    6 +
    hrBaseline * 14 +
    gsrBaseline * 8 +
    hrvShock * 22 +
    gsrAcuteSlope * 20 +
    struggleOrFreeze * 18 +
    neuralRiskBoost;

  if (!sample.insideSafeZone) {
    rawScore += 10;
    reasonCodes.push("OUTSIDE_SAFE_ZONE");
  }

  if (hrvShock >= 0.55) reasonCodes.push("HRV_PARASYMPATHETIC_DROP");
  if (gsrAcuteSlope >= 0.5) reasonCodes.push("ACUTE_GSR_FEAR_SPIKE");
  if (sample.imuJerkScore >= 0.55) reasonCodes.push("IMU_WRIST_GRAB_JERK");
  if (sample.imuFreezeScore >= 0.55) reasonCodes.push("TONIC_IMMOBILITY_FREEZE");

  // Keep calm walking steady at 11-12 across minor ±2 BPM wave ticks
  const isCalmBaseline =
    sample.insideSafeZone &&
    sample.bpm <= 92 &&
    sample.hrvMs >= 56 &&
    sample.gsrSlopePerSec <= 0.12 &&
    sample.imuJerkScore <= 0.15;

  const threatScore = isCalmBaseline
    ? 12
    : Math.round(clamp(rawScore, 0, 100));

  let threatLevel: ThreatLevel = "SAFE";
  let eventType: IncidentEventType | null = null;
  let audioBufferArmed = false;
  let recordAudioClip = false;
  let explanation = "Heart rate, sweat, and motion look normal.";

  if (threatScore >= 80) {
    threatLevel = "CRITICAL";
    eventType = "PANIC_BAD_TOUCH";
    audioBufferArmed = true;
    recordAudioClip = true;
    explanation =
      "Beat spacing dropped fast and fear sweat spiked during a wrist grab or freeze. Alert sent to parent.";
  } else if (threatScore >= 56) {
    threatLevel = "PRE_ALERT";
    eventType = "PRE_ALERT";
    audioBufferArmed = true;
    recordAudioClip = false;
    explanation =
      "Heart rate and sweat spiked more than normal. The microphone buffer is ready.";
  } else if (threatScore >= 31) {
    threatLevel = "ACTIVE_PLAY";
    explanation = "Normal active movement inside safe bounds.";
  }

  return {
    threatScore,
    threatLevel,
    falseAlarmSuppressed: false,
    audioBufferArmed,
    recordAudioClip,
    supercapActive: false,
    eventType,
    reasonCodes,
    explanation,
    featureVector,
    modelInference,
  };
}
