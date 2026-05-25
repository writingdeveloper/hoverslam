/**
 * Minimal i18n. Browser-language detection (ko vs en) with manual override
 * persisted to localStorage. UI elements that need to update on language
 * change subscribe via `onChange`.
 */

export type Lang = "en" | "ko";

const STORAGE_KEY = "hoverslam.lang";

function detectInitialLang(): Lang {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "en" || stored === "ko") return stored;
  const nav = (navigator.language || "en").toLowerCase();
  return nav.startsWith("ko") ? "ko" : "en";
}

let currentLang: Lang = detectInitialLang();
const listeners = new Set<(lang: Lang) => void>();

export function getLang(): Lang {
  return currentLang;
}

export function setLang(lang: Lang): void {
  if (lang === currentLang) return;
  currentLang = lang;
  localStorage.setItem(STORAGE_KEY, lang);
  document.documentElement.lang = lang;
  for (const l of listeners) l(lang);
}

export function onLangChange(fn: (lang: Lang) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

type Dict = Record<string, string>;

const en: Dict = {
  // ── Connection status ──────────────────────────────────────────
  "status.connecting": "Connecting...",
  "status.disconnected": "Disconnected (code {code})",
  "status.connectFailed": "Connection failed: {error}",
  "status.room": "Room {roomId} | you={sid}",

  // ── Phase labels ───────────────────────────────────────────────
  "phase.waiting": "Waiting",
  "phase.launching": "Pre-launch",
  "phase.ascending": "Ascending",
  "phase.returning": "Returning — get ready!",
  "phase.catching": "Catching!",
  "phase.result": "Result",
  "phase.round": "[ Round {n} ] {label}",

  // ── HUD ────────────────────────────────────────────────────────
  "hud.timer.launching": "Launch in {s}s",
  "hud.timer.result": "Next round {s}s",
  "hud.wind": "Wind",
  "hud.alt": "alt {v}m",
  "hud.speed": "speed {v}m/s",
  "hud.apogee": "apogee {v}m",
  "hud.offset": "offset {v}m",
  "hud.score": "<b>{score}</b> pts{streak} <span style=\"opacity:0.6\">| {catches} catches ({perfect} perfect)</span>",
  "hud.streak": " <span style=\"color:#ffaa44\">×{n} streak</span>",

  // ── Help panel (bottom right) ──────────────────────────────────
  "help.launchHeader": "🚀 LAUNCH MODE",
  "help.launchAttitude": "WASD — rocket attitude",
  "help.launchRoll": "Q/E — roll",
  "help.launchThrust": "<b>Shift/Ctrl</b> — engine thrust ±",
  "help.launchReturn": "<b>B</b> — start return",
  "help.catchHeader": "🎯 CATCH MODE",
  "help.catchArms": "WASD — arm rotation / height",
  "help.catchOpen": "Q/E — open/close arms",
  "help.catchRetro": "<b>Shift</b> — retrograde boost",
  "help.catchSpace": "<b>Space</b> — catch!",
  "help.commonHeader": "Common",
  "help.commonAuto": "<b>P</b> autopilot ON/OFF",
  "help.commonCamSound": "<b>C</b> camera · <b>M</b> mute",
  "help.faqLink": "📖 Physics FAQ",

  // ── Toasts ─────────────────────────────────────────────────────
  "toast.beginReturn": "🔄 BEGIN RETURN",
  "toast.bAscendingOnly": "B = only during ascent",
  "toast.autopilotOn": "🤖 AUTO PILOT ON",
  "toast.autopilotOff": "🎮 MANUAL CONTROL",
  "toast.muted": "🔇 MUTED",
  "toast.unmuted": "🔊 SOUND ON",
  "toast.pilotRocket": "PILOT THE ROCKET (WASD)",
  "toast.incoming": "INCOMING — catch with arms",
  "toast.liftoff": "LIFTOFF!",
  "toast.stageSep": "🚀 STAGE SEPARATION — Starship released",
  "toast.perfect": "PERFECT CATCH!",
  "toast.caught": "CAUGHT!",
  "toast.boom": "BOOM!",
  "toast.timeout": "TIMEOUT",
  "toast.camera": "📷 {mode}",

  // ── Overlay (mode banner hints) ────────────────────────────────
  "overlay.autoFlying": "AUTOPILOT — auto-flight engaged",
  "overlay.manualFly": "WASD attitude · Q/E roll · Shift thrust · B return",
  "overlay.autoCatch": "AUTOPILOT — auto-catch engaged",
  "overlay.manualCatch": "WASD arms · Q/E open · Shift retro · SPACE catch!",
  "overlay.ignition": "Engine ignition sequence...",
  "overlay.nextRound": "Preparing next round",

  // ── Round summary ──────────────────────────────────────────────
  "summary.titleEnd": "ROUND END",
  "summary.title": "ROUND {outcome}",
  "summary.gained": "+{n} pts",
  "summary.dash": "—",
  "summary.total": "Total: <b>{n}</b> pts",
  "summary.streak": "Streak: <b>×{n}</b>",
  "summary.catches": "Catches: <b>{n}</b> ({perfect} perfect)",
  "summary.next": "Next round in {s}s",
  "summary.outcome.perfect": "PERFECT CATCH",
  "summary.outcome.good": "CAUGHT",
  "summary.outcome.explosion": "BOOM 💥",
  "summary.outcome.timeout": "TIMEOUT",
  "summary.outcome.miss": "MISSED",
  "summary.outcome.waiting": "WAITING",

  // ── Language toggle ────────────────────────────────────────────
  "lang.toggle.title": "Language / 언어",
};

const ko: Dict = {
  "status.connecting": "연결 중...",
  "status.disconnected": "연결 해제됨 (코드 {code})",
  "status.connectFailed": "연결 실패: {error}",
  "status.room": "Room {roomId} | you={sid}",

  "phase.waiting": "대기 중",
  "phase.launching": "발사 준비",
  "phase.ascending": "상승 중",
  "phase.returning": "귀환 중 - 캐치 준비!",
  "phase.catching": "캐치!",
  "phase.result": "결과",
  "phase.round": "[ Round {n} ] {label}",

  "hud.timer.launching": "발사까지 {s}s",
  "hud.timer.result": "다음 라운드 {s}s",
  "hud.wind": "바람",
  "hud.alt": "고도 {v}m",
  "hud.speed": "속도 {v}m/s",
  "hud.apogee": "정점 {v}m",
  "hud.offset": "거리 {v}m",
  "hud.score": "<b>{score}</b> pts{streak} <span style=\"opacity:0.6\">| {catches}회 캐치 ({perfect} 완벽)</span>",
  "hud.streak": " <span style=\"color:#ffaa44\">×{n} 연속</span>",

  "help.launchHeader": "🚀 발사 모드 (LAUNCH)",
  "help.launchAttitude": "WASD — 로켓 자세",
  "help.launchRoll": "Q/E — 롤 회전",
  "help.launchThrust": "<b>Shift/Ctrl</b> — 엔진 추력 ±",
  "help.launchReturn": "<b>B</b> — 귀환 시작",
  "help.catchHeader": "🎯 귀환 모드 (CATCH)",
  "help.catchArms": "WASD — 팔 회전·높이",
  "help.catchOpen": "Q/E — 팔 열기/닫기",
  "help.catchRetro": "<b>Shift</b> — 역추진 부스트",
  "help.catchSpace": "<b>Space</b> — 캐치!",
  "help.commonHeader": "공통",
  "help.commonAuto": "<b>P</b> 오토파일럿 ON/OFF",
  "help.commonCamSound": "<b>C</b> 카메라 · <b>M</b> 음소거",
  "help.faqLink": "📖 물리 FAQ",

  "toast.beginReturn": "🔄 귀환 시작",
  "toast.bAscendingOnly": "B = 상승 중에만 가능",
  "toast.autopilotOn": "🤖 오토파일럿 ON",
  "toast.autopilotOff": "🎮 수동 조작",
  "toast.muted": "🔇 음소거",
  "toast.unmuted": "🔊 사운드 ON",
  "toast.pilotRocket": "로켓 조종 (WASD)",
  "toast.incoming": "접근 중 — 팔로 캐치",
  "toast.liftoff": "리프트오프!",
  "toast.stageSep": "🚀 단 분리 — Starship 분리됨",
  "toast.perfect": "퍼펙트 캐치!",
  "toast.caught": "캐치!",
  "toast.boom": "폭발!",
  "toast.timeout": "시간 초과",
  "toast.camera": "📷 {mode}",

  "overlay.autoFlying": "AUTOPILOT — 자동 비행 진행",
  "overlay.manualFly": "WASD 자세 · Q/E 롤 · Shift 추력 · B 귀환",
  "overlay.autoCatch": "AUTOPILOT — 자동 캐치 진행",
  "overlay.manualCatch": "WASD 팔 · Q/E 열기 · Shift 역추진 · SPACE 캐치!",
  "overlay.ignition": "엔진 점화 시퀀스 진행 중...",
  "overlay.nextRound": "다음 라운드 준비 중",

  "summary.titleEnd": "ROUND END",
  "summary.title": "ROUND {outcome}",
  "summary.gained": "+{n} pts",
  "summary.dash": "—",
  "summary.total": "총점: <b>{n}</b> pts",
  "summary.streak": "연속: <b>×{n}</b>",
  "summary.catches": "캐치: <b>{n}</b>회 ({perfect} 완벽)",
  "summary.next": "다음 라운드 {s}s",
  "summary.outcome.perfect": "퍼펙트 캐치",
  "summary.outcome.good": "캐치",
  "summary.outcome.explosion": "폭발 💥",
  "summary.outcome.timeout": "시간 초과",
  "summary.outcome.miss": "실패",
  "summary.outcome.waiting": "대기 중",

  "lang.toggle.title": "Language / 언어",
};

const DICTS: Record<Lang, Dict> = { en, ko };

export function t(key: string, vars?: Record<string, string | number>): string {
  const dict = DICTS[currentLang];
  let s = dict[key] ?? en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      s = s.replaceAll(`{${k}}`, String(v));
    }
  }
  return s;
}

document.documentElement.lang = currentLang;
