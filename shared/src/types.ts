export type PlayerInput = {
  seq: number;
  // Arm control (returning / catching)
  armRotation: number;
  armHeight: number;
  armOpenness: number;
  closeArms: boolean;
  // Pilot control (ascending) — analog -1..1 axes
  pitch: number;
  yaw: number;
  roll: number;
  // Throttle 0..1
  throttle: number;
  // Edge trigger: end ascend phase and begin descent now
  triggerReturn: boolean;
  // Server-side autopilot toggle: when true, server overrides pilot inputs
  autopilotEnabled: boolean;
  // Grid-fin air brake — held during descent to extend fins to high AoA,
  // multiplying drag for fuel-free deceleration (real Super Heavy technique).
  airBrake?: boolean;
  timestamp: number;
};

export type LaunchSiteType = "ground" | "sea";

export type GamePhase =
  | "waiting"
  | "launching"
  | "ascending"
  | "returning"
  | "catching"
  | "result";

export type RoundResult =
  | "perfect"
  | "good"
  | "miss"
  | "explosion"
  | "timeout"
  | null;

export type JoinOptions = {
  name?: string;
};

export type ServerMessage =
  | { type: "boom"; x: number; y: number; z: number; ownerId: string }
  | { type: "catch"; x: number; y: number; z: number; ownerId: string; perfect: boolean }
  | { type: "round_start"; round: number }
  | { type: "round_end"; result: RoundResult; ownerId: string };
