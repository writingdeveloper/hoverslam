/**
 * Sim-style settings panel. ESC toggles. Values persist via localStorage and
 * apply live (no save button). Subscribers receive updates so the camera /
 * sound / HUD react without re-init.
 */
import { t, onLangChange } from "./i18n.js";

export type SettingsValues = {
  fov: number;            // 40..100 deg
  sensitivity: number;    // 0.25..3 multiplier
  volume: number;         // 0..1
  hudHidden: boolean;
};

const DEFAULTS: SettingsValues = {
  fov: 55,
  sensitivity: 1,
  volume: 1,
  hudHidden: false,
};

const STORAGE_KEY = "hoverslam.settings";

function load(): SettingsValues {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULTS, ...parsed };
  } catch {
    return { ...DEFAULTS };
  }
}

function save(v: SettingsValues): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(v)); } catch { /* ignore */ }
}

export type SettingsHandle = {
  values: SettingsValues;
  onChange(fn: (v: SettingsValues) => void): () => void;
  toggle(): void;
  isOpen(): boolean;
};

export function createSettings(): SettingsHandle {
  const values = load();
  const listeners = new Set<(v: SettingsValues) => void>();

  // ── Build modal DOM ──
  const modal = document.createElement("div");
  modal.id = "settings-modal";
  modal.style.cssText = [
    "position:fixed;inset:0;display:none;align-items:center;justify-content:center;",
    "background:rgba(5,8,15,0.7);z-index:40;backdrop-filter:blur(4px);",
    "font-family:ui-monospace,'SF Mono',Menlo,Consolas,monospace;",
  ].join("");
  modal.innerHTML = `
    <div style="
      min-width:360px;max-width:420px;
      background:rgba(10,16,28,0.95);
      border:1px solid #2a3145;border-radius:5px;
      padding:24px 28px;color:#dee4ee;
      pointer-events:auto;
    ">
      <div id="settings-title" style="
        font-size:12px;letter-spacing:4px;color:#80a0c0;
        text-transform:uppercase;margin-bottom:18px;
      "></div>
      <div data-row="fov">
        <label style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
          <span data-label="fov"></span><span data-value="fov" style="color:#ffeb70"></span>
        </label>
        <input type="range" min="40" max="100" step="1" data-input="fov" style="width:100%;">
      </div>
      <div data-row="sensitivity" style="margin-top:14px;">
        <label style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
          <span data-label="sensitivity"></span><span data-value="sensitivity" style="color:#ffeb70"></span>
        </label>
        <input type="range" min="0.25" max="3" step="0.05" data-input="sensitivity" style="width:100%;">
      </div>
      <div data-row="volume" style="margin-top:14px;">
        <label style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
          <span data-label="volume"></span><span data-value="volume" style="color:#ffeb70"></span>
        </label>
        <input type="range" min="0" max="1" step="0.01" data-input="volume" style="width:100%;">
      </div>
      <div data-row="hud" style="margin-top:18px;display:flex;align-items:center;gap:8px;font-size:12px;">
        <input type="checkbox" data-input="hudHidden" id="settings-hud-hidden">
        <label for="settings-hud-hidden" data-label="hudHide"></label>
      </div>
      <div style="display:flex;justify-content:space-between;margin-top:22px;font-size:11px;">
        <button data-action="reset" style="
          background:transparent;border:1px solid #4a5060;color:#bcc4d0;
          padding:5px 12px;border-radius:3px;cursor:pointer;font-family:inherit;
        "></button>
        <button data-action="close" style="
          background:#2a3650;border:1px solid #4a5680;color:#dee4ee;
          padding:5px 14px;border-radius:3px;cursor:pointer;font-family:inherit;
        "></button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const $ = <T extends HTMLElement>(sel: string) => modal.querySelector(sel) as T;

  // Wire i18n labels (rebuilds on lang change)
  const renderLabels = () => {
    $("#settings-title").textContent = t("settings.title");
    ($("[data-label='fov']") as HTMLElement).textContent = t("settings.fov");
    ($("[data-label='sensitivity']") as HTMLElement).textContent = t("settings.sensitivity");
    ($("[data-label='volume']") as HTMLElement).textContent = t("settings.volume");
    ($("[data-label='hudHide']") as HTMLElement).textContent = t("settings.hudHide");
    ($("[data-action='close']") as HTMLElement).textContent = t("settings.close");
    ($("[data-action='reset']") as HTMLElement).textContent = t("settings.reset");
  };
  renderLabels();
  onLangChange(renderLabels);

  // Wire inputs
  const fovIn = $("[data-input='fov']") as HTMLInputElement;
  const sensIn = $("[data-input='sensitivity']") as HTMLInputElement;
  const volIn = $("[data-input='volume']") as HTMLInputElement;
  const hudIn = $("[data-input='hudHidden']") as HTMLInputElement;
  const fovVal = $("[data-value='fov']") as HTMLElement;
  const sensVal = $("[data-value='sensitivity']") as HTMLElement;
  const volVal = $("[data-value='volume']") as HTMLElement;

  const syncToUI = () => {
    fovIn.value = String(values.fov);
    sensIn.value = String(values.sensitivity);
    volIn.value = String(values.volume);
    hudIn.checked = values.hudHidden;
    fovVal.textContent = `${values.fov.toFixed(0)}°`;
    sensVal.textContent = values.sensitivity.toFixed(2);
    volVal.textContent = `${(values.volume * 100).toFixed(0)}%`;
  };
  syncToUI();

  const notify = () => {
    save(values);
    for (const fn of listeners) fn(values);
  };

  fovIn.addEventListener("input", () => {
    values.fov = parseFloat(fovIn.value);
    fovVal.textContent = `${values.fov.toFixed(0)}°`;
    notify();
  });
  sensIn.addEventListener("input", () => {
    values.sensitivity = parseFloat(sensIn.value);
    sensVal.textContent = values.sensitivity.toFixed(2);
    notify();
  });
  volIn.addEventListener("input", () => {
    values.volume = parseFloat(volIn.value);
    volVal.textContent = `${(values.volume * 100).toFixed(0)}%`;
    notify();
  });
  hudIn.addEventListener("change", () => {
    values.hudHidden = hudIn.checked;
    notify();
  });

  // Hide HUD elements via a body class so any HUD/help/stats element fades
  // out without us needing to enumerate them.
  const applyHudHidden = (v: SettingsValues) => {
    document.body.classList.toggle("hud-hidden", v.hudHidden);
  };
  applyHudHidden(values);
  listeners.add(applyHudHidden);

  let open = false;
  const setOpen = (o: boolean) => {
    open = o;
    modal.style.display = o ? "flex" : "none";
  };

  ($("[data-action='close']") as HTMLElement).addEventListener("click", () => setOpen(false));
  ($("[data-action='reset']") as HTMLElement).addEventListener("click", () => {
    Object.assign(values, DEFAULTS);
    syncToUI();
    notify();
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      setOpen(!open);
      e.preventDefault();
    }
  });
  // Click backdrop to close
  modal.addEventListener("click", (e) => {
    if (e.target === modal) setOpen(false);
  });

  return {
    values,
    onChange(fn) {
      listeners.add(fn);
      // Fire immediately so subscriber gets current values
      fn(values);
      return () => listeners.delete(fn);
    },
    toggle() { setOpen(!open); },
    isOpen() { return open; },
  };
}
