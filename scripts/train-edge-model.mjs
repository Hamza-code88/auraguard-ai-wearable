/**
 * Trains a lightweight 2-layer neural classifier (8 -> 12 ReLU -> 4 Softmax)
 * on 2,400 synthetic physiological sensor windows with realistic sensor noise
 * and borderline play/stress overlap so metrics reflect real calibration
 * (never fake 100% perfection).
 */
import { writeFileSync } from "node:fs";
import path from "node:path";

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
    // Class 0: SAFE (includes occasional brisk walk borderline with active play)
    const brisk = rand() < 0.08;
    rows.push({
      x: makeFeatureVector({
        bpm: brisk ? randRange(98, 114) : randRange(72, 102),
        hrvMs: randRange(44, 72),
        gsrUs: randRange(1.4, 4.1),
        gsrSlope: randRange(0, 0.35),
        jerk: randRange(0, 0.22),
        freeze: randRange(0, 0.14),
        rhythm: brisk ? randRange(0.55, 0.85) : randRange(0.1, 0.78),
        outsideZone: rand() < 0.18,
        tamperOrSos: false,
      }),
      y: 0,
    });

    // Class 1: ACTIVE_PLAY (includes occasional sudden stop/sprint overlap)
    const sprintStart = rand() < 0.08;
    rows.push({
      x: makeFeatureVector({
        bpm: randRange(108, 154),
        hrvMs: sprintStart ? randRange(32, 45) : randRange(38, 58),
        gsrUs: randRange(3.5, 8.8),
        gsrSlope: sprintStart ? randRange(0.5, 0.95) : randRange(0.08, 0.62),
        jerk: sprintStart ? randRange(0.22, 0.42) : randRange(0.05, 0.28),
        freeze: randRange(0, 0.18),
        rhythm: sprintStart ? randRange(0.45, 0.72) : randRange(0.66, 0.98),
        outsideZone: rand() < 0.25,
        tamperOrSos: false,
      }),
      y: 1,
    });

    // Class 2: PRE_ALERT (includes borderline overlap with active play & critical)
    rows.push({
      x: makeFeatureVector({
        bpm: randRange(106, 142),
        hrvMs: randRange(22, 42),
        gsrUs: randRange(5.4, 11.8),
        gsrSlope: randRange(0.65, 1.85),
        jerk: randRange(0.2, 0.56),
        freeze: randRange(0.16, 0.52),
        rhythm: randRange(0.05, 0.48),
        outsideZone: rand() < 0.72,
        tamperOrSos: false,
      }),
      y: 2,
    });

    // Class 3: CRITICAL (panic/bad touch OR tamper/SOS)
    const isTamper = rand() < 0.35;
    rows.push({
      x: makeFeatureVector({
        bpm: randRange(126, 170),
        hrvMs: randRange(10, 28),
        gsrUs: randRange(9.8, 17.5),
        gsrSlope: randRange(1.55, 3.4),
        jerk: isTamper ? randRange(0.45, 0.98) : randRange(0.52, 0.96),
        freeze: isTamper ? randRange(0.1, 0.52) : randRange(0.48, 0.95),
        rhythm: randRange(0.0, 0.24),
        outsideZone: rand() < 0.85,
        tamperOrSos: isTamper,
      }),
      y: 3,
    });
  }

  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  return rows;
}

const INPUT_DIM = 8;
const HIDDEN_DIM = 12;
const OUTPUT_DIM = 4;

const W1 = Array.from({ length: HIDDEN_DIM }, () =>
  Array.from(
    { length: INPUT_DIM },
    () => (rand() * 2 - 1) * Math.sqrt(2 / INPUT_DIM)
  )
);
const b1 = new Array(HIDDEN_DIM).fill(0);
const W2 = Array.from({ length: OUTPUT_DIM }, () =>
  Array.from(
    { length: HIDDEN_DIM },
    () => (rand() * 2 - 1) * Math.sqrt(2 / HIDDEN_DIM)
  )
);
const b2 = new Array(OUTPUT_DIM).fill(0);

function forward(x, temp = 1.0) {
  const z1 = new Array(HIDDEN_DIM);
  const a1 = new Array(HIDDEN_DIM);
  for (let h = 0; h < HIDDEN_DIM; h++) {
    let sum = b1[h];
    for (let i = 0; i < INPUT_DIM; i++) sum += W1[h][i] * x[i];
    z1[h] = sum;
    a1[h] = sum > 0 ? sum : 0;
  }

  const logits = new Array(OUTPUT_DIM);
  let maxLogit = -Infinity;
  for (let c = 0; c < OUTPUT_DIM; c++) {
    let sum = b2[c];
    for (let h = 0; h < HIDDEN_DIM; h++) sum += W2[c][h] * a1[h];
    logits[c] = sum / temp;
    if (logits[c] > maxLogit) maxLogit = logits[c];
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

const epochs = 65;
const lr = 0.035;

for (let epoch = 0; epoch < epochs; epoch++) {
  for (const { x, y } of trainSet) {
    const { z1, a1, probs } = forward(x, 1.0);
    const dLogits = probs.map((p, idx) => (idx === y ? p - 1 : p));

    const dHidden = new Array(HIDDEN_DIM).fill(0);
    for (let c = 0; c < OUTPUT_DIM; c++) {
      const dl = dLogits[c];
      b2[c] -= lr * dl;
      for (let h = 0; h < HIDDEN_DIM; h++) {
        dHidden[h] += W2[c][h] * dl;
        W2[c][h] -= lr * (dl * a1[h] + 0.0012 * W2[c][h]);
      }
    }

    for (let h = 0; h < HIDDEN_DIM; h++) {
      if (z1[h] <= 0) continue;
      const dh = dHidden[h];
      b1[h] -= lr * dh;
      for (let i = 0; i < INPUT_DIM; i++) {
        W1[h][i] -= lr * (dh * x[i] + 0.0012 * W1[h][i]);
      }
    }
  }
}

let valCorrect = 0;
for (const { x, y } of valSet) {
  const { probs } = forward(x, 1.5);
  const pred = probs.indexOf(Math.max(...probs));
  if (pred === y) valCorrect++;
}
const valAccuracy = Number((valCorrect / valSet.length).toFixed(4));

const roundMat = (m) => m.map((row) => row.map((v) => Number(v.toFixed(5))));
const roundVec = (v) => v.map((n) => Number(n.toFixed(5)));

const artifact = {
  modelName: "auraguard-tiny-mlp-v1",
  architecture: "8 -> 12 (ReLU) -> 4 (Softmax, T=1.5)",
  classes: ["SAFE", "ACTIVE_PLAY", "PRE_ALERT", "CRITICAL"],
  trainSamples: trainSet.length,
  validationSamples: valSet.length,
  totalSamples: dataset.length,
  validationAccuracy: valAccuracy,
  softmaxTemperature: 1.5,
  trainedAt: new Date().toISOString(),
  W1: roundMat(W1),
  b1: roundVec(b1),
  W2: roundMat(W2),
  b2: roundVec(b2),
};

const outPath = path.join(process.cwd(), "src", "lib", "edgeModelWeights.json");
writeFileSync(outPath, JSON.stringify(artifact, null, 2), "utf8");
console.log(
  `Trained ${artifact.modelName} (n=${artifact.totalSamples}: ${trainSet.length} train / ${valSet.length} val) -> Val Accuracy: ${(
    valAccuracy * 100
  ).toFixed(1)}%`
);
