import { getStateCallbacks } from "colyseus.js";
import * as THREE from "three";
import { TICK_RATE } from "@hoverslam/shared";
import type { CameraMode } from "./render/camera.js";
import { initScene, type BoosterPose } from "./scene.js";
import { connect } from "./net.js";
import { InputController } from "./input.js";
import { HUD } from "./hud.js";
import { SoundManager } from "./sound.js";
import { Autopilot } from "./autopilot.js";
import { Overlay } from "./render/overlay.js";
import {
  createRemotePlayerRig,
  type RemotePlayerRig,
} from "./render/remote-rig.js";
import { RoundSummary } from "./round-summary.js";
import { Radar, type RadarTarget } from "./render/radar.js";
import { PFD } from "./render/pfd.js";
import type { LaunchSiteType } from "@hoverslam/shared";
import { t, getLang, setLang, onLangChange, type Lang } from "./i18n.js";
import { createSettings } from "./settings.js";
import { ReplayRecorder } from "./replay.js";

const $ = (id: string) => document.getElementById(id)!;
const appEl = $("app");
const CAMERA_MODES: CameraMode[] = [
  "tower",
  "orbit",
  "chase",
  "rocket",
  "cockpit",
  "external",
  "wide",
  "world",
  "cinematic",
  "free",
];

