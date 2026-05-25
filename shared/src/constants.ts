// ─── Simulation rates ──────────────────────────────────────────
export const TICK_RATE = 60;          // server tick (was 30)
export const STATE_PATCH_RATE = 30;   // client sync (was 20) — smoother high-vel rendering

// ─── World physics (calibrated against SpaceX Super Heavy public data) ────
// Raptor 2 = 230 tf @ SL × 33 = 74.4 MN max thrust
// Fueled mass ≈ 3,675 t; TWR @ liftoff ≈ 2.07 (real ≈ 1.5 with full load)
// Landing burn: 3 inner engines, near-dry mass ≈ 220 t → TWR ≈ 3.2
// Belly-flop terminal velocity (high AoA): ~200 m/s
export const GRAVITY = -9.81;
export const AIR_DRAG = 0.025; // horizontal drag coefficient at SL

// Vertical quadratic drag at sea level: terminal v = sqrt(|g| / k)
// 0.00025 → terminal ≈ 198 m/s
export const DRAG_COEF_VERTICAL = 0.00025;

// ─── Atmospheric model (US Standard Atmosphere approximation) ─────────────
// Density scales exponentially with altitude. Wind and drag both fall to ~0
// in space (Kármán line = 100 km).
export const ATM_SCALE_HEIGHT = 8500; // m (real ≈ 8400m for troposphere/lower)
export const KARMAN_LINE = 100_000;   // m — boundary of space

/** Air density ratio vs sea level. 1.0 at SL → ~0 at 100km. */
export function airDensityRatio(altitudeM: number): number {
  if (altitudeM <= 0) return 1.0;
  if (altitudeM >= KARMAN_LINE) return 0; // vacuum
  // Exponential atmosphere: ρ/ρ₀ = exp(-h / H)
  return Math.exp(-altitudeM / ATM_SCALE_HEIGHT);
}

/** Wind effect ratio — falls to 0 above tropopause (~12km). */
export function windEffectRatio(altitudeM: number): number {
  if (altitudeM <= 0) return 1.0;
  if (altitudeM >= 15_000) return 0; // no wind above stratosphere base
  // Smooth fade: full at SL, half at 5km, none at 15km
  return Math.max(0, 1 - altitudeM / 15_000);
}

// ─── Booster (Super Heavy) ────────────────────────────────────
export const BOOSTER_HEIGHT = 70;
export const BOOSTER_RADIUS = 4.5;
export const BOOSTER_DRY_MASS = 200_000;
// Net engine thrust acceleration during landing burn — 3 inner Raptors near MECO mass.
// Real: 3 × 230tf = 690tf thrust / ~250t mass ≈ 2.76 TWR ≈ 27 m/s² raw, 17 net upward
// Game-tuned slightly higher for arcade response while staying within physical envelope.
export const ENGINE_BURN_ACCEL = 35;
export const ENGINE_IGNITION_ALT = 1200; // suicide-burn evaluation altitude (free fall above)

// ─── Tower (Mechazilla) ───────────────────────────────────────
export const TOWER_HEIGHT = 145;
export const TOWER_BASE = 25;
export const ARM_HEIGHT_MIN = 20;
export const ARM_HEIGHT_MAX = 130;
export const ARM_REACH = 25; // arm length — tip reaches OLM area (matches OLM_OFFSET)
export const ARM_SPACING_MAX = 8; // open
export const ARM_SPACING_MIN = 2; // closed

// ─── OLM (Orbital Launch Mount) ──────────────────────────────
export const OLM_OFFSET = 25; // distance from tower center (east)
export const OLM_HEIGHT = 12;
export const OLM_RADIUS = 12;

// ─── Catch detection (tightened — must be precisely at arm tip) ─
export const CATCH_POSITION_TOLERANCE = 4; // m radial / tangential from arm tip
export const CATCH_HEIGHT_TOLERANCE = 5; // m vertical from arm
export const CATCH_VELOCITY_MAX = 7; // m/s total speed at catch
export const CATCH_TILT_MAX_DEG = 12; // degrees of booster tilt allowed
export const CATCH_ARM_OPENNESS_MAX = 0.3; // arms must be partly closed

