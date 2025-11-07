// =============================================================
// FILE: main/index.ts
// Purpose: Electron main process entry point
// =============================================================

import { app, BrowserWindow, ipcMain, globalShortcut, screen } from "electron";
import path from "path";
import { captureFullScreen } from "./capture";
import { executeAction } from "./executor";
import { uiaTree, initializeUIAutomation, type ElementT, Element } from "./uia";
import { harvestCDPElements } from "./cdp";
import { verifyStateChange } from "./verification";
import type { TFusedElement } from "../orchestrator/schema";
import { z } from "zod";

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 600,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  if (process.env.NODE_ENV === "development") {
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    mainWindow.loadFile(path.join(__dirname, "../renderer/index.html"));
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  console.log("[Alfrd] Starting...");
  
  // Initialize UI Automation
  await initializeUIAutomation();

  // Register dead-man hotkey (Ctrl+Alt+Backspace to emergency stop)
  const emergencyHotkey = "CommandOrControl+Alt+Backspace";
  const registered = globalShortcut.register(emergencyHotkey, () => {
    console.log("[Alfrd] Emergency stop triggered!");
    if (mainWindow) {
      mainWindow.webContents.send("emergency-stop");
    }
  });

  if (!registered) {
    console.warn(`[Alfrd] Failed to register emergency hotkey: ${emergencyHotkey}`);
  } else {
    console.log(`[Alfrd] Emergency hotkey registered: ${emergencyHotkey}`);
  }

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  globalShortcut.unregisterAll();
  if (process.platform !== "darwin") {
    app.quit();
  }
});

// IPC Handlers
ipcMain.handle("capture-screen", async () => {
  try {
    const result = await captureFullScreen();
    return {
      success: true,
      data: {
        screenshot: result.screenshot.toString("base64"),
        screenW: result.screenW,
        screenH: result.screenH,
        originX: result.originX,
        originY: result.originY,
        scaleFactor: result.scaleFactor,
      },
    };
  } catch (error: any) {
    console.error("[IPC] capture-screen error:", error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("harvest-elements", async () => {
  try {
    const cursor = screen.getCursorScreenPoint();
    const uiaRoot = await uiaTree(cursor.x, cursor.y, 2);
    const uiaElements = uiaRoot ? flattenUiaElements(uiaRoot) : [];
    const cdpElements = await harvestCDPElements();
    
    // Combine and deduplicate
    const allElements = [...uiaElements, ...cdpElements];
    
    return { success: true, elements: allElements };
  } catch (error: any) {
    console.error("[IPC] harvest-elements error:", error);
    return { success: false, error: error.message };
  }
});

const ExecuteActionReq = z.object({
  action: z.string(),
  target: z
    .object({
      x: z.number(),
      y: z.number(),
    })
    .optional(),
  args: z.record(z.any()).optional(),
});

ipcMain.handle("execute-action", async (_event, payload) => {
  try {
    const parsed = ExecuteActionReq.safeParse(payload);
    if (!parsed.success) {
      return { success: false, error: "invalid_payload" };
    }
    const success = await executeAction(parsed.data);
    return { success };
  } catch (error: any) {
    console.error("[IPC] execute-action error:", error);
    return { success: false, error: error.message };
  }
});

const VerifyStateReq = z.object({
  screenshotBase64: z.string(),
  url: z.string().optional(),
  title: z.string().optional(),
  method: z.enum(["url", "title", "ssim"]).optional(),
});

ipcMain.handle("verify-state", async (_event, payload) => {
  try {
    const parsed = VerifyStateReq.safeParse(payload);
    if (!parsed.success) {
      return { success: false, error: "invalid_payload" };
    }
    const { screenshotBase64, url, title, method } = parsed.data;
    const buffer = Buffer.from(screenshotBase64, "base64");
    const result = await verifyStateChange(buffer, url, title, method);
    return { success: true, result };
  } catch (error: any) {
    console.error("[IPC] verify-state error:", error);
    return { success: false, error: error.message };
  }
});

console.log("[Alfrd] Main process initialized");

function flattenUiaElements(root: ElementT): TFusedElement[] {
  const items: TFusedElement[] = [];

  const visit = (node: ElementT) => {
    const bbox = node.bbox;
    const id = `uia:${node.runtimeId.join("-")}`;
    const type = (node.controlType || node.className || "uia").toLowerCase();
    const label = node.name || node.automationId || node.controlType || "";
    const width = Math.max(0, bbox.w);
    const height = Math.max(0, bbox.h);
    if (width === 0 && height === 0) {
      // Skip degenerate rects
      if (Array.isArray(node.children)) {
        for (const child of node.children) {
          const parsedChild = Element.safeParse(child);
          if (parsedChild.success) {
            visit(parsedChild.data);
          }
        }
      }
      return;
    }

    const rect: [number, number, number, number] = [
      bbox.x,
      bbox.y,
      bbox.x + width,
      bbox.y + height,
    ];

    items.push({
      id,
      type,
      label,
      text: node.name,
      clickable: true,
      bbox: rect,
      source: "uia" as const,
    });

    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        const parsed = Element.safeParse(child);
        if (parsed.success) {
          visit(parsed.data);
        }
      }
    }
  };

  visit(root);
  return items;
}

