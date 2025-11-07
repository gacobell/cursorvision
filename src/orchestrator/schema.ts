// =============================================================
// FILE: orchestrator/schema.ts
// Purpose: Strong types + zod schemas for Planner 3-head JSON and MentalModel
// =============================================================
import { z } from "zod";

// ---- Enums / literals ----
export const ActionEnum = z.enum([
  "CLICK",
  "DBLCLICK",
  "RIGHTCLICK",
  "TYPE",
  "PASTE",
  "KEYPRESS",
  "SCROLL",
  "WAIT",
  "ASK_HUMAN",
  "FINISH",
]);
export type Action = z.infer<typeof ActionEnum>;

// ---- Elements (fused DOM/UIA/Vision) ----
export const BBox = z.tuple([z.number(), z.number(), z.number(), z.number()]); // [l,t,r,b] parse-space
export const ElementSourceEnum = z.enum(["dom", "uia", "vision", "mixed"]);
export const FusedElement = z.object({
  id: z.string(),
  type: z.string(), // e.g., "button", "textbox"
  label: z.string().optional(),
  text: z.string().optional(),
  caption: z.string().optional(),
  clickable: z.boolean().default(true),
  bbox: BBox,
  source: ElementSourceEnum,
});
export type TFusedElement = z.infer<typeof FusedElement>;

// ---- Mental Model ----
export const MentalModel = z.object({
  goal: z.string(),
  task_plan: z.array(z.string()),
  completed: z.number().int().nonnegative(),
  next_milestone: z.string(),
  plan_version: z.number().int().nonnegative(),
  allow_replan: z.boolean(),
  last_screen_hash: z.string().optional(),
  last_url: z.string().optional(),
  history: z
    .array(
      z.object({
        ts: z.number().int(),
        screen_id: z.string().optional(),
        atomic_step: z
          .object({
            action: ActionEnum,
            target_id: z.string().optional(),
            args: z.record(z.any()).default({}),
          })
          .optional(),
        result: z.string().optional(),
        latency_ms: z.number().optional(),
      })
    )
    .default([]),
  memory: z
    .object({
      app_affinities: z.record(z.array(z.string())).optional(),
      user_prefs: z
        .object({
          voice_confirm: z.boolean().optional(),
        })
        .optional(),
    })
    .optional(),
});
export type TMentalModel = z.infer<typeof MentalModel>;

// ---- Planner JSON (3-head) for PASSIVE/ARMED ----
export const AtomicStep = z.object({
  action: ActionEnum,
  target_id: z.string().optional(),
  args: z.record(z.any()).default({}),
  // Passive-only field; ignored in Armed, but schema allows it safely.
  spoken_hint: z.string().optional(),
});

export const PlannerOutput = z.object({
  atomic_step: AtomicStep,
  screen_local_steps: z.array(
    z.object({ action: ActionEnum, target_id: z.string().optional(), args: z.record(z.any()).default({}) })
  ),
  task_plan: z.array(z.string()),
  rationale_brief: z.string().optional(),
});
export type TPlannerOutput = z.infer<typeof PlannerOutput>;

// ---- Vision / Infer payload shapes ----
export const VisionInfer = z.object({
  parse: z.object({ w: z.number().positive(), h: z.number().positive() }),
  screen: z.object({
    w: z.number().positive(),
    h: z.number().positive(),
    origin: z.object({ x: z.number(), y: z.number() }),
  }),
  elements: z.array(FusedElement),
  latency_ms: z.number().optional(),
});
export type TVisionInfer = z.infer<typeof VisionInfer>;

// ---- Planner canary helpers ----
export function validatePlannerJSON(raw: string, allowedIds: Set<string>) {
  // JSON strict parse
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    return { ok: false, reason: "non_json" as const };
  }
  const result = PlannerOutput.safeParse(parsed);
  if (!result.success) return { ok: false, reason: "schema" as const, issues: result.error.issues };
  const out = result.data;
  // target ids must be in allowed set when present
  const ids: (string | undefined)[] = [
    out.atomic_step.target_id,
    ...out.screen_local_steps.map((s) => s.target_id),
  ];
  for (const id of ids) {
    if (id && !allowedIds.has(id)) return { ok: false, reason: "unknown_id" as const, id };
  }
  return { ok: true as const, data: out };
}

