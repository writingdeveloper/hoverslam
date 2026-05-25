import * as THREE from "three";
import { t } from "../i18n.js";

/**
 * 2D canvas overlay layered on top of the WebGL canvas.
 * Used for targeting reticles, telemetry panels, and pro HUD widgets
 * that need pixel-perfect 2D rendering on top of the 3D scene.
 */
export class Overlay {
  private canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;

  constructor(container: HTMLElement) {
    this.canvas = document.createElement("canvas");
    this.canvas.style.cssText =
      "position:absolute;inset:0;pointer-events:none;z-index:5;";
    container.appendChild(this.canvas);
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas context unavailable");
    this.ctx = ctx;
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = this.w * dpr;
    this.canvas.height = this.h * dpr;
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  beginFrame(): void {
    this.ctx.clearRect(0, 0, this.w, this.h);
  }

  project(point: THREE.Vector3, camera: THREE.Camera): { x: number; y: number; visible: boolean } {
    const v = point.clone().project(camera);
    return {
      x: ((v.x + 1) / 2) * this.w,
      y: ((-v.y + 1) / 2) * this.h,
      visible: v.z > -1 && v.z < 1,
    };
  }

  reticle(
    screenX: number,
    screenY: number,
    locked: boolean,
    catchReady: boolean,
  ): void {
    const ctx = this.ctx;
    const r = catchReady ? 22 : 34;
    const color = catchReady ? "#ff3050" : locked ? "#40ff80" : "#80a0ff";

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;

    // Outer ring (dashed when locked, solid otherwise)
    ctx.setLineDash(locked ? [] : [4, 4]);
    ctx.beginPath();
    ctx.arc(screenX, screenY, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 4 tick marks
    const tick = 8;
    const gap = 4;
    ctx.beginPath();
    ctx.moveTo(screenX - r - gap, screenY);
    ctx.lineTo(screenX - r - gap - tick, screenY);
    ctx.moveTo(screenX + r + gap, screenY);
    ctx.lineTo(screenX + r + gap + tick, screenY);
    ctx.moveTo(screenX, screenY - r - gap);
    ctx.lineTo(screenX, screenY - r - gap - tick);
    ctx.moveTo(screenX, screenY + r + gap);
    ctx.lineTo(screenX, screenY + r + gap + tick);
    ctx.stroke();

    // Center dot
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(screenX, screenY, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Label
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.fillStyle = color;
    if (catchReady) {
      ctx.fillText("⊕ CATCH WINDOW", screenX + r + 14, screenY - 4);
    } else if (locked) {
      ctx.fillText("◉ LOCK", screenX + r + 14, screenY - 4);
    } else {
      ctx.fillText("◇ TRK", screenX + r + 14, screenY - 4);
    }
  }

  predictionMarker(
    screenX: number,
    screenY: number,
    color = "#ffaa44",
  ): void {
    const ctx = this.ctx;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    const s = 9;
    ctx.beginPath();
    ctx.moveTo(screenX - s, screenY);
    ctx.lineTo(screenX + s, screenY);
    ctx.moveTo(screenX, screenY - s);
    ctx.lineTo(screenX, screenY + s);
    ctx.stroke();
    ctx.font = "10px ui-monospace, monospace";
    ctx.fillStyle = color;
    ctx.fillText("predicted", screenX + s + 4, screenY + 3);
  }

  trajectoryLine(
    screenA: { x: number; y: number },
    screenB: { x: number; y: number },
    color: string,
  ): void {
    const ctx = this.ctx;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(screenA.x, screenA.y);
    ctx.lineTo(screenB.x, screenB.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  telemetryPanel(
    x: number,
    y: number,
    title: string,
    lines: Array<{ label: string; value: string; warn?: boolean }>,
    color = "#40ff80",
  ): void {
    const ctx = this.ctx;
    const padX = 10;
    const padY = 8;
    const lineH = 15;
    const titleH = 18;
    const w = 240;
    const h = padY * 2 + titleH + lines.length * lineH;

    ctx.fillStyle = "rgba(5, 20, 12, 0.78)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // Title bar
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, w - 2, titleH);
    ctx.fillStyle = "#000";
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.fillText(title, x + padX, y + 13);

    // Lines
    ctx.font = "11px ui-monospace, monospace";
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      const ly = y + padY + titleH + (i + 1) * lineH - 3;
      ctx.fillStyle = "#90c0a0";
      ctx.fillText(line.label, x + padX, ly);
      ctx.fillStyle = line.warn ? "#ff8060" : "#e0ffe0";
      ctx.textAlign = "right";
      ctx.fillText(line.value, x + w - padX, ly);
      ctx.textAlign = "left";
    }
  }

  bar(
    x: number,
    y: number,
    w: number,
    value: number, // 0..1
    color: string,
    bgColor = "rgba(255,255,255,0.1)",
  ): void {
    const ctx = this.ctx;
    const h = 5;
    ctx.fillStyle = bgColor;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, value)), h);
  }

