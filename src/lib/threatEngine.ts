import type {
  BiometricSample,
  IncidentEventType,
  ThreatAssessment,
  ThreatLevel,
} from "./types";

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Extracts an 8-element normalized feature vector compatible with ONNX Runtime Web
 * tiny-anomaly models:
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
 * Privacy-first local Edge-AI multi-sensor fusion engine.
 * Evaluates PPG HR/HRV shock, GSR acute fear slope vs gradual exercise sweat,
 * 6-axis IMU rhythmic play vs struggle/freeze/3x wrist twist, geo-fence context,
 * and anti-tamper hardware continuity.
 */
export function evaluateThreat(sample: BiometricSample): ThreatAssessment {
  const featureVector = extractFeatureVector(sample);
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
        "Conductive strap loop circuit broken. Supercapacitor emergency burst active.",
      featureVector,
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
        "Backside MAX30102 optical proximity lost skin contact; possible forced watch removal.",
      featureVector,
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
        "Child executed rapid 3x wrist-twist silent SOS gesture.",
      featureVector,
    };
  }

  // 3. Autonomic Multi-Sensor Fusion Scoring
  const hrElevated = clamp((sample.bpm - 85) / 70, 0, 1); // 85..155 BPM
  const hrvShock = clamp((55 - sample.hrvMs) / 40, 0, 1); // 55..15 ms
  const gsrAcuteSlope = clamp(sample.gsrSlopePerSec / 3.0, 0, 1); // steep dGSR/dt = fear sweat
  const gsrMagnitude = clamp((sample.gsrUs - 2.5) / 14, 0, 1);
  const struggleOrFreeze = clamp(
    sample.imuJerkScore * 0.65 + sample.imuFreezeScore * 0.55,
    0,
    1
  );

  // Rhythmic play / exercise detector: elevated HR + periodic running motion + gradual sweat + healthy HRV
  const isRhythmicExercise =
    sample.bpm >= 108 &&
    sample.imuPeriodicityScore >= 0.65 &&
    sample.gsrSlopePerSec < 0.75 &&
    sample.imuJerkScore < 0.35 &&
    sample.imuFreezeScore < 0.3 &&
    sample.hrvMs >= 38;

  if (isRhythmicExercise) {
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
        "Elevated HR and gradual thermal sweat match rhythmic play cadence. False alarm suppressed.",
      featureVector,
    };
  }

  // Raw autonomic fusion score (0..100)
  let rawScore =
    hrElevated * 18 +
    hrvShock * 28 +
    gsrAcuteSlope * 24 +
    gsrMagnitude * 10 +
    struggleOrFreeze * 22;

  if (!sample.insideSafeZone) {
    rawScore += 12;
    reasonCodes.push("OUTSIDE_SAFE_ZONE");
  }

  if (hrvShock >= 0.55) reasonCodes.push("HRV_PARASYMPATHETIC_DROP");
  if (gsrAcuteSlope >= 0.5) reasonCodes.push("ACUTE_GSR_FEAR_SPIKE");
  if (sample.imuJerkScore >= 0.55) reasonCodes.push("IMU_WRIST_GRAB_JERK");
  if (sample.imuFreezeScore >= 0.55) reasonCodes.push("TONIC_IMMOBILITY_FREEZE");

  const threatScore = Math.round(clamp(rawScore, 0, 100));

  let threatLevel: ThreatLevel = "SAFE";
  let eventType: IncidentEventType | null = null;
  let audioBufferArmed = false;
  let recordAudioClip = false;
  let explanation = "Baseline autonomic vitals within safe range.";

  if (threatScore >= 80) {
    threatLevel = "CRITICAL";
    eventType = "PANIC_BAD_TOUCH";
    audioBufferArmed = true;
    recordAudioClip = true;
    explanation =
      "Acute HRV shock + rapid GSR fear surge with struggle/freeze pattern. Immediate critical escalation.";
  } else if (threatScore >= 56) {
    threatLevel = "PRE_ALERT";
    eventType = "PRE_ALERT";
    audioBufferArmed = true;
    recordAudioClip = false;
    explanation =
      "Elevated autonomic anomaly detected; silent pre-alert active and audio ring-buffer armed.";
  } else if (threatScore >= 31) {
    threatLevel = "ACTIVE_PLAY";
    explanation = "Moderate activity within safe boundaries.";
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
  };
}
