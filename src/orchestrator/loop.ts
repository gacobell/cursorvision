// =============================================================
// FILE: orchestrator/loop.ts
// Purpose: Main orchestration loop (Normal/Passive/Armed)
// =============================================================

import type { RunState } from "./handlers";
import type { TFusedElement, TPlannerOutput } from "./schema";
import { validatePlannerJSON } from "./schema";
import { classifyIntent } from "./intent";

export type LoopContext = {
  screenshot: Buffer;
  screenW: number;
  screenH: number;
  originX: number;
  originY: number;
  url?: string;
  appName?: string;
  topKElements: TFusedElement[];
};

export type LoopCallbacks = {
  onNormalResponse: (answer: string) => void;
  onPassiveStep: (step: TPlannerOutput, elements: TFusedElement[]) => void;
  onArmedExecute: (step: TPlannerOutput, elements: TFusedElement[]) => Promise<boolean>;
  callLLM: (prompt: any, image: Buffer, mode: string) => Promise<string>;
};

export async function runLoop(
  state: RunState,
  context: LoopContext,
  userInput: string,
  callbacks: LoopCallbacks
): Promise<void> {
  // Mode gate: Armed + Paused -> do nothing
  if (state.mode === "ARMED" && state.armedPause === "PAUSED") {
    console.log("[Loop] Armed paused - skipping");
    return;
  }

  // Intent classification
  const screenSummary = {
    key_roles: context.topKElements.map((e) => e.type),
  };
  const intent = classifyIntent(userInput, screenSummary);

  // NORMAL mode - always QA
  if (state.mode === "NORMAL") {
    const prompt = {
      Goal: userInput,
      ScreenSummary: {
        url: context.url,
        app: context.appName,
        key_text: context.topKElements.slice(0, 10).map((e) => e.text || e.label).filter(Boolean),
        notes: "Grounding only; no actions.",
      },
    };
    const answer = await callbacks.callLLM(prompt, context.screenshot, "NORMAL");
    callbacks.onNormalResponse(answer);
    return;
  }

  // PASSIVE or ARMED - need planner
  const plannerPrompt = buildPlannerPrompt(state, context, userInput);
  const llmRaw = await callbacks.callLLM(plannerPrompt, context.screenshot, state.mode);

  // Validate JSON
  const allowedIds = new Set(context.topKElements.map((e) => e.id));
  const validation = validatePlannerJSON(llmRaw, allowedIds);

  if (!validation.ok) {
    console.error("[Loop] Planner JSON validation failed:", validation.reason);
    // Apply canary policy: lower temp / shorten prompt / switch provider
    return;
  }

  const plannerOutput = validation.data;

  // Route by mode
  if (state.mode === "PASSIVE") {
    callbacks.onPassiveStep(plannerOutput, context.topKElements);
  } else if (state.mode === "ARMED") {
    const success = await callbacks.onArmedExecute(plannerOutput, context.topKElements);
    console.log(`[Loop] Armed execution: ${success ? "success" : "failed"}`);
  }
}

function buildPlannerPrompt(state: RunState, context: LoopContext, userInput: string) {
  const systemPrompt =
    state.mode === "PASSIVE"
      ? `You are acting as the Control Planner of a desktop agent.

PRIORITIES (highest → lowest):
1) Execute exactly ONE atomic step toward the provided Goal that advances the Next Milestone from the MentalModel.
2) Use ONLY the provided elements list for targeting (by target_id). The screenshot is secondary evidence.
3) Return STRICT JSON per the schema. No extra text.

DO NOT:
- Ask for or change the Goal.
- Re-plan the task unless MentalModel.allow_replan=true.
- Reference elements not present in topK_elements.

Valid actions: CLICK, DBLCLICK, RIGHTCLICK, TYPE, PASTE, KEYPRESS, SCROLL, WAIT, ASK_HUMAN, FINISH.

SPECIAL RULES FOR PASSIVE MODE:
- Do NOT perform actions; the user will act manually.
- Provide a clear, user-facing spoken_hint that describes what to do.`
      : `You are acting as the Control Planner of a desktop agent.

PRIORITIES (highest → lowest):
1) Execute exactly ONE atomic step toward the provided Goal that advances the Next Milestone from the MentalModel.
2) Use ONLY the provided elements list for targeting (by target_id). The screenshot is secondary evidence.
3) Return STRICT JSON per the schema. No extra text.

DO NOT:
- Ask for or change the Goal.
- Re-plan the task unless MentalModel.allow_replan=true.
- Reference elements not present in topK_elements.

Valid actions: CLICK, DBLCLICK, RIGHTCLICK, TYPE, PASTE, KEYPRESS, SCROLL, WAIT, ASK_HUMAN, FINISH.`;

  return {
    system: systemPrompt,
    user: {
      Goal: state.mentalModel.goal || userInput,
      MentalModel: state.mentalModel,
      Instructions: {
        mode: state.mode,
      },
      ScreenContext: {
        url: context.url,
        app: context.appName,
        screen_size: `${context.screenW}x${context.screenH}`,
      },
      topK_elements: context.topKElements.map((e) => ({
        id: e.id,
        type: e.type,
        label: e.label,
        text: e.text,
        bbox: e.bbox,
      })),
    },
  };
}

