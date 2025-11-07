// =============================================================
// FILE: services/broker.ts
// Purpose: Client for FastAPI backend (OmniParser + LLM)
// =============================================================

import axios from "axios";
import type { TFusedElement } from "../orchestrator/schema";

const metaEnv = (import.meta as any)?.env ?? {};
const windowOverride = typeof window !== "undefined" ? (window as any).__ALFRD_BACKEND_URL : undefined;
const nodeEnv = typeof process !== "undefined" ? process.env?.ALFRD_BACKEND_URL : undefined;
const BACKEND_URL = (windowOverride || metaEnv.VITE_ALFRD_BACKEND_URL || nodeEnv || "http://127.0.0.1:8787") as string;

export type ParseCandidate = {
  target_id: string;
  bbox: { x: number; y: number; w: number; h: number };
  center: { x: number; y: number };
  score: number;
  label: string;
};

export async function parseScreen(
  pngBase64: string,
  intent: string
): Promise<{ latencyMs: number; elements: TFusedElement[] }> {
  try {
    const response = await axios.post(`${BACKEND_URL}/parse`, {
      png_b64: pngBase64,
      intent,
    });

    const latency = Number(response.data?.latency_ms ?? 0);
    const candidates: ParseCandidate[] = Array.isArray(response.data?.candidates)
      ? response.data.candidates
      : [];

    const elements: TFusedElement[] = candidates.map((cand) => ({
      id: cand.target_id,
      type: "button",
      label: cand.label,
      text: cand.label,
      clickable: true,
      bbox: [
        cand.bbox.x,
        cand.bbox.y,
        cand.bbox.x + cand.bbox.w,
        cand.bbox.y + cand.bbox.h,
      ],
      source: "vision" as const,
    }));

    return { latencyMs: latency, elements };
  } catch (error: any) {
    console.error("[Broker] Parse screen failed:", error?.message || error);
    throw error;
  }
}

export async function callLLM(
  prompt: any,
  imageBase64: string | null,
  mode: string,
  provider: string = "gemini",
  model?: string,
  temperature: number = 0.7
): Promise<string> {
  try {
    const response = await axios.post(`${BACKEND_URL}/llm`, {
      prompt,
      image_base64: imageBase64,
      mode,
      provider,
      model,
      temperature,
    });
    return response.data.response;
  } catch (error: any) {
    console.error("[Broker] LLM call failed:", error.message);
    throw error;
  }
}

export async function checkHealth(): Promise<boolean> {
  try {
    const response = await axios.get(`${BACKEND_URL}/health`);
    return response.data.status === "healthy";
  } catch (error) {
    return false;
  }
}

