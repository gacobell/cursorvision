// =============================================================
// FILE: main/uia.ts
// Purpose: Windows UI Automation sidecar integration
// =============================================================

import { z } from "zod";

const Box = z.object({
  x: z.number(),
  y: z.number(),
  w: z.number(),
  h: z.number(),
});

export const Element = z.object({
  runtimeId: z.array(z.number()),
  name: z.string().optional(),
  controlType: z.string().optional(),
  className: z.string().optional(),
  automationId: z.string().optional(),
  bbox: Box,
  children: z.array(z.any()).optional(),
});

export type ElementT = z.infer<typeof Element>;

const UIA_URL = (process.env.UIA_URL || "http://127.0.0.1:7091").replace(/\/$/, "");

export async function initializeUIAutomation(): Promise<void> {
  try {
    const response = await fetch(`${UIA_URL}/`);
    if (!response.ok) {
      throw new Error(`UIA sidecar responded with ${response.status}`);
    }
    console.log("[UIA] Connected to UIA sidecar");
  } catch (error) {
    console.warn("[UIA] Unable to reach UIA sidecar:", error);
  }
}

export async function uiaHitTest(x: number, y: number): Promise<ElementT | null> {
  try {
    const res = await fetch(`${UIA_URL}/hit-test?x=${Math.round(x)}&y=${Math.round(y)}`);
    if (!res.ok) return null;
    const json = await res.json();
    const parsed = Element.safeParse(json);
    return parsed.success ? parsed.data : null;
  } catch (error) {
    console.warn("[UIA] hit-test failed:", error);
    return null;
  }
}

export async function uiaTree(x: number, y: number, depth = 2): Promise<ElementT | null> {
  try {
    const res = await fetch(`${UIA_URL}/tree?x=${Math.round(x)}&y=${Math.round(y)}&depth=${depth}`);
    if (!res.ok) return null;
    const json = await res.json();
    const parsed = Element.safeParse(json);
    return parsed.success ? parsed.data : null;
  } catch (error) {
    console.warn("[UIA] tree fetch failed:", error);
    return null;
  }
}

export async function uiaFocus(runtimeId: number[]): Promise<boolean> {
  try {
    const res = await fetch(`${UIA_URL}/focus`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ runtimeId }),
    });
    return res.ok;
  } catch (error) {
    console.warn("[UIA] focus request failed:", error);
    return false;
  }
}

