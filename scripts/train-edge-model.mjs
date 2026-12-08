/**
 * Trains a lightweight 2-layer neural classifier (8 -> 12 ReLU -> 4 Softmax)
 * on 2,400 synthetic physiological sensor windows matching AuraGuard's
 * 8-element feature vector:
 * [hrNorm, hrvDrop, gsrLevel, gsrSlope, imuJerkOrFreeze, imuRhythm, outsideZone, tamperOrSos]
 *
 * Classes:
 * 0 = SAFE
 * 1 = ACTIVE_PLAY (false-alarm suppressed)
 * 2 = PRE_ALERT
 * 3 = CRITICAL
 */
import { writeFileSync } from "node:fs";
import path from "node:path";

// Deterministic PRNG for reproducible training
let seed = 421337;
function rand() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}
function randRange(min, max) {
  return min + rand() * (max - min);
}
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function makeFeatureVector(sample) {
  return [
    clamp((sample.bpm - 70) / 100, 0, 1),
    clamp((65 - sample.hrvMs) / 50, 0, 1),
    clamp((sample.gsrUs - 1.5) / 16, 0, 1),
    clamp(sample.gsrSlope / 3.5, 0, 1),
    clamp(Math.max(sample.jerk, sample.freeze), 0, 1),
    clamp(sample.rhythm, 0, 1),
    sample.outsideZone ? 1 : 0,
    sample.tamperOrSos ? 1 : 0,
  ];
}

function generateDataset(countPerClass = 600) {
  const rows = [];
  for (let i = 0; i < countPerClass; i++) {
    // Class 0: SAFE (calm walk, sitting, classroom, inside or brief outside safe zone)
    rows.push({
      x: makeFeatureVector({
        bpm: randRange(72, 102),
        hrvMs: randRange(48, 72),
        gsrUs: randRange(1.4, 3.6),
        gsrSlope: randRange(0, 0.25),
        jerk: randRange(0, 0.18),
        freeze: randRange(0, 0.12),
        rhythm: randRange(0.1, 0.8),
        outsideZone: rand() < 0.15,
        tamperOrSos: false,
      }),
      y: 0,
    });

    // Class 1: ACTIVE_PLAY (Park running / sports: high HR + gradual sweat + rhythmic stride)
    rows.push({
      x: makeFeatureVector({
        bpm: randRange(112, 154),
        hrvMs: randRange(39, 58),
        gsrUs: randRange(3.5, 8.2),
        gsrSlope: randRange(0.08, 0.62),
        jerk: randRange(0.05, 0.28),
        freeze: randRange(0, 0.15),
        rhythm: randRange(0.68, 0.98),
        outsideZone: rand() < 0.2,
        tamperOrSos: false,
      }),
      y: 1,
    });

    // Class 2: PRE_ALERT (Elevated stress anomaly without acute struggle/tamper)
    rows.push({
      x: makeFeatureVector({
        bpm: randRange(114, 138),
        hrvMs: randRange(24, 38),
        gsrUs: randRange(6.0, 11.2),
        gsrSlope: randRange(0.8, 1.75),
        jerk: randRange(0.25, 0.5),
        freeze: randRange(0.2, 0.48),
        rhythm: randRange(0.05, 0.35),
        outsideZone: rand() < 0.75,
        tamperOrSos: false,
      }),
      y: 2,
    });

    // Class 3: CRITICAL (Bad touch/panic HRV collapse + sharp fear sweat + grab/freeze OR tamper/SOS)
    const isTamper = rand() < 0.35;
    rows.push({
      x: makeFeatureVector({
        bpm: randRange(132, 170),
        hrvMs: randRange(10, 26),
        gsrUs: randRange(10.5, 17.5),
        gsrSlope: randRange(1.8, 3.4),
        jerk: isTamper ? randRange(0.5, 0.98) : randRange(0.6, 0.96),
        freeze: isTamper ? randRange(0.1, 0.5) : randRange(0.55, 0.95),
        rhythm: randRange(0.0, 0.2),
        outsideZone: rand() < 0.85,
        tamperOrSos: isTamper,
      }),
      y: 3,
    });
  }

  // Shuffle
  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  return rows;
}

const INPUT_DIM = 8;
const HIDDEN_DIM = 12;
const OUTPUT_DIM = 4;

