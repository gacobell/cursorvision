// =============================================================
// FILE: preload/index.ts
// Purpose: Electron preload script (IPC bridge)
// =============================================================

import { contextBridge, ipcRenderer } from "electron";
import { z } from "zod";

const CaptureResponse = z.object({
  success: z.boolean(),
  data: z
    .object({
      screenshot: z.string(),
      screenW: z.number(),
      screenH: z.number(),
      originX: z.number(),
      originY: z.number(),
      scaleFactor: z.number(),
    })
    .optional(),
  error: z.string().optional(),
});

const HarvestResponse = z.object({
  success: z.boolean(),
  elements: z.array(z.any()).optional(),
  error: z.string().optional(),
});

const ExecuteActionRequest = z.object({
  action: z.string(),
  target: z
    .object({
      x: z.number(),
      y: z.number(),
    })
    .optional(),
  args: z.record(z.any()).optional(),
});

const ExecuteActionResponse = z.object({
  success: z.boolean(),
  error: z.string().optional(),
});

const VerifyStateRequest = z.object({
  screenshotBase64: z.string(),
  url: z.string().optional(),
  title: z.string().optional(),
  method: z.enum(["url", "title", "ssim"]).optional(),
});

const VerifyStateResponse = z.object({
  success: z.boolean(),
  result: z.any().optional(),
  error: z.string().optional(),
});

const api = {
  captureScreen: async () => {
    const res = await ipcRenderer.invoke("capture-screen");
    const parsed = CaptureResponse.safeParse(res);
    if (!parsed.success) throw new Error("capture-screen: invalid response");
    return parsed.data;
  },
  harvestElements: async () => {
    const res = await ipcRenderer.invoke("harvest-elements");
    const parsed = HarvestResponse.safeParse(res);
    if (!parsed.success) throw new Error("harvest-elements: invalid response");
    return parsed.data;
  },
  executeAction: async (payload: unknown) => {
    const parsedPayload = ExecuteActionRequest.safeParse(payload);
    if (!parsedPayload.success) throw new Error("executeAction: bad payload");
    const res = await ipcRenderer.invoke("execute-action", parsedPayload.data);
    const parsedResponse = ExecuteActionResponse.safeParse(res);
    if (!parsedResponse.success) throw new Error("executeAction: invalid response");
    return parsedResponse.data;
  },
  verifyState: async (payload: unknown) => {
    const parsedPayload = VerifyStateRequest.safeParse(payload);
    if (!parsedPayload.success) throw new Error("verifyState: bad payload");
    const res = await ipcRenderer.invoke("verify-state", parsedPayload.data);
    const parsedResponse = VerifyStateResponse.safeParse(res);
    if (!parsedResponse.success) throw new Error("verifyState: invalid response");
    return parsedResponse.data;
  },
  onEmergencyStop: (callback: () => void) => {
    ipcRenderer.on("emergency-stop", callback);
  },
  removeEmergencyStopListener: (callback: () => void) => {
    ipcRenderer.removeListener("emergency-stop", callback);
  },
};

contextBridge.exposeInMainWorld("alfrd", api);

export type AlfrdAPI = typeof api;

// Augment global Window type
declare global {
  interface Window {
    alfrd: AlfrdAPI;
  }
}

