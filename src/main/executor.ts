// =============================================================
// FILE: main/executor.ts
// Purpose: Action executor (mouse, keyboard, scroll) with verification
// =============================================================

import "@nut-tree/plugin-autogui";
import { Button, Key, Point, keyboard, mouse, straightTo } from "@nut-tree/nut-js";
import { clipboard, screen } from "electron";
import type { Action } from "../orchestrator/schema";

export type ExecuteParams = {
  action: Action;
  target?: { x: number; y: number }; // physical screen coordinates
  args?: Record<string, any>;
};

const MOUSE_DELAY_MS = 150;
const FOCUS_SETTLE_MS = 350;
const SCROLL_STEP_PX = 160;

mouse.config.autoDelayMs = 0;

export async function executeAction(params: ExecuteParams): Promise<boolean> {
  const { action, target } = params;
  const actionArgs = params.args ? { ...params.args } : {};
  const executionContext = actionArgs.__execution as ExecutionContext | undefined;
  if (executionContext) {
    delete actionArgs.__execution;
  }

  try {
    switch (action) {
      case "CLICK":
        if (!target) return false;
        logClick("CLICK", target, executionContext);
        await performClick(target.x, target.y, Button.LEFT);
        break;

      case "DBLCLICK":
        if (!target) return false;
        logClick("DBLCLICK", target, executionContext);
        await performDoubleClick(target.x, target.y);
        break;

      case "RIGHTCLICK":
        if (!target) return false;
        logClick("RIGHTCLICK", target, executionContext);
        await performClick(target.x, target.y, Button.RIGHT);
        break;

      case "TYPE":
        if (!actionArgs.text) return false;
        await performType(String(actionArgs.text));
        break;

      case "PASTE":
        if (!actionArgs.text) return false;
        await performPaste(String(actionArgs.text));
        break;

      case "KEYPRESS":
        if (!actionArgs.key) return false;
        await performKeyPress(String(actionArgs.key), actionArgs.modifiers || []);
        break;

      case "SCROLL":
        await performScroll(actionArgs.direction || "down", actionArgs.amount || 3);
        break;

      case "WAIT":
        await delay(actionArgs.ms || 1000);
        break;

      case "FINISH":
        console.log("[Executor] Task marked as FINISH");
        break;

      case "ASK_HUMAN":
        console.log("[Executor] ASK_HUMAN - awaiting user input");
        break;

      default:
        console.warn(`[Executor] Unknown action: ${action}`);
        return false;
    }

    return true;
  } catch (error) {
    console.error(`[Executor] Error executing ${action}:`, error);
    return false;
  }
}

async function performClick(x: number, y: number, button: Button): Promise<void> {
  await mouse.move(straightTo(new Point(x, y)));
  await delay(MOUSE_DELAY_MS);
  if (button === Button.LEFT) {
    await mouse.click(Button.LEFT);
  } else if (button === Button.RIGHT) {
    await mouse.click(Button.RIGHT);
  } else {
    await mouse.click(button);
  }
  await delay(FOCUS_SETTLE_MS);
}

async function performDoubleClick(x: number, y: number): Promise<void> {
  await mouse.move(straightTo(new Point(x, y)));
  await delay(MOUSE_DELAY_MS);
  await mouse.doubleClick(Button.LEFT);
  await delay(FOCUS_SETTLE_MS);
}

async function performType(text: string): Promise<void> {
  await keyboard.type(text);
  await delay(FOCUS_SETTLE_MS);
}

async function performPaste(text: string): Promise<void> {
  const previous = clipboard.readText();
  clipboard.writeText(text);

  const ctrlKey = process.platform === "darwin" ? Key.LeftSuper : Key.LeftControl;
  await keyboard.pressKey(ctrlKey, Key.V);
  await keyboard.releaseKey(ctrlKey, Key.V);
  await delay(FOCUS_SETTLE_MS);

  clipboard.writeText(previous);
}

