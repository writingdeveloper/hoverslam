import { Schema, MapSchema, type } from "@colyseus/schema";

export class Vec3 extends Schema {
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") z = 0;
}

export class PlayerState extends Schema {
  @type("string") name = "";
  @type("number") score = 0;
  @type("number") streak = 0;
  @type("number") lastScoreGained = 0;
  @type("number") totalCatches = 0;
  @type("number") totalPerfect = 0;

  // Tower placement (assigned on join)
  @type("number") towerIndex = 0;
  @type("number") towerX = 0;
  @type("number") towerZ = 0;
  @type("number") towerAngle = 0;

  // Launch site type ("ground" | "sea")
  @type("string") launchSite = "ground";

  // Last known arm state (server echoes input for reconciliation)
  @type("number") armRotation = 0;
  @type("number") armHeight = 0.5;
  @type("number") armOpenness = 1;

  // Pilot input (during ascending) — analog -1..1
  @type("number") pitch = 0;
  @type("number") yaw = 0;
  @type("number") roll = 0;
  @type("number") throttle = 1;
  // Server-side autopilot flag (0=off, 1=on)
  @type("number") autoFlag = 0;

  @type("number") lastSeq = 0;
  @type("number") apogee = 0;
}

export class BoosterState extends Schema {
  @type("string") ownerId = "";
  @type(Vec3) pos = new Vec3();
  @type(Vec3) vel = new Vec3();
  // Fuel remaining as a fraction (1.0 = full, 0 = MECO). Modeled after Super
  // Heavy: ~155s of full-throttle burn (MAX_BURN_TIME in shared/constants).
  @type("number") fuel = 1;
  // Burn elapsed seconds — used to compute realistic variable TWR (1.5→3.5)
  @type("number") burnElapsed = 0;
  // Stage separation flag — 0 = stacked, 1 = Starship has separated and flown off
  @type("number") separated = 0;
  // RCS (cold-gas thruster) firing — lateral acceleration applied this tick.
  // Used by client to render side-puff particle effects in the correct direction.
  @type("number") rcsX = 0;
  @type("number") rcsZ = 0;
  // Air brake (grid fins extended) — 0 = stowed, 1 = deployed. Reflects this
  // booster's player's X-key state so other clients can render fin deflection.
  @type("number") airBrake = 0;
  @type("number") rotation = 0; // legacy axial spin (kept for catch checks)
  // Full attitude (radians, applied to mesh in XYZ order)
  @type("number") rotPitch = 0; // around X — forward/back tilt
  @type("number") rotYaw = 0;   // around Z — side tilt
  @type("number") rotRoll = 0;  // around Y — axial spin
  @type("string") status = "idle";
  @type("string") lastResult = "";
}

export class WindState extends Schema {
  @type("number") speed = 0;
  @type("number") direction = 0;
}

export class GameStateSchema extends Schema {
  @type("string") phase = "waiting";
  @type("number") roundNumber = 0;
  @type("number") roundTimeLeft = 0;
  @type(WindState) wind = new WindState();
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type({ map: BoosterState }) boosters = new MapSchema<BoosterState>();
}
