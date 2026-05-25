import * as THREE from "three";

export type RadarTarget = {
  pos: THREE.Vector3;
  type: "self" | "tower" | "olm" | "remote-booster" | "iss" | "satellite" | "debris";
  label?: string;
};

const COLORS: Record<RadarTarget["type"], string> = {
  self: "#40ff80",
  tower: "#80c0ff",
  olm: "#ffaa44",
  "remote-booster": "#ff80c0",
  iss: "#ffffff",
  satellite: "#80ffff",
  debris: "#808080",
};

const DOT_SIZE: Record<RadarTarget["type"], number> = {
  self: 4,
  tower: 3,
  olm: 3,
  "remote-booster": 3,
  iss: 4,
  satellite: 2,
  debris: 1.5,
};

/**
 * Top-right circular radar showing nearby objects. Top-down 2D projection
 * centered on the local player's tower, with a rotating sweep line.
 */
export class Radar {
  private cx = 0;
  private cy = 0;
  private radius = 100;
  private rangeMeters = 1500;
  private sweepAngle = 0;
  private viewportW = 0;

  /** Update layout positions when viewport size changes. */
  layout(viewportW: number, viewportH: number): void {
    this.viewportW = viewportW;
    void viewportH;
    this.radius = 80;
    this.cx = viewportW - this.radius - 20;
    this.cy = this.radius + 130; // below score/leaderboard
  }

  setRange(meters: number): void {
    this.rangeMeters = meters;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    center: THREE.Vector3,
    targets: RadarTarget[],
    dt: number,
  ): void {
    if (this.viewportW === 0) return;
    this.sweepAngle += dt * 0.9;
    if (this.sweepAngle > Math.PI * 2) this.sweepAngle -= Math.PI * 2;

    const cx = this.cx;
    const cy = this.cy;
    const r = this.radius;
    const range = this.rangeMeters;
    const scale = r / range;

    // Background
    ctx.fillStyle = "rgba(2, 14, 6, 0.78)";
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.fill();

    // Outer ring
    ctx.strokeStyle = "#206030";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    // Range rings
    ctx.strokeStyle = "#205028";
    ctx.lineWidth = 0.8;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * (i / 4), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Cross hairs
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();

    // Sweep cone (radar sweep)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, this.sweepAngle - 0.3, this.sweepAngle);
    ctx.closePath();
    const sweepGrad = ctx.createRadialGradient(cx, cy, 5, cx, cy, r);
    sweepGrad.addColorStop(0, "rgba(64, 255, 128, 0.4)");
    sweepGrad.addColorStop(1, "rgba(64, 255, 128, 0)");
    ctx.fillStyle = sweepGrad;
    ctx.fill();
    ctx.restore();

    // Plot targets
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    for (const t of targets) {
      const dx = t.pos.x - center.x;
      const dz = t.pos.z - center.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range) continue;

      const sx = cx + dx * scale;
      const sy = cy + dz * scale;
      const size = DOT_SIZE[t.type];
      const color = COLORS[t.type];

      // Altitude glow ring (higher = bigger ring)
      if (t.type === "iss" || t.type === "satellite") {
        ctx.beginPath();
        ctx.arc(sx, sy, size + 3, 0, Math.PI * 2);
        ctx.strokeStyle = color + "80";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx, sy, size, 0, Math.PI * 2);
      ctx.fill();

      // Trail for self
      if (t.type === "self") {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, size + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Range label
    ctx.fillStyle = "#80ffaa";
    ctx.font = "10px ui-monospace, monospace";
    ctx.fillText(`RANGE ${range}m`, cx - r + 4, cy + r + 14);
    ctx.fillText("RADAR", cx + r - 36, cy - r - 4);

    // Compass
    ctx.fillStyle = "#80c0c0";
    ctx.font = "10px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("N", cx, cy - r - 4);
    ctx.fillText("S", cx, cy + r + 14);
    ctx.fillText("W", cx - r - 8, cy + 4);
    ctx.fillText("E", cx + r + 8, cy + 4);
    ctx.textAlign = "left";
  }
}
