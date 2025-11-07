// =============================================================
// FILE: overlay/pointerController.ts
// Purpose: Pointer overlay controller (persistent vs flash)
// =============================================================

export type PointerMode = "persistent" | "flash";

export type PointerTarget = {
  // parse-space bbox [l,t,r,b]
  bbox: [number, number, number, number];
  parseW: number;
  parseH: number;
  screenW: number;
  screenH: number;
  originX: number; // monitor origin x
  originY: number; // monitor origin y
};

function centerOf(bbox: [number, number, number, number]) {
  const [l, t, r, b] = bbox;
  return { x: (l + r) / 2, y: (t + b) / 2 };
}

export function mapParseToPhysical(pt: { x: number; y: number }, target: PointerTarget) {
  const sx = target.screenW / target.parseW;
  const sy = target.screenH / target.parseH;
  // keep-aspect parse guarantees sx≈sy; we still compute both & use sx for x, sy for y
  return {
    x: Math.round(pt.x * sx + target.originX),
    y: Math.round(pt.y * sy + target.originY),
  };
}

export class PointerController {
  private el: HTMLDivElement;
  private flashTimer: number | null = null;

  constructor(container: HTMLElement) {
    this.el = document.createElement("div");
    this.el.style.position = "fixed";
    this.el.style.zIndex = "2147483647"; // topmost
    this.el.style.pointerEvents = "none"; // click-through
    this.el.style.width = "18px";
    this.el.style.height = "18px";
    this.el.style.border = "2px solid white";
    this.el.style.borderRadius = "50%";
    this.el.style.boxShadow = "0 0 12px rgba(255,255,255,0.6)";
    this.el.style.transform = "translate(-50%, -50%)"; // center on coords
    this.el.style.display = "none";
    container.appendChild(this.el);
  }

  show(mode: PointerMode, target: PointerTarget) {
    const c = centerOf(target.bbox);
    const phys = mapParseToPhysical(c, target);
    // position
    this.el.style.left = `${phys.x}px`;
    this.el.style.top = `${phys.y}px`;
    if (mode === "persistent") {
      this.el.style.display = "block";
      // optional subtle pulse
      this.el.animate(
        [
          { transform: "translate(-50%, -50%) scale(1)", opacity: 0.85 },
          { transform: "translate(-50%, -50%) scale(1.06)", opacity: 1 },
          { transform: "translate(-50%, -50%) scale(1)", opacity: 0.85 },
        ],
        { duration: 1200, iterations: Infinity }
      );
    } else {
      // flash 100–200ms then hide
      this.el.style.display = "block";
      if (this.flashTimer) window.clearTimeout(this.flashTimer);
      this.flashTimer = window.setTimeout(() => this.hide(), 160);
    }
  }

  hide() {
    this.el.style.display = "none";
    this.el.getAnimations().forEach((a) => a.cancel());
  }
}

