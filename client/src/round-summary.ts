/**
 * Flight-end summary overlay. Sim-mode: no points, no leaderboard — just the
 * outcome (perfect / good / RUD / timeout) and rolling session stats.
 * Dismisses automatically when the next flight starts.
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
  outcome: string;
  streak: number;
  totalCatches: number;
  totalPerfect: number;
};

export class RoundSummary {
  private el: HTMLElement;
  private titleEl: HTMLElement;
  private outcomeEl: HTMLElement;
  private statsEl: HTMLElement;
  private countdownEl: HTMLElement;
  private hideTimeout: number | null = null;
  private countdownInterval: number | null = null;
  private resultDurationSec: number;

  constructor(resultDurationSec = 5) {
    this.el = document.getElementById("round-result")!;
    this.titleEl = document.getElementById("rr-title")!;
    this.outcomeEl = document.getElementById("rr-outcome")!;
    this.statsEl = document.getElementById("rr-stats")!;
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

    this.statsEl.innerHTML = [
      t("summary.catches", { n: data.totalCatches }),
      t("summary.perfect", { n: data.totalPerfect }),
      t("summary.streak", { n: data.streak }),
    ].join("<br/>");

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
