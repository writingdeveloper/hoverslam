/**
 * Instant-replay system. Records the local booster's pose into a 5-second
 * ring buffer; on a flight-ending event (perfect/good/explosion/timeout)
 * plays the last ~3s back at slow speed with a REPLAY banner. Any key skips.
 *
 * Live state updates from the server keep flowing in the background — we just
 * route a different pose into setBoosterPose() while replay is active.
 */
import type { BoosterPose } from "./scene.js";

type Snapshot = {
  t: number; // performance.now() at capture
  pose: BoosterPose;
};

const REPLAY_DURATION_SEC = 3;     // last N seconds of action
const PLAYBACK_SPEED = 0.4;        // 0.4× real-time = slo-mo
const HISTORY_SEC = 5;             // ring buffer size
const CAPTURE_HZ = 30;

const CAPTURE_INTERVAL_MS = 1000 / CAPTURE_HZ;

export class ReplayRecorder {
  private buffer: Snapshot[] = [];
  private lastCapture = 0;
  private playing = false;
  private playStart = 0;
  private playSegment: Snapshot[] = [];
  private banner: HTMLElement | null = null;
  private boundSkip?: (e: KeyboardEvent) => void;

  constructor() {
    this.ensureBanner();
  }

  /** Append the current pose to the ring buffer. Call from main render loop. */
  capture(pose: BoosterPose | null): void {
    if (!pose || this.playing) return;
    const now = performance.now();
    if (now - this.lastCapture < CAPTURE_INTERVAL_MS) return;
    this.lastCapture = now;
    this.buffer.push({ t: now, pose: { ...pose } });
    // Drop everything older than HISTORY_SEC
    const cutoff = now - HISTORY_SEC * 1000;
    while (this.buffer.length > 0 && this.buffer[0]!.t < cutoff) {
      this.buffer.shift();
    }
  }

  /** Begin replay. Snapshots within REPLAY_DURATION_SEC of `now` are played. */
  trigger(): void {
    if (this.playing) return;
    const now = performance.now();
    const cutoff = now - REPLAY_DURATION_SEC * 1000;
    this.playSegment = this.buffer.filter(s => s.t >= cutoff);
    if (this.playSegment.length < 4) return; // not enough data — skip
    this.playing = true;
    this.playStart = performance.now();
    this.showBanner(true);
    this.boundSkip = () => this.stop();
    window.addEventListener("keydown", this.boundSkip, { once: true });
  }

  /** True while replay is active. */
  isPlaying(): boolean {
    return this.playing;
  }

  /**
   * If a replay is active, returns the pose to render this frame. Otherwise
   * null, in which case callers should use the live pose.
   */
  currentPose(): BoosterPose | null {
    if (!this.playing) return null;
    const elapsed = (performance.now() - this.playStart) * PLAYBACK_SPEED;
    const startT = this.playSegment[0]!.t;
    const targetT = startT + elapsed;
    const lastSnap = this.playSegment[this.playSegment.length - 1]!;
    if (targetT >= lastSnap.t) {
      // End of clip — auto-stop
      this.stop();
      return lastSnap.pose;
    }
    // Find pair to interpolate between
    let i = 0;
    while (i < this.playSegment.length - 1 && this.playSegment[i + 1]!.t < targetT) i++;
    const a = this.playSegment[i]!;
    const b = this.playSegment[i + 1] ?? a;
    const span = Math.max(1, b.t - a.t);
    const f = Math.max(0, Math.min(1, (targetT - a.t) / span));
    return lerpPose(a.pose, b.pose, f);
  }

  /** End replay early (called on key press or natural finish). */
  stop(): void {
    if (!this.playing) return;
    this.playing = false;
    this.showBanner(false);
    if (this.boundSkip) {
      window.removeEventListener("keydown", this.boundSkip);
      this.boundSkip = undefined;
    }
  }

  // ── Banner DOM ────────────────────────────────────────────────
  private ensureBanner(): void {
    if (this.banner) return;
    const el = document.createElement("div");
    el.id = "replay-banner";
    el.style.cssText = [
      "position:fixed;top:25%;left:50%;transform:translateX(-50%);",
      "padding:6px 16px;",
      "background:rgba(150,20,30,0.85);color:#fff;",
      "font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;",
      "font-weight:800;font-size:14px;letter-spacing:6px;",
      "border:1px solid #ff6060;border-radius:2px;",
      "z-index:50;display:none;pointer-events:none;",
      "box-shadow:0 4px 20px rgba(255,40,40,0.4);",
    ].join("");
    el.textContent = "▶ REPLAY";
    document.body.appendChild(el);
    this.banner = el;
  }

  private showBanner(on: boolean): void {
    if (!this.banner) return;
    this.banner.style.display = on ? "block" : "none";
  }
}

function lerpPose(a: BoosterPose, b: BoosterPose, f: number): BoosterPose {
  const L = (x: number, y: number) => x + (y - x) * f;
  return {
    x: L(a.x, b.x),
    y: L(a.y, b.y),
    z: L(a.z, b.z),
    rotation: L(a.rotation, b.rotation),
    rotPitch: L(a.rotPitch ?? 0, b.rotPitch ?? 0),
    rotYaw: L(a.rotYaw ?? 0, b.rotYaw ?? 0),
    rotRoll: L(a.rotRoll ?? 0, b.rotRoll ?? 0),
    enginesOn: a.enginesOn || b.enginesOn,
    starshipStacked: a.starshipStacked || b.starshipStacked,
    rcsX: L(a.rcsX ?? 0, b.rcsX ?? 0),
    rcsZ: L(a.rcsZ ?? 0, b.rcsZ ?? 0),
  };
}
