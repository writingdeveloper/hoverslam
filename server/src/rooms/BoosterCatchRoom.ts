import { Room, Client } from "colyseus";
import { GameStateSchema, PlayerState } from "../schema/GameState.js";
import { TICK_RATE, MAX_PLAYERS_PER_ROOM } from "@hoverslam/shared";
import type { PlayerInput, JoinOptions } from "@hoverslam/shared";
import { RoundSim } from "../game/round.js";

export class BoosterCatchRoom extends Room<GameStateSchema> {
  override maxClients = MAX_PLAYERS_PER_ROOM;
  private tickHandle?: NodeJS.Timeout;
  private sim!: RoundSim;
  private takenTowerSlots = new Set<number>();

  override onCreate() {
    this.setState(new GameStateSchema());
    this.sim = new RoundSim(this.state);
    console.log(`[Room ${this.roomId}] created`);

    this.onMessage<PlayerInput>("input", (client, input) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      player.lastSeq = input.seq;
      player.armRotation = input.armRotation;
      player.armHeight = input.armHeight;
      player.armOpenness = input.armOpenness;
      player.autoFlag = input.autopilotEnabled ? 1 : 0;
      // Manual pilot inputs only honored when autopilot is OFF
      if (player.autoFlag === 0) {
        player.pitch = input.pitch ?? 0;
        player.yaw = input.yaw ?? 0;
        player.roll = input.roll ?? 0;
        player.throttle = Math.max(0, Math.min(1, input.throttle ?? 1));
      }

      if (input.triggerReturn && player.autoFlag === 0) {
        this.sim.requestReturnFor(client.sessionId);
      }

      if (input.closeArms) {
        this.sim.queueCatchAttempt({
          sessionId: client.sessionId,
          armRotation: input.armRotation,
          armHeight: input.armHeight,
          armOpenness: input.armOpenness,
        });
      }

      // Mirror air-brake state onto this player's booster so physics + remote
      // clients can react.
      const myBooster = this.state.boosters.get(client.sessionId);
      if (myBooster) myBooster.airBrake = input.airBrake ? 1 : 0;
    });

    const tickIntervalMs = 1000 / TICK_RATE;
    this.tickHandle = setInterval(() => {
      this.sim.tick(tickIntervalMs / 1000);
    }, tickIntervalMs);
  }

  override onJoin(client: Client, options: JoinOptions = {}) {
    const name = options.name?.slice(0, 20) ?? `Player_${client.sessionId.slice(0, 4)}`;
    const player = new PlayerState();
    player.name = name;
    this.sim.assignTowerPosition(player, this.takenTowerSlots);
    this.state.players.set(client.sessionId, player);
    console.log(
      `[Room ${this.roomId}] ${client.sessionId} joined as ${name} (tower #${player.towerIndex})`,
    );
  }

  override onLeave(client: Client) {
    const player = this.state.players.get(client.sessionId);
    if (player) this.takenTowerSlots.delete(player.towerIndex);
    this.state.players.delete(client.sessionId);
    this.state.boosters.delete(client.sessionId);
    console.log(`[Room ${this.roomId}] ${client.sessionId} left`);
  }

  override onDispose() {
    if (this.tickHandle) clearInterval(this.tickHandle);
    console.log(`[Room ${this.roomId}] disposed`);
  }
}
