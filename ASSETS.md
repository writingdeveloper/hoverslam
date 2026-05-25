# Free Asset Recommendations

The game ships with **fully procedural visuals + audio** so it works zero-deps.
You can optionally drop in higher-fidelity free assets — the loaders fall back gracefully.

All assets below are CC0 / public-domain / royalty-free (verify license at the source).
Drop downloaded files into `client/public/assets/` and reference them via `/assets/<name>`.

---

## 🌅 HDRI Skybox / Environment (Poly Haven)

Used for realistic lighting reflections on tower/booster, plus optional sky background.
"Pure Sky" variants have no terrain — perfect as a skybox.

| HDRI | Vibe | Direct |
|---|---|---|
| **Industrial Sunset** | sunset over launch site | https://polyhaven.com/a/industrial_sunset_puresky |
| **The Sky Is On Fire** | dramatic twilight | https://polyhaven.com/a/the_sky_is_on_fire |
| **Belfast Sunset** | calm golden hour | https://polyhaven.com/a/belfast_sunset_puresky |

Download the `.hdr` (4K is plenty), save as `client/public/assets/sky.hdr`,
and the game will auto-detect it.

---

## 🚀 3D Models (CC0 / public domain)

The current procedural Mechazilla tower + Super Heavy booster look good. You can upgrade:

| Source | What's there |
|---|---|
| [NASA 3D Resources](https://nasa3d.arc.nasa.gov/models) | Real Falcon / Saturn / SLS / Apollo (public domain, GLB/OBJ) |
| [Open Source 3D Assets](https://www.opensource3dassets.com) | 991+ curated CC0 GLB models |
| [Poly Pizza](https://poly.pizza) | Low-poly CC0 (cars, signs, props for ground details) |
| [Quaternius](https://quaternius.com) | High-quality CC0 packs (sci-fi, industrial) |
| [Kenney.nl](https://kenney.nl) | CC0 game-ready packs (rockets, space) |
| [FetchCFD Falcon Heavy](https://fetchcfd.com/threeDViewGltf/2906) | Specific SpaceX Falcon GLB |

Drop GLB files at `client/public/assets/booster.glb` etc. and load via `tryLoadGLB()`.

---

## 🔊 Sound Effects (CC0 / royalty-free)

The game synthesizes engine rumble, wind, explosion, and catch chimes procedurally
via Web Audio. To swap in higher-quality samples:

| Source | License | Notes |
|---|---|---|
| [Pixabay - rocket sounds](https://pixabay.com/sound-effects/search/rocket/) | Royalty-free, no attribution | Best mainstream choice |
| [Freesound - Sanderboah rocket](https://freesound.org/people/Sanderboah/sounds/803852/) | CC0 | Engineered for game use |
| [Freesound - Jarusca rocket](https://freesound.org/people/Jarusca/sounds/521377/) | CC0 | Small rocket launch |
| [Mixkit rocket SFX](https://mixkit.co/free-sound-effects/rocket/) | Free for commercial | No signup |
| [Uppbeat rocket](https://uppbeat.io/sfx/category/rocket) | Free w/ account | Higher quality |

Suggested files for our game:
- `engine_rumble.mp3` — looping engine roar
- `liftoff.mp3` — short ignition burst
- `explosion.mp3` — failure
- `catch.mp3` — success chime / metallic clang
- `wind.mp3` — ambient wind loop

---

## 🎵 Background Music (optional)

| Source | Style |
|---|---|
| [Kevin MacLeod (incompetech)](https://incompetech.com) | CC-BY, cinematic/ambient |
| [Pixabay music](https://pixabay.com/music) | Royalty-free, ambient electronic suits well |
| [FMA - Public Domain](https://freemusicarchive.org/genre/instrumental/) | PD instrumental |

Suggested mood: ambient, slightly tense — think Interstellar / Mass Effect lobby.

---

## 🅰️ Fonts (for UI polish)

| Source | Notes |
|---|---|
| [Google Fonts](https://fonts.google.com) | All open-licensed |
| Recommended: **JetBrains Mono**, **Space Mono**, **Orbitron** (futuristic) |

---

## Quick start (one HDRI = big visual boost)

```bash
# 1) Download Industrial Sunset HDRI (4K is fine, ~6MB)
curl -L https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/industrial_sunset_puresky_4k.hdr \
  -o client/public/assets/sky.hdr

# 2) Restart Vite — the game auto-detects it on next reload
```

(URL pattern: `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/<res>/<slug>_<res>.hdr`)
