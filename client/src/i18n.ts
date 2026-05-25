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
  "hud.stats": "Catches <b>{catches}</b>&nbsp;·&nbsp;Perfect <b>{perfect}</b>&nbsp;·&nbsp;Streak <b>{streak}</b>",

  // ── Help panel (bottom right) ──────────────────────────────────
  "help.launchHeader": "LAUNCH MODE",
  "help.launchAttitude": "WASD — rocket attitude",
  "help.launchRoll": "Q/E — roll",
  "help.launchThrust": "<b>Shift/Ctrl</b> — engine thrust ±",
  "help.launchReturn": "<b>B</b> — start return",
  "help.catchHeader": "CATCH MODE",
  "help.catchArms": "WASD — arm rotation / height",
  "help.catchOpen": "Q/E — open/close arms",
  "help.catchRetro": "<b>Shift</b> — retrograde boost",
  "help.catchSpace": "<b>Space</b> — catch!",
  "help.catchBrake": "<b>X</b> — grid fin air brake (hold)",
  "help.commonHeader": "Common",
  "help.commonAuto": "<b>P</b> autopilot ON/OFF",
  "help.commonCamSound": "<b>C</b> camera · <b>M</b> mute",
  "help.commonRclick": "<b>RMB</b> — free look (hold)",
  "help.faqLink": "Physics FAQ",

  // ── Toasts ─────────────────────────────────────────────────────
  "toast.beginReturn": "BEGIN RETURN",
  "toast.bAscendingOnly": "B = only during ascent",
  "toast.autopilotOn": "AUTOPILOT ON",
  "toast.autopilotOff": "MANUAL CONTROL",
  "toast.muted": "MUTED",
  "toast.unmuted": "SOUND ON",
  "toast.pilotRocket": "PILOT THE ROCKET (WASD)",
  "toast.incoming": "INCOMING — catch with arms",
  "toast.liftoff": "LIFTOFF",
  "toast.stageSep": "STAGE SEPARATION — Starship released",
  "toast.perfect": "PERFECT CATCH",
  "toast.caught": "CAUGHT",
  "toast.boom": "RUD",
  "toast.timeout": "TIMEOUT",
  "toast.camera": "CAM {mode}",

  // ── Overlay (mode banner hints) ────────────────────────────────
  "overlay.autoFlying": "AUTOPILOT — auto-flight engaged",
  "overlay.manualFly": "WASD attitude · Q/E roll · Shift thrust · B return",
  "overlay.autoCatch": "AUTOPILOT — auto-catch engaged",
  "overlay.manualCatch": "WASD arms · Q/E open · Shift retro · SPACE catch!",
  "overlay.ignition": "Engine ignition sequence...",
  "overlay.nextRound": "Preparing next round",

  // ── Flight summary ─────────────────────────────────────────────
  "summary.titleEnd": "FLIGHT END",
  "summary.title": "FLIGHT {outcome}",
  "summary.dash": "—",
  "summary.catches": "Total catches: <b>{n}</b>",
  "summary.perfect": "Perfect: <b>{n}</b>",
  "summary.streak": "Current streak: <b>{n}</b>",
  "summary.next": "Next flight in {s}s",
  "summary.outcome.perfect": "PERFECT CATCH",
  "summary.outcome.good": "CAUGHT",
  "summary.outcome.explosion": "RUD",
  "summary.outcome.timeout": "TIMEOUT",
  "summary.outcome.miss": "MISSED",
  "summary.outcome.waiting": "WAITING",

  // ── Language toggle ────────────────────────────────────────────
  "lang.toggle.title": "Language / 언어",

  // ── Settings panel ─────────────────────────────────────────────
  "settings.title": "SETTINGS",
  "settings.fov": "Field of View",
  "settings.sensitivity": "Mouse sensitivity",
  "settings.volume": "Volume",
  "settings.hudHide": "Hide HUD",
  "settings.close": "Close (ESC)",
  "settings.reset": "Reset to defaults",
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
  "hud.timer.result": "다음 비행 {s}s",
  "hud.wind": "바람",
  "hud.alt": "고도 {v}m",
  "hud.speed": "속도 {v}m/s",
  "hud.apogee": "정점 {v}m",
  "hud.offset": "거리 {v}m",
  "hud.stats": "캐치 <b>{catches}</b>&nbsp;·&nbsp;완벽 <b>{perfect}</b>&nbsp;·&nbsp;연속 <b>{streak}</b>",

  "help.launchHeader": "발사 모드 (LAUNCH)",
  "help.launchAttitude": "WASD — 로켓 자세",
  "help.launchRoll": "Q/E — 롤 회전",
  "help.launchThrust": "<b>Shift/Ctrl</b> — 엔진 추력 ±",
  "help.launchReturn": "<b>B</b> — 귀환 시작",
  "help.catchHeader": "귀환 모드 (CATCH)",
  "help.catchArms": "WASD — 팔 회전·높이",
  "help.catchOpen": "Q/E — 팔 열기/닫기",
  "help.catchRetro": "<b>Shift</b> — 역추진 부스트",
  "help.catchSpace": "<b>Space</b> — 캐치!",
  "help.catchBrake": "<b>X</b> — 그리드핀 에어브레이크 (홀드)",
  "help.commonHeader": "공통",
  "help.commonAuto": "<b>P</b> 오토파일럿 ON/OFF",
  "help.commonCamSound": "<b>C</b> 카메라 · <b>M</b> 음소거",
  "help.commonRclick": "<b>우클릭</b> — 자유 시점 (홀드)",
  "help.faqLink": "물리 FAQ",

  "toast.beginReturn": "BEGIN RETURN",
  "toast.bAscendingOnly": "B = 상승 중에만 가능",
  "toast.autopilotOn": "AUTOPILOT ON",
  "toast.autopilotOff": "MANUAL CONTROL",
  "toast.muted": "MUTED",
  "toast.unmuted": "SOUND ON",
  "toast.pilotRocket": "로켓 조종 (WASD)",
  "toast.incoming": "접근 중 — 팔로 캐치",
  "toast.liftoff": "LIFTOFF",
  "toast.stageSep": "STAGE SEPARATION — Starship released",
  "toast.perfect": "PERFECT CATCH",
  "toast.caught": "CAUGHT",
  "toast.boom": "RUD",
  "toast.timeout": "TIMEOUT",
  "toast.camera": "CAM {mode}",

  "overlay.autoFlying": "AUTOPILOT — 자동 비행 진행",
  "overlay.manualFly": "WASD 자세 · Q/E 롤 · Shift 추력 · B 귀환",
  "overlay.autoCatch": "AUTOPILOT — 자동 캐치 진행",
  "overlay.manualCatch": "WASD 팔 · Q/E 열기 · Shift 역추진 · SPACE 캐치!",
  "overlay.ignition": "엔진 점화 시퀀스 진행 중...",
  "overlay.nextRound": "다음 비행 준비 중",

  "summary.titleEnd": "FLIGHT END",
  "summary.title": "FLIGHT {outcome}",
  "summary.dash": "—",
  "summary.catches": "총 캐치: <b>{n}</b>",
  "summary.perfect": "퍼펙트: <b>{n}</b>",
  "summary.streak": "현재 연속: <b>{n}</b>",
  "summary.next": "다음 비행 {s}s",
  "summary.outcome.perfect": "퍼펙트 캐치",
  "summary.outcome.good": "캐치",
  "summary.outcome.explosion": "RUD",
  "summary.outcome.timeout": "시간 초과",
  "summary.outcome.miss": "실패",
  "summary.outcome.waiting": "대기 중",

  "lang.toggle.title": "Language / 언어",

  "settings.title": "설정",
  "settings.fov": "시야각 (FOV)",
  "settings.sensitivity": "마우스 감도",
  "settings.volume": "볼륨",
  "settings.hudHide": "HUD 숨김",
  "settings.close": "닫기 (ESC)",
  "settings.reset": "기본값으로 초기화",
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
