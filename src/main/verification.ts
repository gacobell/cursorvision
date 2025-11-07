// =============================================================
// FILE: main/verification.ts
// Purpose: State change verification (URL, title, SSIM diff)
// =============================================================

export type VerificationResult = {
  success: boolean;
  reason?: string;
  confidence?: number;
};

let lastScreenBuffer: Buffer | null = null;
let lastScreenBase64: string | null = null;
let lastURL: string | null = null;
let lastTitle: string | null = null;

const BACKEND_URL = (process.env.ALFRD_BACKEND_URL || "http://127.0.0.1:8787").replace(/\/$/, "");

export async function verifyStateChange(
  currentBuffer: Buffer,
  currentURL?: string,
  currentTitle?: string,
  method: "url" | "title" | "ssim" = "ssim"
): Promise<VerificationResult> {
  switch (method) {
    case "url":
      return verifyByURL(currentURL);
    case "title":
      return verifyByTitle(currentTitle);
    case "ssim":
      return await verifyBySSIM(currentBuffer);
    default:
      return { success: false, reason: "unknown_method" };
  }
}

function verifyByURL(currentURL?: string): VerificationResult {
  if (!currentURL) {
    return { success: false, reason: "no_url" };
  }
  const changed = currentURL !== lastURL;
  lastURL = currentURL;
  return {
    success: changed,
    reason: changed ? "url_changed" : "url_unchanged",
  };
}

function verifyByTitle(currentTitle?: string): VerificationResult {
  if (!currentTitle) {
    return { success: false, reason: "no_title" };
  }
  const changed = currentTitle !== lastTitle;
  lastTitle = currentTitle;
  return {
    success: changed,
    reason: changed ? "title_changed" : "title_unchanged",
  };
}

// Simplified SSIM (Structural Similarity Index) for screen comparison
async function verifyBySSIM(currentBuffer: Buffer): Promise<VerificationResult> {
  if (!lastScreenBuffer) {
    lastScreenBuffer = currentBuffer;
    lastScreenBase64 = currentBuffer.toString("base64");
    return { success: true, reason: "first_capture" };
  }

  try {
    const prev = lastScreenBase64;
    const next = currentBuffer.toString("base64");

    if (!prev) {
      lastScreenBuffer = currentBuffer;
      lastScreenBase64 = next;
      return { success: true, reason: "first_capture" };
    }

    const res = await fetch(`${BACKEND_URL}/verify/ssim`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prev_png_b64: prev, next_png_b64: next }),
    });

    if (!res.ok) {
      throw new Error(`backend status ${res.status}`);
    }

    const data = (await res.json()) as { ssim?: number };
    const score = typeof data.ssim === "number" ? data.ssim : 1.0;

    lastScreenBuffer = currentBuffer;
    lastScreenBase64 = next;

    const threshold = 0.93;
    const changed = score < threshold;
    return {
      success: changed,
      reason: changed ? "screen_changed" : "screen_unchanged",
      confidence: score,
    };
  } catch (error) {
    console.error("[Verify] SSIM comparison failed:", error);
    lastScreenBuffer = currentBuffer;
    lastScreenBase64 = currentBuffer.toString("base64");
    return { success: false, reason: "ssim_error" };
  }
}

// Get active window title (Windows-specific via native module or fallback)
export function getActiveWindowTitle(): string | undefined {
  try {
    // Requires native module like node-window-manager
    // const { windowManager } = require('node-window-manager');
    // const activeWindow = windowManager.getActiveWindow();
    // return activeWindow.getTitle();
    return undefined; // Stub
  } catch (error) {
    console.error("[Verify] Failed to get active window title:", error);
    return undefined;
  }
}

// Get active browser URL (via CDP or accessibility API)
export async function getActiveBrowserURL(): Promise<string | undefined> {
  // Integrate with CDP or use accessibility APIs
  return undefined; // Stub
}

