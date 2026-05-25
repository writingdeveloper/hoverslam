/**
 * Primary Flight Display (PFD): artificial horizon + throttle bar +
 * heading scale + speed/altitude tapes. Drawn on the overlay 2D canvas.
 */
export type PFDData = {
  pitch: number;
  yaw: number;
  roll: number;
  throttle: number;
  altitude: number;
  verticalSpeed: number;
  speed: number;        // m/s
  heading: number;
  gForce?: number;      // multiples of g
  fuel?: number;        // 0..1 — engine fuel remaining
  prevSpeed?: number;   // for internal trend calc
};

// Color semantics (FAA / aviation convention with redundancy):
//   green  = nominal / safe
//   amber  = caution / armed / limit-approach
//   red    = danger / failure / abort
//   cyan   = informational target
const COL_NOMINAL = "#40e080";
const COL_CAUTION = "#ffb040";
const COL_DANGER = "#ff5048";
const COL_INFO = "#80d0e0";
const COL_TEXT = "#e8f0e8";
const COL_DIM = "#90a0a8";

/** Pick V/S color by absolute descent rate vs. catch tolerance (~7 m/s). */
function vsColor(vy: number): string {
  // Ascending or near-zero → safe (green)
  if (vy > -1) return COL_NOMINAL;
  // Mild descent (< 7 m/s = catchable) → green
  if (vy > -7) return COL_NOMINAL;
  // Above catch tolerance but recoverable → amber
  if (vy > -50) return COL_CAUTION;
  // Terminal velocity territory → red
  return COL_DANGER;
}

export class PFD {
  private cx = 0;
  private cy = 0;
  private size = 200;

  layout(_viewportW: number, viewportH: number): void {
    this.cx = 140;
    this.cy = viewportH - 140;
  }

  draw(ctx: CanvasRenderingContext2D, d: PFDData): void {
    const cx = this.cx;
    const cy = this.cy;
    const r = this.size / 2;

    ctx.save();
    // ── Outer frame ──
    ctx.fillStyle = "rgba(5, 10, 20, 0.85)";
    ctx.fillRect(cx - r - 14, cy - r - 14, r * 2 + 28, r * 2 + 28);
    ctx.strokeStyle = "#3a4a60";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - r - 14, cy - r - 14, r * 2 + 28, r * 2 + 28);

    // ── Attitude indicator (artificial horizon) ──
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    // Roll: rotate around center
    ctx.translate(cx, cy);
    ctx.rotate(-d.yaw); // yaw input = side tilt → bank angle

    // Pitch: shift horizon up/down
    const pitchPx = (d.pitch / (Math.PI / 4)) * r * 0.6;
    ctx.translate(0, pitchPx);

