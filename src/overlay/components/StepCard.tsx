// =============================================================
// FILE: overlay/components/StepCard.tsx
// Purpose: Mode-specific step card with controls
// =============================================================

import React, { useState } from "react";

export type Mode = "NORMAL" | "PASSIVE" | "ARMED";
export type ArmedPauseState = "RUNNING" | "PAUSED";

export type Step = {
  id: string;
  title: string; // e.g., "Step 2: Type query"
  hint?: string; // spoken_hint or short instruction
  rationaleBrief?: string; // for Explain More
  canFinish?: boolean; // show Yes/No
};

export type StepCardAction =
  | { type: "NEXT_STEP" } // Passive only
  | { type: "EXPLAIN_TOGGLE" }
  | { type: "PAUSE" } // Armed only
  | { type: "RESUME" } // Armed (Paused)
  | { type: "CANCEL_TASK" } // Armed (Paused)
  | { type: "FINISH_YES" }
  | { type: "FINISH_NO" };

export function StepCard({
  mode,
  armedPauseState,
  step,
  onAction,
}: {
  mode: Mode;
  armedPauseState?: ArmedPauseState;
  step: Step;
  onAction: (a: StepCardAction) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const ExplainBtn = (
    <button
      className="px-3 py-1 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10"
      onClick={() => {
        setExpanded((v) => !v);
        onAction({ type: "EXPLAIN_TOGGLE" });
      }}
    >
      {expanded ? "Hide Details" : "Explain More"}
    </button>
  );

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-3 space-y-2">
      <div className="text-sm font-medium">{step.title}</div>
      {step.hint && <div className="text-sm opacity-80">{step.hint}</div>}
      <div className="flex items-center gap-2">
        {mode === "PASSIVE" && (
          <button
            className="px-3 py-1 rounded-lg bg-white text-black hover:bg-white/90"
            onClick={() => onAction({ type: "NEXT_STEP" })}
          >
            Next Step
          </button>
        )}
        {mode === "ARMED" && armedPauseState === "RUNNING" && (
          <button
            className="px-3 py-1 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10"
            onClick={() => onAction({ type: "PAUSE" })}
          >
            Pause
          </button>
        )}
        {mode === "ARMED" && armedPauseState === "PAUSED" && (
          <>
            <button
              className="px-3 py-1 rounded-lg bg-white text-black hover:bg-white/90"
              onClick={() => onAction({ type: "RESUME" })}
            >
              Resume
            </button>
            <button
              className="px-3 py-1 rounded-lg border border-red-500/40 text-red-300 hover:bg-red-500/10"
              onClick={() => onAction({ type: "CANCEL_TASK" })}
            >
              Cancel Task
            </button>
          </>
        )}
        {ExplainBtn}
      </div>
      {expanded && step.rationaleBrief && (
        <div className="text-sm opacity-80 border-t border-white/10 pt-2">
          {step.rationaleBrief}
        </div>
      )}
      {step.canFinish && (
        <div className="flex items-center gap-2 pt-2 border-t border-white/10">
          <div className="text-sm opacity-80">Is Task Finished?</div>
          <button
            className="px-3 py-1 rounded-lg bg-white text-black hover:bg-white/90"
            onClick={() => onAction({ type: "FINISH_YES" })}
          >
            Yes
          </button>
          <button
            className="px-3 py-1 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10"
            onClick={() => onAction({ type: "FINISH_NO" })}
          >
            No
          </button>
        </div>
      )}
    </div>
  );
}

