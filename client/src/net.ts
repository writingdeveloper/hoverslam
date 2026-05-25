import { Client, type Room } from "colyseus.js";
import { ROOM_NAME, type JoinOptions } from "@hoverslam/shared";

const NAME_KEY = "booster.playerName";

function getOrCreateName(): string {
  let name = localStorage.getItem(NAME_KEY);
  if (!name) {
    name = `Player_${Math.floor(Math.random() * 9000) + 1000}`;
    localStorage.setItem(NAME_KEY, name);
  }
  return name;
}

function getEndpoint(): string {
  // Explicit override via build-time env
  const envUrl = import.meta.env.VITE_SERVER_URL;
  if (envUrl) return envUrl;

  // Production: same origin (single-container deploy where server serves the SPA)
  if (import.meta.env.PROD) {
    const proto = location.protocol === "https:" ? "wss" : "ws";
    return `${proto}://${location.host}`;
  }

  // Dev: hardcoded :2567 since Vite runs on :5173
  const proto = location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${location.hostname}:2567`;
}

export async function connect(endpoint?: string): Promise<Room> {
  const url = endpoint ?? getEndpoint();
  const client = new Client(url);
  const options: JoinOptions = { name: getOrCreateName() };
  return client.joinOrCreate(ROOM_NAME, options);
}
