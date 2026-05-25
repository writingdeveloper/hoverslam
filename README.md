# Hoverslam

A multiplayer browser game inspired by SpaceX's Mechazilla booster-catch system.
Pilot a Super Heavy booster to space, then catch it on the way back down with
the launch tower's "chopstick" arms — using physics calibrated against
publicly available SpaceX data.

> **Hoverslam** *(n.)* — the suicide-burn landing technique where engines
> ignite at the last possible moment, decelerating exactly enough to hit
> `vy = 0` at touchdown. No hover. No second chances.

[한국어 README ↓](#한국어)

---

## ✨ Features

- **Real physics** — quadratic drag tuned to the Super Heavy's measured
  ~200 m/s belly-flop terminal velocity; suicide-burn algorithm
  (`a = v²/2d`) for retrograde ignition timing.
- **Multiplayer** — Colyseus-based authoritative server. All players share
  rounds, see each other's towers and boosters, and compete on a live
  leaderboard.
- **Two control modes per round** — pilot the rocket on ascent, then switch
  to controlling the tower arms for the catch.
- **Autopilot** — toggleable AI flight controller for both ascent and catch.
- **Procedural visuals + audio** — no asset downloads required to run.
  Optional HDRI / GLB / SFX upgrades documented in [`ASSETS.md`](ASSETS.md).
- **Bilingual UI** — English / Korean, browser-detected, with manual toggle.
- **Physics FAQ** — bundled `/faq.html` page explaining the modelling
  choices, with the same EN/KO toggle.

## 🎮 Controls

| Key | Launch mode | Catch mode |
|---|---|---|
| **WASD** | Rocket attitude | Arm rotation / height |
| **Q/E** | Roll | Open / close arms |
| **Shift / Ctrl** | Engine thrust ± | Retrograde boost |
| **B** | Start return | — |
| **Space** | — | Catch! |
| **P** | Autopilot ON/OFF | |
| **C** | Cycle camera (tower / orbit / chase / rocket / external / wide / world / cinematic / free) | |
| **M** | Mute sound | |

## 🛠️ Local development

Requires **Node 22+** and **npm 10+**.

```bash
git clone https://github.com/<your-user>/hoverslam.git
cd hoverslam
npm install

# Two terminals:
npm run dev:server   # Colyseus server on :2567
npm run dev:client   # Vite dev server on :5173
```

Open <http://localhost:5173>. Open a second tab to test multiplayer.

## 🐳 Production build (Docker)

The server and the built SPA are packaged into a single container that
listens on port `2567` and serves both the WebSocket game and the static
client.

```bash
docker compose build
docker compose up -d

# Health check
curl http://localhost:2567/healthz   # → ok
```

See [`DEPLOY.md`](DEPLOY.md) for a generic deployment guide (works with
Nginx, Caddy, Cloudflare Tunnel, or any reverse proxy that supports
WebSocket upgrades).

## 📦 Project structure

```
hoverslam/
├── shared/   — Types + constants shared between client and server
├── server/   — Colyseus game server + physics simulation
├── client/   — Three.js + Vite SPA
├── Dockerfile, docker-compose.yml — single-container deploy
├── ASSETS.md — optional free-asset upgrades (HDRI, sounds, models)
└── DEPLOY.md — generic production deployment guide
```

## 📚 Tech stack

- **[Colyseus](https://colyseus.io/)** 0.16 — authoritative multiplayer server
- **[Three.js](https://threejs.org/)** 0.171 — WebGL rendering
- **[Vite](https://vitejs.dev/)** 6 — client bundler
- **TypeScript** 5.7 across the whole stack

## 📜 License

MIT — see [`LICENSE`](LICENSE).

Hoverslam is a fan project. *SpaceX*, *Starship*, *Super Heavy*, and
*Mechazilla* are trademarks of Space Exploration Technologies Corp. This
project is not affiliated with, endorsed by, or sponsored by SpaceX.

---

<a id="한국어"></a>

# Hoverslam (한국어)

SpaceX의 메카질라 부스터 캐치 시스템에서 영감을 받은 멀티플레이 브라우저
게임입니다. Super Heavy 부스터를 우주로 발사한 뒤, 발사 타워의 "젓가락"
팔로 다시 잡아내세요 — SpaceX 공개 데이터를 기반으로 보정한 물리 엔진으로.

> **호버슬램(Hoverslam)** — 엔진을 마지막 순간에 점화해 정확히 착륙 지점에서
> `vy = 0`이 되도록 감속하는 SpaceX의 "수어사이드 번" 착륙 기법. 호버링도,
> 재시도도 없습니다.

## ✨ 주요 기능

- **실제 물리** — Super Heavy의 측정된 종단속도(~200 m/s)에 맞춘
  속도제곱 항력 모델, 역추진 점화 타이밍 계산(`a = v²/2d`)
- **멀티플레이** — Colyseus 기반 서버. 모든 플레이어가 라운드를
  공유하고, 다른 플레이어의 타워/부스터를 실시간으로 보며 리더보드에서
  경쟁
- **라운드당 2가지 조작 모드** — 상승 중에는 로켓 조종, 귀환 시에는
  타워 팔 조작
- **오토파일럿** — 상승·캐치 모두 자동화 가능
- **절차적 비주얼 + 사운드** — 별도 에셋 없이 동작. 선택적 HDRI/GLB/SFX
  업그레이드는 [`ASSETS.md`](ASSETS.md) 참고
- **다국어 UI** — 영어/한국어 자동 감지, 수동 전환 가능
- **물리 FAQ** — `/faq.html` 페이지에서 모델링 선택 사항 설명

## 🎮 조작법

| 키 | 발사 모드 | 캐치 모드 |
|---|---|---|
| **WASD** | 로켓 자세 | 팔 회전 / 높이 |
| **Q/E** | 롤 회전 | 팔 열기 / 닫기 |
| **Shift / Ctrl** | 엔진 추력 ± | 역추진 부스트 |
| **B** | 귀환 시작 | — |
| **Space** | — | 캐치! |
| **P** | 오토파일럿 ON/OFF | |
| **C** | 카메라 전환 | |
| **M** | 음소거 | |

## 🛠️ 로컬 개발

**Node 22+**, **npm 10+** 필요.

```bash
git clone https://github.com/<your-user>/hoverslam.git
cd hoverslam
npm install

# 터미널 2개:
npm run dev:server   # :2567에서 Colyseus 서버
npm run dev:client   # :5173에서 Vite 개발 서버
```

<http://localhost:5173>을 여세요. 두 번째 탭을 열면 멀티플레이 테스트
가능.

## 🐳 프로덕션 (Docker)

서버와 빌드된 SPA가 하나의 컨테이너로 패키징되어, 포트 `2567`에서
WebSocket 게임과 정적 클라이언트를 모두 서빙합니다.

```bash
docker compose build
docker compose up -d
curl http://localhost:2567/healthz   # → ok
```

자세한 배포 가이드는 [`DEPLOY.md`](DEPLOY.md) 참고. NGINX, Caddy,
Cloudflare Tunnel 등 WebSocket 업그레이드를 지원하는 어떤 리버스 프록시와도
호환됩니다.

## 📜 라이선스

MIT — [`LICENSE`](LICENSE) 참고.

Hoverslam은 팬 프로젝트입니다. *SpaceX*, *Starship*, *Super Heavy*,
*Mechazilla* 등은 Space Exploration Technologies Corp.의 상표이며, 본
프로젝트는 SpaceX와 어떤 관계도 없습니다.
