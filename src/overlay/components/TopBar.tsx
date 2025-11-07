// =============================================================
// FILE: overlay/components/TopBar.tsx
// Purpose: Mode pill + TTS toggle + Paused chip (Armed)
// =============================================================

import React from "react";
import type { Mode, ArmedPauseState } from "./StepCard";

export function TopBar({
  mode,
  armedPauseState,
  onModeChange,
  onToggleTTS,
  ttsEnabled,
}: {
  mode: Mode;
  armedPauseState?: ArmedPauseState;
  onModeChange: (m: Mode) => void; // user-controlled only
  onToggleTTS: () => void;
  ttsEnabled: boolean;
}) {
  return (
    <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
      <div className="flex items-center gap-2">
        <span className="text-sm opacity-70">Mode</span>
        <select
          className="bg-black/40 border border-white/10 rounded-lg px-3 py-1 text-sm"
          value={mode}
          onChange={(e) => onModeChange(e.target.value as Mode)}
        >
          <option value="NORMAL">Normal</option>
          <option value="PASSIVE">Passive</option>
          <option value="ARMED">Armed</option>
        </select>
        {mode === "ARMED" && armedPauseState === "PAUSED" && (
          <span className="ml-2 text-xs px-2 py-1 rounded-full bg-yellow-500/15 text-yellow-300 border border-yellow-300/30">
            Paused (Armed)
          </span>
        )}
      </div>
      <button
        className="text-sm px-3 py-1 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10"
        onClick={onToggleTTS}
        aria-pressed={ttsEnabled}
      >
        {ttsEnabled ? "TTS: On" : "TTS: Off"}
      </button>
    </div>
  );
}