// ─── Round timing (seconds) ──────────────────────────────────
export const PHASE_LAUNCH = 3;
export const PHASE_ASCEND_MIN = 5;        // earliest player can trigger return
export const PHASE_ASCEND_MAX = 3600;     // 1h safety only — natural end via return/crash
export const PHASE_RETURN_TIMEOUT = 3600; // 1h safety only — natural end via catch/crash
export const PHASE_RESULT = 5;
export const ASCEND_AUTO_RETURN_VY = -5;  // ascending → returning when vy drops below this
export const RETURN_SPAWN_ALT = 1500;   // legacy fallback if no manual return
export const RETURN_SPAWN_OFFSET = 25;
export const GUIDANCE_ACCEL = 4.5;       // stronger pull-back during descent

// ─── Pilot control (active during ascending) ──────────────────
export const PILOT_PITCH_RATE = 0.7;  // rad/s rotation rate
export const PILOT_YAW_RATE = 0.7;
export const PILOT_ROLL_RATE = 1.4;
export const PILOT_MAX_PITCH = 0.6;   // ~34°
export const PILOT_MAX_YAW = 0.6;
export const ASCENT_MIN_THROTTLE = 0.4;
export const ASCENT_MAX_ALT = 5000;
export const THROTTLE_KEY_RATE = 1.0;  // 0..1 per second when key held

// ─── Realistic thrust profile (calibrated to Super Heavy real data) ───────
// Real Super Heavy:
//   Liftoff TWR ≈ 1.5  → net upward accel ≈ 0.5g = 4.9 m/s²
//   MECO TWR ≈ 3.5    → net upward accel ≈ 2.5g = 24.5 m/s²
//   MECO at T+~155s, velocity ~1500 m/s, altitude ~65 km
// We use a slightly higher base TWR for arcade pacing but stay within physical
// envelope so velocity never exceeds ~2000 m/s.
export const ASCENT_TWR_INITIAL = 1.8;    // T+0 raw TWR
export const ASCENT_TWR_FINAL = 4.0;      // T+MECO raw TWR (fuel depletion)
export const MAX_BURN_TIME = 90;          // seconds of full-throttle fuel (game-tuned, real ~155s)
export const MAX_ACCEL_G = 4.0;           // hard cap at 4g (real rockets throttle to keep <4g)

// Max-Q region — automatic throttle-down through max dynamic pressure altitude
// Real max-Q occurs at ~10-12 km with q ~35-40 kPa, throttle dipped to ~70%
export const MAX_Q_ALT_MIN = 8_000;       // m — start of max-Q region
export const MAX_Q_ALT_MAX = 14_000;      // m — end of max-Q region
export const MAX_Q_THROTTLE_LIMIT = 0.7;  // cap throttle to 70% through max-Q

// Player retrograde during return — physically limited to 3-engine landing burn
// (3 inner Raptors, ~6.8 MN / ~250t dry+reserve mass = ~27 m/s² raw, ~17 net)
export const RETROGRADE_THRUST_MAX = 30;  // m/s² raw at full throttle (was 50 — too high)

// Grid-fin air brake — when extended to high angle of attack, drag multiplies.
// Real Super Heavy: 4 grid fins deflected ~60° during descent provide enough
// deceleration to drop terminal velocity from ~200 m/s to ~120 m/s.
// Fuel-free, only authority is aerodynamic so only active in atmosphere.
export const AIR_BRAKE_DRAG_MULT = 2.6;   // drag coef multiplier while held

// ─── Wind ─────────────────────────────────────────────────────
export const WIND_MIN_SPEED = 0;
export const WIND_MAX_SPEED = 12; // m/s
export const WIND_CHANGE_INTERVAL = 8; // seconds between wind shifts

// ─── Multiplayer ──────────────────────────────────────────────
export const MAX_PLAYERS_PER_ROOM = 8;
export const TOWER_RING_RADIUS = 280; // players placed in a circle around origin

// ─── Networking ───────────────────────────────────────────────
export const ROOM_NAME = "booster_catch";

// ─── Game scoring ─────────────────────────────────────────────
export const SCORE_PERFECT_CATCH = 100;
export const SCORE_GOOD_CATCH = 60;
export const SCORE_STREAK_BONUS = 25; // per consecutive catch
export const PERFECT_POSITION_TOLERANCE = 2;
export const PERFECT_VELOCITY_MAX = 4;