async function main() {
  const scene = initScene(appEl);
  scene.start();

  const hud = new HUD(
    $("phase"),
    $("timer"),
    $("wind"),
    $("booster"),
    $("stats"),
    $("toast"),
    $("help"),
  );
  // Simple key reference — context-aware; rebuilds on language change
  const renderHelp = () => {
    $("help").innerHTML = [
      `<div style="color:#c8b070"><b>${t("help.launchHeader")}</b></div>`,
      t("help.launchAttitude"),
      t("help.launchRoll"),
      t("help.launchThrust"),
      t("help.launchReturn"),
      "",
      `<div style="color:#80c8a0"><b>${t("help.catchHeader")}</b></div>`,
      t("help.catchArms"),
      t("help.catchOpen"),
      t("help.catchRetro"),
      t("help.catchBrake"),
      t("help.catchSpace"),
      "",
      `<div style="opacity:0.85"><b>${t("help.commonHeader")}</b></div>`,
      t("help.commonAuto"),
      t("help.commonCamSound"),
      t("help.commonRclick"),
    ].join("<br/>");
  };
  renderHelp();

  // ─── Language toggle button ────────────────────────────────────
  const langBtn = document.getElementById("lang-toggle");
  const renderLangBtn = () => {
    if (langBtn) {
      langBtn.textContent = getLang() === "ko" ? "EN" : "한";
      langBtn.title = t("lang.toggle.title");
    }
  };
  renderLangBtn();
  langBtn?.addEventListener("click", () => {
    const next: Lang = getLang() === "ko" ? "en" : "ko";
    setLang(next);
  });

  // FAQ link label is i18n-driven
  const faqLinkEl = document.getElementById("faq-link");
  const renderFaqLink = () => { if (faqLinkEl) faqLinkEl.textContent = t("help.faqLink"); };
  renderFaqLink();

  onLangChange(() => {
    renderHelp();
    renderLangBtn();
    renderFaqLink();
  });

  const input = new InputController();
  const sound = new SoundManager();
  const autopilot = new Autopilot();

  // Settings panel (ESC toggle) — values applied live to camera/sound/HUD
  const settings = createSettings();
  settings.onChange((v) => {
    scene.cameraRig.setFov(v.fov);
    scene.cameraRig.setSensitivity(v.sensitivity);
    sound.setMasterVolume(v.volume);
  });

  // Instant-replay recorder — captures the local booster's pose each frame
  const replay = new ReplayRecorder();
  const overlay = new Overlay(appEl);
  const summary = new RoundSummary(5);
  const radar = new Radar();
  radar.layout(window.innerWidth, window.innerHeight);
  const pfd = new PFD();
  pfd.layout(window.innerWidth, window.innerHeight);
  window.addEventListener("resize", () => {
    radar.layout(window.innerWidth, window.innerHeight);
    pfd.layout(window.innerWidth, window.innerHeight);
  });

  scene.setBoosterPose(null);

  // ─── Keyboard shortcuts (camera / autopilot / sound / debug) ─
  let modeIdx = 0;
  let soundInited = false;
  const onFirstUserGesture = () => {
    if (!soundInited) {
      sound.init();
      soundInited = true;
    }
  };
  window.addEventListener("pointerdown", onFirstUserGesture, { once: true });
  window.addEventListener(
    "keydown",
    (e) => {
      onFirstUserGesture();
      const k = e.key.toLowerCase();
      if (k === "c") {
        modeIdx = (modeIdx + 1) % CAMERA_MODES.length;
        scene.setCameraMode(CAMERA_MODES[modeIdx]!);
        hud.showToast(t("toast.camera", { mode: CAMERA_MODES[modeIdx]!.toUpperCase() }), "#88ddff");
        sound.playTick();
      } else if (k === "b") {
        // Edge trigger handled in InputController; just give visual feedback
        if (lastPhase === "ascending") {
          hud.showToast(t("toast.beginReturn"), "#ffaa44");
        } else {
          hud.showToast(t("toast.bAscendingOnly"), "#888");
        }
        sound.playTick();
      } else if (k === "p") {
        const on = autopilot.toggle();
        hud.showToast(on ? t("toast.autopilotOn") : t("toast.autopilotOff"), on ? "#40ff80" : "#ffaa44");
        sound.playTick();
      } else if (k === "m") {
        const muted = sound.toggleMute();
        hud.showToast(muted ? t("toast.muted") : t("toast.unmuted"), muted ? "#888" : "#40ff80");
      }
    },
    { passive: true },
  );

  // ─── Right-click free look ───────────────────────────────────
  // Suppress the context menu on the canvas and use right-mouse-down/up to
  // toggle OrbitControls. Works regardless of phase or current camera mode.
  appEl.addEventListener("contextmenu", (e) => e.preventDefault());
  appEl.addEventListener("pointerdown", (e) => {
    if (e.button === 2) scene.cameraRig.setRightLook(true);
  });
  const releaseRightLook = (e: PointerEvent) => {
    if (e.button === 2) scene.cameraRig.setRightLook(false);
  };
  appEl.addEventListener("pointerup", releaseRightLook);
  // Releasing outside the canvas (e.g., dragged off-screen) still cancels.
  window.addEventListener("pointerup", releaseRightLook);
  window.addEventListener("blur", () => scene.cameraRig.setRightLook(false));

  // ─── Connect ─────────────────────────────────────────────────
  $("status").textContent = t("status.connecting");
  let room: Awaited<ReturnType<typeof connect>>;
  try {
    room = await connect();
  } catch (err) {
    $("status").textContent = t("status.connectFailed", { error: (err as Error).message });
    console.error(err);
    return;
  }
  $("status").textContent = t("status.room", { roomId: room.roomId, sid: room.sessionId.slice(0, 6) });

  const callbacks = getStateCallbacks(room);

  // ─── State tracking ──────────────────────────────────────────
  const playerNames = new Map<string, string>();
  const playerScores = new Map<string, number>();
  const remoteRigs = new Map<string, RemotePlayerRig>();
  type BoosterInterp = {
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTime: number;
    toTime: number;
    rotation: number;
    rotPitch: number;
    rotYaw: number;
    rotRoll: number;
    enginesOn: boolean;
    status: string;
    vel: { x: number; y: number; z: number };
  };
  const boosterInterp = new Map<string, BoosterInterp>();

  let myTower: { x: number; z: number } | null = null;
  let lastPhase = "";

  callbacks(room.state).players.onAdd((p, sid) => {
    playerNames.set(sid, p.name);
    playerScores.set(sid, p.score);

    if (sid === room.sessionId) {
      myTower = { x: p.towerX, z: p.towerZ };
      scene.setTowerPosition(
        p.towerX,
        p.towerZ,
        p.towerAngle,
        (p.launchSite as LaunchSiteType) || "ground",
      );
      // Score tracking removed for sim mode. Server still computes score; we ignore it.
    } else {
      // ── Create visual rig for remote player ────────────────
      const rig = createRemotePlayerRig(
        p.towerX,
        p.towerZ,
        p.towerAngle,
        (p.launchSite as LaunchSiteType) || "ground",
      );
      rig.attach(scene.scene);
      remoteRigs.set(sid, rig);

      // Subscribe to arm pose changes (for visualization)
      callbacks(p).listen("armRotation", (v: number) => {
        const r = remoteRigs.get(sid);
        if (r) r.tower.setArmRotation(v);
      });
      callbacks(p).listen("armHeight", (v: number) => {
        const r = remoteRigs.get(sid);
        if (r) r.tower.setArmHeight(v);
      });
      callbacks(p).listen("armOpenness", (v: number) => {
        const r = remoteRigs.get(sid);
        if (r) r.tower.setArmOpenness(v);
      });

      callbacks(p).listen("score", (v: number) => {
        playerScores.set(sid, v);
      });
    }
  });

  callbacks(room.state).players.onRemove((_p, sid) => {
    playerNames.delete(sid);
    playerScores.delete(sid);
    const rig = remoteRigs.get(sid);
    if (rig) {
      rig.detach(scene.scene);
      remoteRigs.delete(sid);
    }
  });

  callbacks(room.state).boosters.onAdd((b, sid) => {
    const now = performance.now();
    boosterInterp.set(sid, {
      fromPos: new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z),
      toPos: new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z),
      fromTime: now,
      toTime: now,
      rotation: b.rotation,
      rotPitch: b.rotPitch ?? 0,
      rotYaw: b.rotYaw ?? 0,
      rotRoll: b.rotRoll ?? 0,
      enginesOn: false,
      status: b.status,
      vel: { x: 0, y: 0, z: 0 },
    });

    callbacks(b.pos).onChange(() => {
      const interp = boosterInterp.get(sid);
      if (!interp) return;
      const t = performance.now();
      interp.fromPos.copy(interp.toPos);
      interp.toPos.set(b.pos.x, b.pos.y, b.pos.z);
      interp.fromTime = t;
      interp.toTime = t + 1000 / 20;
    });

    callbacks(b.vel).onChange(() => {
      const interp = boosterInterp.get(sid);
      if (interp) {
        interp.vel.x = b.vel.x;
        interp.vel.y = b.vel.y;
        interp.vel.z = b.vel.z;
      }
    });

    callbacks(b).listen("rotation", (v: number) => {
      const interp = boosterInterp.get(sid);
      if (interp) interp.rotation = v;
    });
    callbacks(b).listen("rotPitch", (v: number) => {
      const interp = boosterInterp.get(sid);
      if (interp) interp.rotPitch = v;
    });
    callbacks(b).listen("rotYaw", (v: number) => {
      const interp = boosterInterp.get(sid);
      if (interp) interp.rotYaw = v;
    });
    callbacks(b).listen("rotRoll", (v: number) => {
      const interp = boosterInterp.get(sid);
      if (interp) interp.rotRoll = v;
    });

    // Stage separation event — Starship visually departs
    callbacks(b).listen("separated", (v: number) => {
      if (v === 1 && sid === room.sessionId) {
        hud.showToast(t("toast.stageSep"), "#80ddff");
        sound.playTick();
      }
    });

    callbacks(b).listen("status", (v: string) => {
      const interp = boosterInterp.get(sid);
      if (!interp) return;
      interp.enginesOn =
        v === "burning" || v === "ignition" || v === "ascending";
      interp.status = v;

      if (sid === room.sessionId) {
        if (v === "perfect") {
          const wp = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z);
          scene.triggerCatchSuccess(wp);
          hud.showToast(t("toast.perfect"), "#80ffff");
          sound.playCatch(true);
          replay.trigger();
        } else if (v === "good") {
          const wp = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z);
          scene.triggerCatchSuccess(wp);
          hud.showToast(t("toast.caught"), "#80ffaa");
          sound.playCatch(false);
          replay.trigger();
        } else if (v === "explosion") {
          const wp = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z);
          scene.triggerExplosion(wp);
          hud.showToast(t("toast.boom"), "#ff5040");
          sound.playExplosion();
          replay.trigger();
        } else if (v === "timeout") {
          const wp = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z);
          scene.triggerExplosion(wp);
          hud.showToast(t("toast.timeout"), "#ff8844");
          sound.playExplosion();
          replay.trigger();
        } else if (v === "ignition") {
          sound.playLiftoff();
        } else if (v === "falling") {
          sound.playSonicBoom();
        }
      }
    });
  });

  callbacks(room.state).boosters.onRemove((_b, sid) => {
    boosterInterp.delete(sid);
    if (sid === room.sessionId) scene.setBoosterPose(null);
  });

  callbacks(room.state).listen("phase", (v: string) => {
    if (v === lastPhase) return;
    const prev = lastPhase;
    lastPhase = v;
    scene.setPhase(v);
    scene.setOLMVenting(v === "launching" || v === "ascending");

    // Input mode follows phase: pilot during ascending, arm otherwise
    input.setMode(v === "ascending" ? "pilot" : "arm");

    if (v === "ascending") {
      hud.showToast(t("toast.pilotRocket"), "#ff88aa");
      scene.setCameraMode("rocket");
      modeIdx = CAMERA_MODES.indexOf("rocket");
    } else if (v === "returning") {
      hud.showToast(t("toast.incoming"), "#44ff88");
      scene.setCameraMode("tower");
      modeIdx = CAMERA_MODES.indexOf("tower");
    } else if (v === "launching") {
      hud.showToast(t("toast.liftoff"), "#ffaa44");
      scene.setCameraMode("tower");
      modeIdx = CAMERA_MODES.indexOf("tower");
      summary.hide();
    } else if (v === "result") {
      // Sim-mode flight summary — no points/leaderboard, just session stats
      const me = room.state.players.get(room.sessionId);
      const myB = room.state.boosters.get(room.sessionId);
      if (me) {
        summary.show({
          outcome: myB?.lastResult || myB?.status || "—",
          streak: me.streak,
          totalCatches: me.totalCatches,
          totalPerfect: me.totalPerfect,
        });
      }
    }
    void prev;
  });

  room.onLeave((code) => {
    $("status").textContent = t("status.disconnected", { code });
  });

  // ─── Main loop ───────────────────────────────────────────────
  const sendIntervalMs = 1000 / TICK_RATE;
  let lastSend = 0;
  let lastFrame = performance.now();
  let lastFrameSpeed = 0;
  let gForceFiltered = 0;
  const tmpVec = new THREE.Vector3();
  const camera = scene.cameraRig.camera;

  // FPS counter — exponential moving average over ~30 frames
  const fpsEl = document.getElementById("fps-counter");
  let fpsSmoothed = 60;
  let fpsLastDisplayed = 0;

  function frame() {
    requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    // FPS — EMA smoothing, throttle DOM writes to ~4 Hz
    if (dt > 0) {
      const instant = 1 / dt;
      fpsSmoothed = fpsSmoothed * 0.93 + instant * 0.07;
      if (fpsEl && now - fpsLastDisplayed > 250) {
        fpsEl.textContent = `${fpsSmoothed.toFixed(0)} fps`;
        fpsLastDisplayed = now;
      }
    }

    // ─── Update input ─────────────────────────────────────────
    input.update(dt);

    let armState = { ...input.armState() };
    let closeArmsThisFrame = false;
    let pilotInsight: ReturnType<Autopilot["compute"]>["insight"] | null = null;
    let autopilotCmd: ReturnType<Autopilot["compute"]>["cmd"] | null = null;

    // ─── Autopilot compute (always; only applied when enabled) ─
    if (myTower) {
      const myInterp = boosterInterp.get(room.sessionId);
      if (
        myInterp &&
        !["perfect", "good", "explosion", "timeout"].includes(myInterp.status)
      ) {
        const bpos = {
          x: myInterp.toPos.x,
          y: myInterp.toPos.y,
          z: myInterp.toPos.z,
        };
        const result = autopilot.compute(
          { pos: bpos, vel: myInterp.vel, rotation: myInterp.rotation },
          myTower.x,
          myTower.z,
          lastPhase,
        );
        pilotInsight = result.insight;
        if (autopilot.enabled) {
          autopilotCmd = result.cmd;
          armState = {
            rotation: result.cmd.armRotation,
            height: result.cmd.armHeight,
            openness: result.cmd.armOpenness,
          };
          closeArmsThisFrame = result.cmd.closeArms;
        }
      }
    }

    scene.setArmPose({
      rotation: armState.rotation,
      height: armState.height,
      openness: armState.openness,
    });

    // ─── Send input to server at 30 Hz ────────────────────────
    if (room && now - lastSend >= sendIntervalMs) {
      lastSend = now;
      // Build base message (autopilot's arm cmd if available, otherwise raw input)
      const baseMsg = autopilot.enabled && autopilotCmd
        ? {
            seq: 0,
            armRotation: autopilotCmd.armRotation,
            armHeight: autopilotCmd.armHeight,
            armOpenness: autopilotCmd.armOpenness,
            closeArms: autopilotCmd.closeArms,
            pitch: 0,
            yaw: 0,
            roll: 0,
            throttle: 1, // ignored by server when autopilotEnabled
            triggerReturn: false, // server handles auto-return
            timestamp: Date.now(),
          }
        : input.buildInputMessage();
      const msg = { ...baseMsg, autopilotEnabled: autopilot.enabled };
      room.send("input", msg);
    }

    // ─── Update REMOTE player boosters (interp + render) ─────
    for (const [sid, rig] of remoteRigs) {
      const interp = boosterInterp.get(sid);
      if (!interp) {
        rig.setBoosterPose(null);
        continue;
      }
      const finalStatuses = ["perfect", "good", "explosion", "timeout"];
      const isVisible = !finalStatuses.includes(interp.status);
      if (!isVisible) {
        rig.setBoosterPose(null);
        continue;
      }
      const sinceUpdate = Math.max(0, (now - interp.fromTime) / 1000);
      const rx = interp.toPos.x + interp.vel.x * sinceUpdate;
      const ry = interp.toPos.y + interp.vel.y * sinceUpdate;
      const rz = interp.toPos.z + interp.vel.z * sinceUpdate;
      const remoteB = room.state?.boosters?.get?.(sid);
      const stacked =
        ["launching", "ignition", "ascending"].includes(interp.status) &&
        remoteB?.separated !== 1;
      rig.setBoosterPose({
        x: rx,
        y: ry,
        z: rz,
        rotation: interp.rotation,
        enginesOn: interp.enginesOn,
        starshipStacked: stacked,
      });
      rig.update(dt);
    }

    // ─── Update booster visual via velocity-based extrapolation ─────
    // At high velocity (>1km/s) plain lerp creates visible jumps between state
    // syncs. Extrapolate from the last known toPos using the latest vel so the
    // rocket moves smoothly through the frames between server packets.
    if (myTower) {
      const myBooster = boosterInterp.get(room.sessionId);
      if (myBooster) {
        const sinceUpdate = Math.max(0, (now - myBooster.fromTime) / 1000);
        const x = myBooster.toPos.x + myBooster.vel.x * sinceUpdate;
        const y = myBooster.toPos.y + myBooster.vel.y * sinceUpdate;
        const z = myBooster.toPos.z + myBooster.vel.z * sinceUpdate;

        const finalStatuses = ["perfect", "good", "explosion", "timeout"];
        const isVisible = !finalStatuses.includes(myBooster.status);
        if (isVisible && y > 0.1) {
          const localBooster = room.state?.boosters?.get?.(room.sessionId);
          const stacked =
            ["launching", "ignition", "ascending"].includes(myBooster.status) &&
            localBooster?.separated !== 1;
          const livePose: BoosterPose = {
            x,
            y,
            z,
            rotation: myBooster.rotation,
            rotPitch: myBooster.rotPitch,
            rotYaw: myBooster.rotYaw,
            rotRoll: myBooster.rotRoll,
            enginesOn: myBooster.enginesOn,
            starshipStacked: stacked,
            rcsX: localBooster?.rcsX ?? 0,
            rcsZ: localBooster?.rcsZ ?? 0,
          };
          // Record live pose for instant replay (ignored while replay is playing)
          replay.capture(livePose);
          // During replay, render the recorded pose instead of the live one
          const replayPose = replay.currentPose();
          scene.setBoosterPose(replayPose ?? livePose);
        } else if (!isVisible) {
          const replayPose = replay.currentPose();
          if (replayPose) scene.setBoosterPose(replayPose);
          else scene.setBoosterPose(null);
        }
      }
    }

    // ─── Continuous sound layers ──────────────────────────────
    const myBoosterState = room.state?.boosters?.get?.(room.sessionId);
    const engineIntensity = myBoosterState?.status === "burning" ? 1
      : myBoosterState?.status === "ascending" ? 0.85
      : myBoosterState?.status === "ignition" ? 0.6
      : 0;
    sound.setEngineIntensity(engineIntensity);
    sound.setWindIntensity(Math.min(1, (room.state?.wind?.speed ?? 0) / 12));

    // ─── HUD update ───────────────────────────────────────────
    const stateReady = !!room.state?.players && !!room.state?.boosters;
    const me = stateReady ? room.state.players.get(room.sessionId) : undefined;
    if (me) {
      const myDx = myBoosterState ? myBoosterState.pos.x - myTower!.x : 0;
      const myDz = myBoosterState ? myBoosterState.pos.z - myTower!.z : 0;
      const myOffset = Math.hypot(myDx, myDz);
      hud.update({
        phase: room.state.phase as any,
        roundNumber: room.state.roundNumber,
        roundTimeLeft: room.state.roundTimeLeft,
        windSpeed: room.state.wind.speed,
        windDirection: room.state.wind.direction,
        boosterAlt: myBoosterState ? myBoosterState.pos.y : 0,
        boosterVel: myBoosterState
          ? Math.hypot(myBoosterState.vel.x, myBoosterState.vel.y, myBoosterState.vel.z)
          : 0,
        apogee: me.apogee,
        offset: myBoosterState ? myOffset : undefined,
        status: myBoosterState?.status,
        myStreak: me.streak,
        myCatches: me.totalCatches,
        myPerfect: me.totalPerfect,
      });
    }

    // ─── Overlay: targeting + telemetry ───────────────────────
    overlay.beginFrame();
    overlay.autopilotBadge(autopilot.enabled, pilotInsight?.status ?? "STANDBY");
    overlay.modeBanner(lastPhase, autopilot.enabled);

    if (myBoosterState && myTower) {
      tmpVec.set(myBoosterState.pos.x, myBoosterState.pos.y, myBoosterState.pos.z);
      const screen = overlay.project(tmpVec, camera);
      if (screen.visible && myBoosterState.pos.y > 0.5) {
        overlay.reticle(
          screen.x,
          screen.y,
          pilotInsight?.locked ?? false,
          pilotInsight?.catchWindowOpen ?? false,
        );

        // Predicted landing marker
        if (pilotInsight && myBoosterState.pos.y > 60) {
          tmpVec.set(pilotInsight.predictedX, 100, pilotInsight.predictedZ);
          const predScreen = overlay.project(tmpVec, camera);
          if (predScreen.visible) {
            overlay.predictionMarker(predScreen.x, predScreen.y, "#ffaa44");
            overlay.trajectoryLine(screen, predScreen, "rgba(255, 170, 68, 0.4)");
          }
        }
      }

      // (apogee/offset/status are shown inline in top-left HUD via hud.update)
    }

    // ─── PFD (Primary Flight Display) ────────────────────────
    if (myBoosterState && me) {
      const heading = Math.atan2(myBoosterState.vel.x, myBoosterState.vel.z);
      const curSpeed = Math.hypot(
        myBoosterState.vel.x,
        myBoosterState.vel.y,
        myBoosterState.vel.z,
      );
      // G-force from speed-change rate (smoothed)
      const gNow = ((curSpeed - lastFrameSpeed) / Math.max(dt, 0.001)) / 9.81;
      gForceFiltered = gForceFiltered * 0.85 + gNow * 0.15;
      lastFrameSpeed = curSpeed;
      pfd.draw(overlay.ctx, {
        pitch: myBoosterState.rotPitch ?? 0,
        yaw: myBoosterState.rotYaw ?? 0,
        roll: myBoosterState.rotRoll ?? 0,
        throttle: input.throttle,
        altitude: myBoosterState.pos.y,
        verticalSpeed: myBoosterState.vel.y,
        speed: curSpeed,
        heading,
        gForce: gForceFiltered,
        fuel: myBoosterState.fuel,
      });
    }

    // ─── Radar ────────────────────────────────────────────────
    if (myTower) {
      const targets: RadarTarget[] = [];
      const center = tmpVec.set(myTower.x, 0, myTower.z);
      // OLM (always visible)
      if (room.state?.players?.get) {
        const p = room.state.players.get(room.sessionId);
        if (p) {
          const olmX = p.towerX + Math.cos(p.towerAngle) * 25;
          const olmZ = p.towerZ + Math.sin(p.towerAngle) * 25;
          targets.push({
            pos: new THREE.Vector3(olmX, 0, olmZ),
            type: "olm",
          });
        }
      }
      // Self booster
      if (myBoosterState) {
        targets.push({
          pos: new THREE.Vector3(
            myBoosterState.pos.x,
            myBoosterState.pos.y,
            myBoosterState.pos.z,
          ),
          type: "self",
        });
      }
      // Other player towers + boosters
      if (room.state?.players) {
        for (const [sid, p] of room.state.players) {
          if (sid === room.sessionId) continue;
          targets.push({
            pos: new THREE.Vector3(p.towerX, 0, p.towerZ),
            type: "tower",
          });
          const rb = room.state.boosters?.get?.(sid);
          if (rb) {
            targets.push({
              pos: new THREE.Vector3(rb.pos.x, rb.pos.y, rb.pos.z),
              type: "remote-booster",
            });
          }
        }
      }
      // Approximate fixed positions for space objects (matches space.ts orbit defaults)
      targets.push({ pos: new THREE.Vector3(0, 700, 900), type: "iss" });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        targets.push({
          pos: new THREE.Vector3(Math.cos(a) * 900, 400, Math.sin(a) * 900),
          type: "satellite",
        });
      }
      radar.draw(overlay.ctx, center, targets, dt);
    }
  }
  requestAnimationFrame(frame);
}

main();
