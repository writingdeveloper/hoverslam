import type { GamePhase } from "@hoverslam/shared";
import { t } from "./i18n.js";

const PHASE_KEY: Record<GamePhase, string> = {
  waiting: "phase.waiting",
  launching: "phase.launching",
  ascending: "phase.ascending",
  returning: "phase.returning",
  catching: "phase.catching",
  result: "phase.result",
};

const PHASE_COLOR: Record<GamePhase, string> = {
  waiting: "#888",
  launching: "#ffaa44",
  ascending: "#ff8844",
  returning: "#44ff88",
  catching: "#ffff44",
  result: "#aa88ff",
};

export type HudData = {
  phase: GamePhase;
  roundNumber: number;
  roundTimeLeft: number;
  windSpeed: number;
  windDirection: number;
  boosterAlt: number;
  boosterVel: number;
  apogee?: number;
  offset?: number;
  status?: string;
  myScore: number;
  myStreak: number;
  myCatches: number;
  myPerfect: number;
  leaderboard: Array<{ name: string; score: number; isYou: boolean }>;
  toast?: { message: string; color: string };
};

export class HUD {
  private toastTimeout: number | null = null;

  constructor(
    private phaseEl: HTMLElement,
    private timerEl: HTMLElement,
    private windEl: HTMLElement,
    private boosterEl: HTMLElement,
    private scoreEl: HTMLElement,
    private leaderboardEl: HTMLElement,
    private toastEl: HTMLElement,
    // help element is owned by main.ts (it sets the context-aware text)
    _helpEl: HTMLElement,
  ) {
    void _helpEl;
  }

  update(d: HudData): void {
    this.phaseEl.style.color = PHASE_COLOR[d.phase] ?? "#fff";
    const phaseLabel = t(PHASE_KEY[d.phase] ?? "phase.waiting");
    this.phaseEl.textContent = t("phase.round", { n: d.roundNumber, label: phaseLabel });

    // Timer is only meaningful for short auto-progression phases.
    // Ascending/returning are open-ended — show nothing instead of a meaningless huge number.
    if (d.phase === "launching") {
      this.timerEl.textContent = t("hud.timer.launching", { s: d.roundTimeLeft.toFixed(1) });
    } else if (d.phase === "result") {
      this.timerEl.textContent = t("hud.timer.result", { s: d.roundTimeLeft.toFixed(1) });
    } else {
      this.timerEl.textContent = "";
    }

    const windDirDeg = ((d.windDirection * 180) / Math.PI + 360) % 360;
    const arrow = "→↗↑↖←↙↓↘"[Math.round(windDirDeg / 45) % 8] ?? "·";
    this.windEl.innerHTML = `${t("hud.wind")} <span style="font-size:18px">${arrow}</span> ${d.windSpeed.toFixed(1)} m/s`;

    if (d.boosterAlt > 0) {
      const parts = [
        t("hud.alt", { v: d.boosterAlt.toFixed(0) }),
        t("hud.speed", { v: d.boosterVel.toFixed(1) }),
      ];
      if (typeof d.apogee === "number" && d.apogee > 0)
        parts.push(t("hud.apogee", { v: d.apogee.toFixed(0) }));
      if (typeof d.offset === "number")
        parts.push(t("hud.offset", { v: d.offset.toFixed(0) }));
      if (d.status) parts.push(d.status.toUpperCase());
      this.boosterEl.innerHTML = parts.join(" · ");
    } else {
      this.boosterEl.textContent = "";
    }

    const streak = d.myStreak > 0 ? t("hud.streak", { n: d.myStreak }) : "";
    this.scoreEl.innerHTML = t("hud.score", {
      score: d.myScore,
      streak,
      catches: d.myCatches,
      perfect: d.myPerfect,
    });

    const rows = d.leaderboard
      .map(
        (l, i) =>
          `<div style="${l.isYou ? "color:#ffeb70" : ""}">${i + 1}. ${l.name} — ${l.score}</div>`,
      )
      .join("");
    this.leaderboardEl.innerHTML = rows;

    if (d.toast) {
      this.showToast(d.toast.message, d.toast.color);
    }
  }

  showToast(message: string, color = "#fff"): void {
    if (this.toastTimeout !== null) {
      window.clearTimeout(this.toastTimeout);
    }
    this.toastEl.textContent = message;
    this.toastEl.style.color = color;
    this.toastEl.style.opacity = "1";
    this.toastEl.style.transform = "translate(-50%, 0)";
    this.toastTimeout = window.setTimeout(() => {
      this.toastEl.style.opacity = "0";
      this.toastEl.style.transform = "translate(-50%, -10px)";
    }, 1800);
  }
}
