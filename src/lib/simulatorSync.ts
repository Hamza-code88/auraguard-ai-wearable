import { SCENARIOS } from "./scenarios";
import type { ScenarioId } from "./types";

export interface SimulatorSyncState {
  scenarioId: ScenarioId;
  insideSafeZone: boolean;
  strapLocked: boolean;
  runNonce?: number;
}

const defaultMeta =
  SCENARIOS.find((s) => s.id === "normal_walk") ?? SCENARIOS[0];

let currentState: SimulatorSyncState = {
  scenarioId: defaultMeta.id,
  insideSafeZone: defaultMeta.defaultInsideSafeZone,
  strapLocked: defaultMeta.defaultStrapLocked,
  runNonce: 0,
};

type Listener = (state: SimulatorSyncState) => void;
const listeners = new Set<Listener>();

export function getSimulatorSyncState(): SimulatorSyncState {
  return currentState;
}

export function updateSimulatorSyncState(next: SimulatorSyncState): void {
  const nextNonce = next.runNonce ?? currentState.runNonce ?? 0;
  if (
    currentState.scenarioId === next.scenarioId &&
    currentState.insideSafeZone === next.insideSafeZone &&
    currentState.strapLocked === next.strapLocked &&
    (currentState.runNonce ?? 0) === nextNonce
  ) {
    return;
  }
  currentState = {
    scenarioId: next.scenarioId,
    insideSafeZone: next.insideSafeZone,
    strapLocked: next.strapLocked,
    runNonce: nextNonce,
  };
  listeners.forEach((listener) => listener(currentState));
}

export function subscribeSimulatorSyncState(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
