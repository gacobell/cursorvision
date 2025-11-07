// =============================================================
// FILE: orchestrator/mentalModel.ts
// Purpose: Mental model state management
// =============================================================

import type { TMentalModel, TPlannerOutput, Action } from "./schema";

export function createInitialMentalModel(goal: string): TMentalModel {
  return {
    goal,
    task_plan: [],
    completed: 0,
    next_milestone: "INIT",
    plan_version: 1,
    allow_replan: true, // first call should propose initial plan
    history: [],
  };
}

export function updateMentalModel(
  model: TMentalModel,
  plannerOutput: TPlannerOutput,
  success: boolean,
  latency_ms?: number
): void {
  // Update task plan if provided
  if (plannerOutput.task_plan.length > 0) {
    model.task_plan = plannerOutput.task_plan;
  }

  // Add to history
  model.history.push({
    ts: Date.now(),
    atomic_step: {
      action: plannerOutput.atomic_step.action,
      target_id: plannerOutput.atomic_step.target_id,
      args: plannerOutput.atomic_step.args,
    },
    result: success ? "success" : "failed",
    latency_ms,
  });

  // Advance progress on success
  if (success && plannerOutput.atomic_step.action !== "FINISH") {
    model.completed += 1;
    if (model.completed < model.task_plan.length) {
      model.next_milestone = model.task_plan[model.completed];
    }
  }

  // Lock replan after first successful plan
  if (model.allow_replan && model.task_plan.length > 0) {
    model.allow_replan = false;
  }
}

export function shouldReplan(model: TMentalModel): boolean {
  return model.allow_replan;
}

export function resetMentalModel(model: TMentalModel, newGoal?: string): void {
  if (newGoal) {
    model.goal = newGoal;
  }
  model.task_plan = [];
  model.completed = 0;
  model.next_milestone = "INIT";
  model.allow_replan = true;
  model.plan_version += 1;
}

