// =============================================================
// FILE: main/capture.ts
// Purpose: Full-screen capture with DPI-aware coordinates
// =============================================================

import { desktopCapturer, screen } from "electron";
import sharp from "sharp";

export type CaptureResult = {
  screenshot: Buffer;
  screenW: number;
  screenH: number;
  originX: number;
  originY: number;
  appName?: string;
  url?: string;
  scaleFactor: number;
};

export async function captureFullScreen(): Promise<CaptureResult> {
  // Get primary display
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height, x, y } = primaryDisplay.bounds;
  const scaleFactor = primaryDisplay.scaleFactor;

  // Capture desktop
  const sources = await desktopCapturer.getSources({
    types: ["screen"],
    thumbnailSize: {
      width: width * scaleFactor,
      height: height * scaleFactor,
    },
  });

  if (sources.length === 0) {
    throw new Error("No screen sources found");
  }

  const source = sources[0];
  const thumbnail = source.thumbnail;

  // Convert to PNG buffer
  const screenshot = thumbnail.toPNG();

  // Resize if needed for performance (optional CPU mode downscaling)
  const resized = await sharp(screenshot)
    .resize(width, height, { fit: "contain" })
    .png()
    .toBuffer();

  return {
    screenshot: resized,
    screenW: width,
    screenH: height,
    originX: x,
    originY: y,
    scaleFactor,
  };
}

export async function captureROI(
  x: number,
  y: number,
  width: number,
  height: number
): Promise<Buffer> {
  const fullCapture = await captureFullScreen();
  
  // Extract region of interest
  const roi = await sharp(fullCapture.screenshot)
    .extract({ left: x, top: y, width, height })
    .png()
    .toBuffer();

  return roi;
}

// Grid-based change detection (16x9 tiles)
export type TileChange = {
  row: number;
  col: number;
  changed: boolean;
};

let lastCaptureBuffer: Buffer | null = null;
const TILE_ROWS = 9;
const TILE_COLS = 16;

export async function detectChangedTiles(
  currentBuffer: Buffer,
  width: number,
  height: number
): Promise<TileChange[]> {
  const tileW = Math.floor(width / TILE_COLS);
  const tileH = Math.floor(height / TILE_ROWS);
  const changes: TileChange[] = [];

  if (!lastCaptureBuffer) {
    lastCaptureBuffer = currentBuffer;
    for (let row = 0; row < TILE_ROWS; row++) {
      for (let col = 0; col < TILE_COLS; col++) {
        changes.push({ row, col, changed: true });
      }
    }
    return changes;
  }

  const currentSharp = sharp(currentBuffer);
  const previousSharp = sharp(lastCaptureBuffer);

  for (let row = 0; row < TILE_ROWS; row++) {
    for (let col = 0; col < TILE_COLS; col++) {
      const left = col * tileW;
      const top = row * tileH;
      const region = { left, top, width: tileW, height: tileH };

      const [curTile, prevTile] = await Promise.all([
        currentSharp
          .clone()
          .extract(region)
          .ensureAlpha()
          .raw()
          .toBuffer(),
        previousSharp
          .clone()
          .extract(region)
          .ensureAlpha()
          .raw()
          .toBuffer(),
      ]);

      let diffSum = 0;
      for (let i = 0; i < curTile.length; i++) {
        diffSum += Math.abs(curTile[i] - prevTile[i]);
      }

      const avgDiff = diffSum / curTile.length;
      const changed = avgDiff > 8; // empirical threshold
      changes.push({ row, col, changed });
    }
  }

  lastCaptureBuffer = currentBuffer;
  return changes;
}