  autopilotBadge(active: boolean, status: string): void {
    const ctx = this.ctx;
    const cx = this.w / 2;
    const y = 70;
    const text = active ? `⏵ AUTO PILOT — ${status}` : "⏸ MANUAL CONTROL";
    const color = active ? "#40ff80" : "#ffaa44";

    ctx.font = "bold 13px ui-monospace, monospace";
    const tw = ctx.measureText(text).width;
    const padX = 16;
    const padY = 6;

    ctx.fillStyle = active ? "rgba(0, 30, 15, 0.85)" : "rgba(40, 20, 0, 0.85)";
    ctx.fillRect(cx - tw / 2 - padX, y - padY - 12, tw + padX * 2, 12 + padY * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - tw / 2 - padX + 0.5, y - padY - 12 + 0.5, tw + padX * 2 - 1, 12 + padY * 2 - 1);
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(text, cx, y);
    ctx.textAlign = "left";
  }

  /**
   * Big mode banner showing what WASD currently does (top center, below autopilot badge).
   * Helps the player understand context-aware controls at a glance.
   *
   * Modeled after aviation Flight Mode Annunciator (FMA):
   *   ─ Active column shows the current phase
   *   ─ Hint line shows the primary key action
   */
  modeBanner(phase: string, autoEnabled: boolean): void {
    const ctx = this.ctx;
    const cx = this.w / 2;
    const y = 110;

    let icon = "";
    let title = "";
    let hint = "";
    let color = "#ffeb70";
    let bg = "rgba(40, 30, 0, 0.7)";
    let glow = "rgba(255, 235, 112, 0)";

    if (phase === "ascending") {
      icon = "🚀";
      title = "LAUNCH";
      hint = autoEnabled ? t("overlay.autoFlying") : t("overlay.manualFly");
      color = "#ff88aa";
      bg = "rgba(50, 10, 20, 0.88)";
      glow = "rgba(255, 136, 170, 0.35)";
    } else if (phase === "returning" || phase === "catching") {
      icon = "🎯";
      title = "CATCH";
      hint = autoEnabled ? t("overlay.autoCatch") : t("overlay.manualCatch");
      color = "#40ff88";
      bg = "rgba(0, 35, 20, 0.88)";
      glow = "rgba(64, 255, 136, 0.4)";
    } else if (phase === "launching") {
      icon = "🔥";
      title = "LIFTOFF";
      hint = t("overlay.ignition");
      color = "#ffaa44";
      bg = "rgba(40, 25, 0, 0.88)";
      glow = "rgba(255, 170, 68, 0.4)";
    } else if (phase === "result") {
      icon = "📊";
      title = "ROUND END";
      hint = t("overlay.nextRound");
      color = "#aa88ff";
      bg = "rgba(20, 10, 40, 0.88)";
      glow = "rgba(170, 136, 255, 0.25)";
    } else {
      return; // waiting — no banner
    }

    // Pre-measure
    ctx.font = "bold 20px ui-monospace, monospace";
    const titleText = `${icon}  ${title}`;
    const titleW = ctx.measureText(titleText).width;

    ctx.font = "12px ui-monospace, monospace";
    const hintW = ctx.measureText(hint).width;

    const boxW = Math.max(titleW, hintW) + 40;
    const boxH = 58;
    const boxX = cx - boxW / 2;
    const boxY = y - 5;

    // Outer glow halo (subtle, makes the banner pop)
    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = 18;
    ctx.fillStyle = bg;
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.restore();

    // Border
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);

    // Active-marker bar on top (FMA convention — green = engaged)
    ctx.fillStyle = autoEnabled ? "#40ff80" : "#ffb040";
    ctx.fillRect(boxX, boxY, boxW, 2);

    // Title
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.font = "bold 20px ui-monospace, monospace";
    ctx.fillText(titleText, cx, boxY + 28);

    // Hint
    ctx.fillStyle = "#dde8e0";
    ctx.font = "12px ui-monospace, monospace";
    ctx.fillText(hint, cx, boxY + 48);
    ctx.textAlign = "left";
  }
}
