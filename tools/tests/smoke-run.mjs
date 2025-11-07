#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { spawn } from "child_process";

const DEFAULTS = {
  capture: "tools/tests/capture.png",
  before: "tools/tests/before.png",
  after: "tools/tests/after.png",
  hitX: 500,
  hitY: 300,
};

const argv = process.argv.slice(2);
const args = {};
for (const token of argv) {
  if (token === "--help" || token === "-h") {
    printHelp();
    process.exit(0);
  }
  if (!token.startsWith("--")) {
    continue;
  }
  const [key, value] = token.slice(2).split("=");
  args[key] = value ?? true;
}

const capturePath = path.resolve(args.capture ?? DEFAULTS.capture);
const beforePath = path.resolve(args.before ?? DEFAULTS.before);
const afterPath = path.resolve(args.after ?? DEFAULTS.after);
const hitX = Number.parseInt(args.hitX ?? DEFAULTS.hitX, 10);
const hitY = Number.parseInt(args.hitY ?? DEFAULTS.hitY, 10);

try {
  ensureConfig();
  await runUiaProbe(hitX, hitY);
  await runParseProbe(capturePath);
  await runSsimProbe(beforePath, afterPath);
  console.log("✅ Smoke passed.");
  process.exit(0);
} catch (error) {
  console.error("❌ Smoke failed:", error.message || error);
  process.exit(1);
}

function ensureConfig() {
  const cfgPath = path.resolve("tools/tests/config.local.json");
  if (!fs.existsSync(cfgPath)) {
    throw new Error(
      "Missing tools/tests/config.local.json. Copy config.example.json first."
    );
  }
}

async function runUiaProbe(x, y) {
  if (Number.isNaN(x) || Number.isNaN(y)) {
    throw new Error("Provide numeric hit-test coordinates (hitX/hitY).");
  }
  console.log("== UIA probe ==");
  await runNodeScript("tools/tests/test-uia.js", [String(x), String(y)]);
}

async function runParseProbe(capture) {
  console.log("== Parse probe ==");
  ensureFile(capture, "Provide a capture PNG via --capture=<path>.");
  await runNodeScript("tools/tests/test-parse.js", [capture]);
}

async function runSsimProbe(before, after) {
  console.log("== SSIM probe ==");
  ensureFile(before, "Provide a before.png via --before=<path>.");
  ensureFile(after, "Provide an after.png via --after=<path>.");
  await runNodeScript("tools/tests/test-ssim.js", [before, after]);
}

function ensureFile(filePath, message) {
  if (!fs.existsSync(filePath)) {
    throw new Error(message);
  }
}

function runNodeScript(script, args = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.resolve(script), ...args], {
      stdio: "inherit",
    });
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${path.basename(script)} exited with ${code}`));
      }
    });
  });
}

function printHelp() {
  console.log(`Usage: node tools/tests/smoke-run.mjs [options]

Options:
  --capture=<path>   PNG used for /parse (default: ${DEFAULTS.capture})
  --before=<path>    PNG captured before action (default: ${DEFAULTS.before})
  --after=<path>     PNG captured after action (default: ${DEFAULTS.after})
  --hitX=<number>    X coordinate for UIA hit-test (default: ${DEFAULTS.hitX})
  --hitY=<number>    Y coordinate for UIA hit-test (default: ${DEFAULTS.hitY})
  --help             Show this message

Ensure config.local.json exists before running.
`);
}

