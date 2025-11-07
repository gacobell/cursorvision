// =============================================================
// FILE: main/cdp.ts
// Purpose: Chrome DevTools Protocol (CDP) for DOM element harvesting
// =============================================================

import type { TFusedElement } from "../orchestrator/schema";

export type CDPElement = {
  nodeId: number;
  tagName: string;
  role: string;
  name: string;
  value?: string;
  rect: { x: number; y: number; width: number; height: number };
};

// Connect to Chrome/Edge via CDP (requires remote debugging port)
// Chrome must be launched with: --remote-debugging-port=9222

export async function harvestCDPElements(debugPort: number = 9222): Promise<TFusedElement[]> {
  try {
    console.log(`[CDP] Connecting to Chrome/Edge on port ${debugPort}...`);

    // In production, use chrome-remote-interface or puppeteer-core
    // const CDP = require('chrome-remote-interface');
    // const client = await CDP({ port: debugPort });

    // Example CDP commands to get accessibility tree:
    // await client.Accessibility.enable();
    // const { nodes } = await client.Accessibility.getFullAXTree();

    // Simplified stub for now
    const mockElements: CDPElement[] = [];

    return mockElements.map((el, idx) => ({
      id: `cdp_${el.nodeId}`,
      type: mapRoleToType(el.role),
      label: el.name,
      text: el.value,
      clickable: isClickableRole(el.role),
      bbox: [el.rect.x, el.rect.y, el.rect.x + el.rect.width, el.rect.y + el.rect.height] as [
        number,
        number,
        number,
        number
      ],
      source: "dom" as const,
    }));
  } catch (error) {
    console.error("[CDP] Failed to harvest elements:", error);
    return [];
  }
}

function mapRoleToType(role: string): string {
  const mapping: Record<string, string> = {
    button: "button",
    link: "link",
    textbox: "textbox",
    searchbox: "search",
    combobox: "combobox",
    checkbox: "checkbox",
    radio: "radio",
    tab: "tab",
    menuitem: "menuitem",
    img: "image",
  };
  return mapping[role.toLowerCase()] || "generic";
}

function isClickableRole(role: string): boolean {
  const clickable = ["button", "link", "tab", "menuitem", "checkbox", "radio"];
  return clickable.includes(role.toLowerCase());
}

// Launch Chrome with debugging enabled (helper)
export async function launchChromeWithDebugging(): Promise<void> {
  const { spawn } = require("child_process");
  const chrome = spawn("chrome", ["--remote-debugging-port=9222", "--no-first-run"]);
  console.log("[CDP] Chrome launched with remote debugging");
}

// Get active tab URL via CDP
export async function getActiveTabURL(debugPort: number = 9222): Promise<string | undefined> {
  try {
    // const CDP = require('chrome-remote-interface');
    // const { webSocketDebuggerUrl } = await CDP.List({ port: debugPort });
    // const client = await CDP({ target: webSocketDebuggerUrl });
    // const { result } = await client.Runtime.evaluate({ expression: 'window.location.href' });
    // return result.value;
    return undefined; // Stub
  } catch (error) {
    console.error("[CDP] Failed to get active tab URL:", error);
    return undefined;
  }
}

