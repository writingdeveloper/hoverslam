/**
 * Round-end summary overlay. Shows the outcome (perfect/good/explosion/timeout),
 * score gained, full session stats, mini-leaderboard, and a countdown to the
 * next round. Dismisses automatically when the next round starts.
 */
import { t } from "./i18n.js";

const OUTCOME_KEY: Record<string, { key: string; color: string }> = {
  perfect: { key: "summary.outcome.perfect", color: "#80ffff" },
  good: { key: "summary.outcome.good", color: "#80ffaa" },
  explosion: { key: "summary.outcome.explosion", color: "#ff5040" },
  timeout: { key: "summary.outcome.timeout", color: "#ff8844" },
  miss: { key: "summary.outcome.miss", color: "#ff8844" },
  "": { key: "summary.outcome.waiting", color: "#888" },
};

export type SummaryData = {
  outcome: string; // "perfect" | "good" | "explosion" | "timeout"
  gainedPts: number;
  totalScore: number;
  streak: number;
  totalCatches: number;
  totalPerfect: number;
  leaderboard: Array<{ name: string; score: number; isYou: boolean }>;
};

export class RoundSummary {
  private el: HTMLElement;
  private titleEl: HTMLElement;
  private outcomeEl: HTMLElement;
  private gainedEl: HTMLElement;
  private statsEl: HTMLElement;
  private boardEl: HTMLElement;
  private countdownEl: HTMLElement;
  private hideTimeout: number | null = null;
  private countdownInterval: number | null = null;
  private resultDurationSec: number;

  constructor(resultDurationSec = 5) {
    this.el = document.getElementById("round-result")!;
    this.titleEl = document.getElementById("rr-title")!;
    this.outcomeEl = document.getElementById("rr-outcome")!;
    this.gainedEl = document.getElementById("rr-gained")!;
    this.statsEl = document.getElementById("rr-stats")!;
    this.boardEl = document.getElementById("rr-leaderboard")!;
    this.countdownEl = document.getElementById("rr-countdown")!;
    this.resultDurationSec = resultDurationSec;
    this.el.classList.add("hidden");
  }

  show(data: SummaryData): void {
    const info = OUTCOME_KEY[data.outcome] ?? OUTCOME_KEY[""]!;
    this.titleEl.textContent = data.outcome
      ? t("summary.title", { outcome: data.outcome.toUpperCase() })
      : t("summary.titleEnd");
    this.outcomeEl.textContent = t(info.key);
    this.outcomeEl.style.color = info.color;
    this.outcomeEl.style.textShadow = `0 0 18px ${info.color}80`;

    this.gainedEl.textContent =
      data.gainedPts > 0 ? t("summary.gained", { n: data.gainedPts }) : t("summary.dash");
    this.gainedEl.style.display = data.gainedPts > 0 ? "block" : "none";

    this.statsEl.innerHTML = [
      t("summary.total", { n: data.totalScore }),
      t("summary.streak", { n: data.streak }),
      t("summary.catches", { n: data.totalCatches, perfect: data.totalPerfect }),
    ].join("<br/>");

    const board = data.leaderboard
      .map(
        (l, i) =>
          `<div style="${l.isYou ? "color:#ffeb70" : ""}">${i + 1}. ${l.name} — ${l.score}</div>`,
      )
      .join("");
    this.boardEl.innerHTML = board;

    let secsLeft = this.resultDurationSec;
    this.countdownEl.textContent = t("summary.next", { s: secsLeft });
    if (this.countdownInterval !== null)
      window.clearInterval(this.countdownInterval);
    this.countdownInterval = window.setInterval(() => {
      secsLeft--;
      if (secsLeft >= 0) {
        this.countdownEl.textContent = t("summary.next", { s: secsLeft });
      }
    }, 1000);

    this.el.classList.remove("hidden");

    if (this.hideTimeout !== null) window.clearTimeout(this.hideTimeout);
    this.hideTimeout = window.setTimeout(
      () => this.hide(),
      this.resultDurationSec * 1000 + 300,
    );
  }

  hide(): void {
    this.el.classList.add("hidden");
    if (this.countdownInterval !== null) {
      window.clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
    if (this.hideTimeout !== null) {
      window.clearTimeout(this.hideTimeout);
      this.hideTimeout = null;
    }
  }
}