// Xavier initialization
const W1 = Array.from({ length: HIDDEN_DIM }, () =>
  Array.from({ length: INPUT_DIM }, () => (rand() * 2 - 1) * Math.sqrt(2 / INPUT_DIM))
);
const b1 = new Array(HIDDEN_DIM).fill(0);
const W2 = Array.from({ length: OUTPUT_DIM }, () =>
  Array.from({ length: HIDDEN_DIM }, () => (rand() * 2 - 1) * Math.sqrt(2 / HIDDEN_DIM))
);
const b2 = new Array(OUTPUT_DIM).fill(0);

function forward(x) {
  const z1 = new Array(HIDDEN_DIM);
  const a1 = new Array(HIDDEN_DIM);
  for (let h = 0; h < HIDDEN_DIM; h++) {
    let sum = b1[h];
    for (let i = 0; i < INPUT_DIM; i++) sum += W1[h][i] * x[i];
    z1[h] = sum;
    a1[h] = sum > 0 ? sum : 0; // ReLU
  }

  const logits = new Array(OUTPUT_DIM);
  let maxLogit = -Infinity;
  for (let c = 0; c < OUTPUT_DIM; c++) {
    let sum = b2[c];
    for (let h = 0; h < HIDDEN_DIM; h++) sum += W2[c][h] * a1[h];
    logits[c] = sum;
    if (sum > maxLogit) maxLogit = sum;
  }

  let expSum = 0;
  const probs = new Array(OUTPUT_DIM);
  for (let c = 0; c < OUTPUT_DIM; c++) {
    probs[c] = Math.exp(logits[c] - maxLogit);
    expSum += probs[c];
  }
  for (let c = 0; c < OUTPUT_DIM; c++) probs[c] /= expSum;

  return { z1, a1, probs };
}

const dataset = generateDataset(600);
const splitIdx = Math.floor(dataset.length * 0.8);
const trainSet = dataset.slice(0, splitIdx);
const valSet = dataset.slice(splitIdx);

const epochs = 85;
const lr = 0.04;

for (let epoch = 0; epoch < epochs; epoch++) {
  for (const { x, y } of trainSet) {
    const { z1, a1, probs } = forward(x);

    // Cross-entropy gradient at output
    const dLogits = probs.map((p, idx) => (idx === y ? p - 1 : p));

    // Backprop W2, b2, and hidden gradient
    const dHidden = new Array(HIDDEN_DIM).fill(0);
    for (let c = 0; c < OUTPUT_DIM; c++) {
      const dl = dLogits[c];
      b2[c] -= lr * dl;
      for (let h = 0; h < HIDDEN_DIM; h++) {
        dHidden[h] += W2[c][h] * dl;
        W2[c][h] -= lr * (dl * a1[h] + 0.0005 * W2[c][h]);
      }
    }

    // Backprop W1, b1 through ReLU
    for (let h = 0; h < HIDDEN_DIM; h++) {
      if (z1[h] <= 0) continue;
      const dh = dHidden[h];
      b1[h] -= lr * dh;
      for (let i = 0; i < INPUT_DIM; i++) {
        W1[h][i] -= lr * (dh * x[i] + 0.0005 * W1[h][i]);
      }
    }
  }
}

let valCorrect = 0;
for (const { x, y } of valSet) {
  const { probs } = forward(x);
  const pred = probs.indexOf(Math.max(...probs));
  if (pred === y) valCorrect++;
}
const valAccuracy = Number((valCorrect / valSet.length).toFixed(4));

const roundMat = (m) => m.map((row) => row.map((v) => Number(v.toFixed(5))));
const roundVec = (v) => v.map((n) => Number(n.toFixed(5)));

const artifact = {
  modelName: "auraguard-tiny-mlp-v1",
  architecture: "8 -> 12 (ReLU) -> 4 (Softmax)",
  classes: ["SAFE", "ACTIVE_PLAY", "PRE_ALERT", "CRITICAL"],
  trainSamples: trainSet.length,
  validationSamples: valSet.length,
  validationAccuracy: valAccuracy,
  trainedAt: new Date().toISOString(),
  W1: roundMat(W1),
  b1: roundVec(b1),
  W2: roundMat(W2),
  b2: roundVec(b2),
};

const outPath = path.join(process.cwd(), "src", "lib", "edgeModelWeights.json");
writeFileSync(outPath, JSON.stringify(artifact, null, 2), "utf8");
console.log(
  `Trained ${artifact.modelName} (${trainSet.length} train / ${valSet.length} val) -> Val Accuracy: ${(
    valAccuracy * 100
  ).toFixed(2)}%`
);
