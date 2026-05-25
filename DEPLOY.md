# Deployment

Hoverslam ships as a single Docker container that serves both the
WebSocket game server (Colyseus) and the static SPA on port `2567`.
Any reverse proxy that supports WebSocket upgrades will work in front
of it: Nginx, Caddy, Traefik, Nginx Proxy Manager, Cloudflare Tunnel, etc.

---

## 1. Build & run

```bash
docker compose build
docker compose up -d
docker compose logs -f   # tail to verify
```

Health check:

```bash
curl http://<host>:2567/healthz   # → ok
```

The container serves:

| Path              | Purpose                                  |
|-------------------|------------------------------------------|
| `/`               | The game (SPA)                           |
| `/healthz`        | Liveness probe (returns `ok`)            |
| `/colyseus`       | Colyseus monitor (room/player inspector) |
| WebSocket upgrade | Game traffic — must be proxied through   |

> ⚠️ `/colyseus` has no authentication. If you expose it publicly,
> protect it with basic auth at the proxy layer.

---

## 2. Reverse proxy: WebSocket is mandatory

Colyseus uses WebSockets. The most common deployment mistake is forgetting
to enable WebSocket upgrades on the proxy — the page loads but no rounds
ever start.

### Nginx (minimal)

```nginx
server {
  listen 443 ssl http2;
  server_name hoverslam.example.com;

  ssl_certificate     /etc/letsencrypt/live/hoverslam.example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/hoverslam.example.com/privkey.pem;

  location / {
    proxy_pass http://127.0.0.1:2567;
    proxy_http_version 1.1;
    proxy_set_header Upgrade           $http_upgrade;
    proxy_set_header Connection        "upgrade";
    proxy_set_header Host              $host;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 3600s;
    proxy_send_timeout 3600s;
  }
}
```

### Caddy

Caddy auto-detects WebSocket upgrades — no special config needed:

```caddy
hoverslam.example.com {
  reverse_proxy 127.0.0.1:2567
}
```

### Nginx Proxy Manager (UI)

Create a Proxy Host pointing at `<docker-host>:2567`. On the **Details**
tab, enable **"Websockets Support"**. On the **Advanced** tab, add:

```
proxy_read_timeout 3600s;
proxy_send_timeout 3600s;
```

The long timeouts keep idle WebSocket connections alive.

### Cloudflare Tunnel

```bash
cloudflared tunnel route dns <tunnel-name> hoverslam.example.com
# In ~/.cloudflared/config.yml:
#   ingress:
#     - hostname: hoverslam.example.com
#       service: http://localhost:2567
```

Cloudflare proxies WebSockets transparently.

---

## 3. Environment variables

| Var               | Default              | Purpose                                                               |
|-------------------|----------------------|-----------------------------------------------------------------------|
| `PORT`            | `2567`               | Listen port inside the container                                      |
| `CLIENT_DIST`     | `/app/client-dist`   | Static-file root (overridden inside the image — only change if forking)|
| `VITE_SERVER_URL` | *(auto)*             | Build-time WS endpoint baked into the client                          |

If you want the client to connect to a WebSocket server on a different
host than where the SPA is served from, bake it in at build time:

```bash
VITE_SERVER_URL=wss://api.example.com docker compose build
```

Otherwise the client connects back to the same origin it was served from.

---

## 4. Updating

```bash
git pull
docker compose build
docker compose up -d
```

Image rebuild takes ~2 minutes. The container restarts immediately after.

---

## 5. Resource usage estimate

| Metric              | Value                              |
|---------------------|------------------------------------|
| Image size          | ~180 MB (alpine base)              |
| RAM at idle         | ~80 MB                             |
| RAM per active room | ~5–10 MB                           |
| CPU                 | Minimal until many rooms (≥100 players) |

---

## 6. Verifying multiplayer

After deployment, open the site in two browser tabs. Both tabs should:
1. Show the same round number in the top-left HUD.
2. See each other's towers and boosters in the world.
3. Appear on each other's leaderboards.

If only one tab works or rounds never start, the most likely cause is
WebSocket upgrades being stripped at your proxy. Check the proxy access
log for `101 Switching Protocols` responses.