    // Sky
    ctx.fillStyle = "#3870c0";
    ctx.fillRect(-r * 3, -r * 3, r * 6, r * 3);
    // Ground
    ctx.fillStyle = "#7a4a20";
    ctx.fillRect(-r * 3, 0, r * 6, r * 3);
    // Horizon line
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 2, 0);
    ctx.lineTo(r * 2, 0);
    ctx.stroke();

    // Pitch ladder lines (±10°, ±20°, ±30°)
    ctx.lineWidth = 1;
    ctx.font = "10px ui-monospace, monospace";
    ctx.textAlign = "right";
    for (const deg of [-30, -20, -10, 10, 20, 30]) {
      const y = -(deg / 45) * r * 0.6;
      const w = Math.abs(deg) === 10 ? 20 : 40;
      ctx.beginPath();
      ctx.moveTo(-w, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(`${Math.abs(deg)}`, -w - 4, y + 4);
    }
    ctx.restore();

    // ── Aircraft symbol (fixed center) ──
    ctx.strokeStyle = "#ffeb70";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 30, cy);
    ctx.lineTo(cx - 8, cy);
    ctx.moveTo(cx + 8, cy);
    ctx.lineTo(cx + 30, cy);
    ctx.moveTo(cx, cy - 4);
    ctx.lineTo(cx, cy + 4);
    ctx.stroke();
    ctx.fillStyle = "#ffeb70";
    ctx.beginPath();
    ctx.arc(cx, cy, 2, 0, Math.PI * 2);
    ctx.fill();

    // ── Bank angle indicator (top arc) ──
    ctx.strokeStyle = "#aaaaaa";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI * 0.75, -Math.PI * 0.25);
    ctx.stroke();
    // Tick marks
    for (const a of [-60, -30, -15, 0, 15, 30, 60]) {
      const ang = (a * Math.PI) / 180 - Math.PI / 2;
      const x1 = cx + Math.cos(ang) * r;
      const y1 = cy + Math.sin(ang) * r;
      const x2 = cx + Math.cos(ang) * (r - 6);
      const y2 = cy + Math.sin(ang) * (r - 6);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    // Bank pointer
    const bankAng = -d.yaw - Math.PI / 2;
    ctx.strokeStyle = "#ffeb70";
    ctx.fillStyle = "#ffeb70";
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(bankAng) * (r - 8), cy + Math.sin(bankAng) * (r - 8));
    ctx.lineTo(
      cx + Math.cos(bankAng - 0.05) * (r - 16),
      cy + Math.sin(bankAng - 0.05) * (r - 16),
    );
    ctx.lineTo(
      cx + Math.cos(bankAng + 0.05) * (r - 16),
      cy + Math.sin(bankAng + 0.05) * (r - 16),
    );
    ctx.closePath();
    ctx.fill();

    // ── Heading tape (bottom strip) ──
    const hdgY = cy + r + 18;
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(cx - r, hdgY - 6, r * 2, 14);
    ctx.strokeStyle = "#aaaa";
    const hdgDeg = ((d.heading * 180) / Math.PI + 720) % 360;
    ctx.fillStyle = "#ffffff";
    ctx.font = "9px ui-monospace, monospace";
    ctx.textAlign = "center";
    for (let off = -30; off <= 30; off += 10) {
      const tick = Math.round(((hdgDeg + off) % 360) / 10) * 10;
      const x = cx + (off / 30) * (r - 8);
      ctx.fillText(String(tick), x, hdgY + 4);
    }
    ctx.strokeStyle = "#ffeb70";
    ctx.beginPath();
    ctx.moveTo(cx, hdgY - 8);
    ctx.lineTo(cx - 4, hdgY - 12);
    ctx.lineTo(cx + 4, hdgY - 12);
    ctx.closePath();
    ctx.stroke();

    // ── Speed tape (left) — larger, dual-unit, tabular ──
    const tapeW = 40;
    const speedTapeX = cx - r - 14 - tapeW - 2;
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(speedTapeX, cy - r, tapeW, r * 2);
    ctx.strokeStyle = "#2a3a4a";
    ctx.strokeRect(speedTapeX + 0.5, cy - r + 0.5, tapeW - 1, r * 2 - 1);
    // Primary: m/s (big)
    ctx.fillStyle = d.speed > 200 ? COL_CAUTION : COL_TEXT;
    ctx.font = "bold 18px ui-monospace, monospace";
    ctx.textAlign = "right";
    ctx.fillText(`${d.speed.toFixed(0)}`, speedTapeX + tapeW - 4, cy + 6);
    // Label
    ctx.font = "9px ui-monospace, monospace";
    ctx.fillStyle = COL_DIM;
    ctx.fillText("M/S", speedTapeX + tapeW - 4, cy - 8);
    // Secondary: km/h
    const kmh = d.speed * 3.6;
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillStyle = kmh > 1000 ? COL_CAUTION : COL_DIM;
    ctx.fillText(`${kmh.toFixed(0)}`, speedTapeX + tapeW - 4, cy + 22);
    ctx.font = "8px ui-monospace, monospace";
    ctx.fillStyle = COL_DIM;
    ctx.fillText("KM/H", speedTapeX + tapeW - 4, cy + 32);

    // ── Altitude tape (right) — larger, with V/S ──
    const altTapeX = cx + r + 14 + 2;
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(altTapeX, cy - r, tapeW, r * 2);
    ctx.strokeStyle = "#2a3a4a";
    ctx.strokeRect(altTapeX + 0.5, cy - r + 0.5, tapeW - 1, r * 2 - 1);
    ctx.fillStyle = COL_TEXT;
    ctx.font = "bold 18px ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText(`${d.altitude.toFixed(0)}`, altTapeX + 4, cy + 6);
    ctx.font = "9px ui-monospace, monospace";
    ctx.fillStyle = COL_DIM;
    ctx.fillText("M", altTapeX + 4, cy - 8);

    // V/S indicator — color-coded by safety bracket
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.fillStyle = vsColor(d.verticalSpeed);
    const vsArrow = d.verticalSpeed > 0.5 ? "▲" : d.verticalSpeed < -0.5 ? "▼" : "■";
    ctx.fillText(
      `${vsArrow} ${Math.abs(d.verticalSpeed).toFixed(0)}`,
      altTapeX + 4,
      cy + 22,
    );
    ctx.font = "8px ui-monospace, monospace";
    ctx.fillStyle = COL_DIM;
    ctx.fillText("V/S", altTapeX + 4, cy + 32);

    // G-force readout (below V/S)
    if (typeof d.gForce === "number") {
      const g = d.gForce;
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.fillStyle =
        Math.abs(g) > 5 ? COL_DANGER : Math.abs(g) > 3 ? COL_CAUTION : COL_INFO;
      ctx.fillText(
        `${g >= 0 ? "+" : ""}${g.toFixed(1)}g`,
        altTapeX + 4,
        cy + 46,
      );
    }

    // ── Throttle bar (vertical, right of altitude tape) ──
    const tx = altTapeX + tapeW + 10;
    const ty = cy - r;
    const tw = 14;
    const th = r * 2;
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(tx, ty, tw, th);
    ctx.strokeStyle = "#2a3a4a";
    ctx.strokeRect(tx + 0.5, ty + 0.5, tw - 1, th - 1);
    // Fill — color follows throttle level (semantic redundancy)
    const fillH = th * d.throttle;
    const fillColor =
      d.throttle > 0.9 ? COL_DANGER : d.throttle > 0.5 ? COL_CAUTION : COL_NOMINAL;
    ctx.fillStyle = fillColor;
    ctx.fillRect(tx + 1, ty + (th - fillH) + 1, tw - 2, fillH - 2);
    // Ticks
    ctx.strokeStyle = COL_DIM;
    ctx.lineWidth = 1;
    for (let f = 0; f <= 4; f++) {
      const y = ty + (f / 4) * th;
      ctx.beginPath();
      ctx.moveTo(tx + tw, y);
      ctx.lineTo(tx + tw + 5, y);
      ctx.stroke();
    }
    // Label
    ctx.fillStyle = COL_TEXT;
    ctx.font = "bold 10px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("THR", tx + tw / 2, ty - 4);
    ctx.fillText(`${(d.throttle * 100).toFixed(0)}%`, tx + tw / 2, ty + th + 14);

    // ── Fuel gauge (vertical, right of throttle) ──
    if (typeof d.fuel === "number") {
      const fx = tx + tw + 18;
      const fty = cy - r;
      const fw = 14;
      const fh = r * 2;
      ctx.fillStyle = "rgba(0,0,0,0.7)";
      ctx.fillRect(fx, fty, fw, fh);
      ctx.strokeStyle = "#2a3a4a";
      ctx.strokeRect(fx + 0.5, fty + 0.5, fw - 1, fh - 1);
      // Fill — color reflects criticality
      const fillF = fh * d.fuel;
      const fuelColor =
        d.fuel < 0.1 ? COL_DANGER : d.fuel < 0.3 ? COL_CAUTION : COL_INFO;
      ctx.fillStyle = fuelColor;
      ctx.fillRect(fx + 1, fty + (fh - fillF) + 1, fw - 2, fillF - 2);
      // Label
      ctx.fillStyle = COL_TEXT;
      ctx.font = "bold 10px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText("FUEL", fx + fw / 2, fty - 4);
      // Percentage with MECO indication
      ctx.fillStyle = d.fuel <= 0 ? COL_DANGER : COL_TEXT;
      ctx.fillText(
        d.fuel <= 0 ? "MECO" : `${(d.fuel * 100).toFixed(0)}%`,
        fx + fw / 2,
        fty + fh + 14,
      );
    }

    ctx.textAlign = "left";
    ctx.restore();
  }
}
