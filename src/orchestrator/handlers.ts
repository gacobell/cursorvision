// =============================================================
// FILE: orchestrator/handlers.ts
// Purpose: Step card actions wiring for Passive & Armed (pause w/o mode change)
// =============================================================

import type { TMentalModel } from "./schema";

export type Mode = "NORMAL" | "PASSIVE" | "ARMED";
export type ArmedPauseState = "RUNNING" | "PAUSED";

export type RunState = {
  mode: Mode; // user-controlled only
  armedPause: ArmedPauseState; // RUNNING | PAUSED (only meaningful in ARMED)
  mentalModel: TMentalModel;
};

export const executor = {
  stopAll() {
    /* stop timers, cancel queued inputs */
    console.log("[Executor] Stopping all pending actions");
  },
};

export const planner = {
  freeze() {
    /* gate new LLM planner calls */
    console.log("[Planner] Frozen - no new LLM calls");
  },
  unfreeze() {
    /* allow planner calls again */
    console.log("[Planner] Unfrozen - resuming LLM calls");
  },
};

export function onPassiveNextStep(state: RunState) {
  // Light verification optional (URL/title/DOM delta), then mark progress.
  state.mentalModel.completed += 1;
  console.log(`[Passive] Advanced to step ${state.mentalModel.completed}`);
}

export function onArmedPause(state: RunState) {
  if (state.mode !== "ARMED") return;
  executor.stopAll();
  planner.freeze();
  state.armedPause = "PAUSED";
  console.log("[Armed] Paused");
}

export function onArmedResume(state: RunState) {
  if (state.mode !== "ARMED") return;
  state.armedPause = "RUNNING";
  planner.unfreeze();
  console.log("[Armed] Resumed");
}

export function onFinish(state: RunState, yes: boolean) {
  if (yes) {
    console.log("[Finish] Task completed successfully");
    // end run, persist transcript
  } else {
    state.mentalModel.allow_replan = true;
    console.log("[Finish] Task incomplete - allowing replan");
    // prompt UI: "Please explain the next request."
  }
}