async function performKeyPress(key: string, modifiers: string[]): Promise<void> {
  const modifierKeys = modifiers
    .map(mapTokenToKey)
    .filter((k): k is Key => k !== undefined);
  const primaryKey = mapTokenToKey(key);

  if (!primaryKey && key.length === 1) {
    // Fallback: type printable characters directly
    await keyboard.type(key);
    await delay(FOCUS_SETTLE_MS);
    return;
  }

  if (!primaryKey) {
    throw new Error(`Unsupported key token: ${key}`);
  }

  await keyboard.pressKey(...modifierKeys, primaryKey);
  await keyboard.releaseKey(...modifierKeys, primaryKey);
  await delay(FOCUS_SETTLE_MS);
}

async function performScroll(direction: "up" | "down", amount: number): Promise<void> {
  const distance = Math.max(1, amount) * SCROLL_STEP_PX;
  if (direction === "down") {
    await mouse.scrollDown(distance);
  } else {
    await mouse.scrollUp(distance);
  }
  await delay(MOUSE_DELAY_MS);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Pre-click micro-OCR verification (stub - integrate with vision service)
export async function verifyTargetBeforeClick(
  x: number,
  y: number,
  expectedText?: string
): Promise<boolean> {
  // TODO: Capture small region around (x,y), run OCR, check if expectedText matches
  console.log(`[Executor] Pre-click verify at (${x}, ${y}) for "${expectedText}"`);
  return true; // Assume valid for now
}

function mapTokenToKey(token: string): Key | undefined {
  const normalized = token.toLowerCase();
  switch (normalized) {
    case "ctrl":
    case "control":
      return process.platform === "darwin" ? Key.LeftSuper : Key.LeftControl;
    case "shift":
      return Key.LeftShift;
    case "alt":
    case "option":
      return process.platform === "darwin" ? Key.LeftAlt : Key.LeftAlt;
    case "meta":
    case "cmd":
    case "command":
      return process.platform === "darwin" ? Key.LeftSuper : Key.LeftSuper;
    case "enter":
      return Key.Enter;
    case "tab":
      return Key.Tab;
    case "escape":
    case "esc":
      return Key.Escape;
    case "backspace":
      return Key.Backspace;
    case "delete":
      return Key.Delete;
    case "space":
    case "spacebar":
      return Key.Space;
    case "up":
    case "arrowup":
      return Key.Up;
    case "down":
    case "arrowdown":
      return Key.Down;
    case "left":
    case "arrowleft":
      return Key.Left;
    case "right":
    case "arrowright":
      return Key.Right;
    case "home":
      return Key.Home;
    case "end":
      return Key.End;
    case "pageup":
      return Key.PageUp;
    case "pagedown":
      return Key.PageDown;
    default: {
      if (/^f\d{1,2}$/.test(normalized)) {
        const fnNumber = parseInt(normalized.slice(1), 10);
        const fnKey = Key[`F${fnNumber}` as keyof typeof Key];
        return fnKey as Key;
      }
      return undefined;
    }
  }
}

type ExecutionContext = {
  logical?: { x: number; y: number };
  origin?: { x: number; y: number };
  windowLogicalRect?: { x: number; y: number; width: number; height: number };
  windowPhysicalRect?: { x: number; y: number; width: number; height: number };
  scaleFactor?: number;
};

function logClick(actionType: string, target: { x: number; y: number }, context?: ExecutionContext) {
  const displays = screen.getAllDisplays();
  const display =
    displays.find(
      (d) =>
        target.x >= d.bounds.x &&
        target.x < d.bounds.x + d.bounds.width &&
        target.y >= d.bounds.y &&
        target.y < d.bounds.y + d.bounds.height
    ) || screen.getPrimaryDisplay();

  const payload = {
    ts: Date.now(),
    action: actionType,
    displayId: display?.id ?? null,
    scaleFactor: display?.scaleFactor ?? context?.scaleFactor ?? null,
    windowLogical: context?.windowLogicalRect ?? null,
    windowPhysical: context?.windowPhysicalRect ?? null,
    targetLogical: context?.logical ?? null,
    targetPhysical: { x: target.x, y: target.y },
    origin: context?.origin ?? null,
  };

  console.log("[ALFRD:CLICK]", JSON.stringify(payload));
}

