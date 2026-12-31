# Lumen Vale · First Light

[English](https://www.google.com/search?q=.%2FREADME.md) | [简体中文](https://www.google.com/search?q=.%2Freadme_zh.md)

An original single-player **HD-2D roguelike survivor RPG** built with a deterministic **Rust/WASM** simulation core, **Three.js** pixel-art rendering, **React 19**, and **Tauri v2** (Web, Desktop, and ARM64 Android).

Explore Firstlight Village and Breeze Trail, bond with 20 elemental spirits, bend run rules with Spirit Awakenings and Build Keystones, break regional bosses with elemental weaknesses, and push into Endless Mode with risk-reward Extraction Beacons.

---

## Highlights & Current Content

- **20 Playable Spirits (18 evolution lines and 2 buddies) & 6 Hostile Species** across **8 Elemental Types** (`Flame`, `Tide`, `Leaf`, `Volt`, `Stone`, `Wind`, `Frost`, `Light`).
- **Dual-Layer Roguelike Build Transformation**:
  - **40 Spirit Awakenings**: Every spirit has 2 mutually exclusive Awakening branches (Tier 1 & Tier 2) that reshape its combat loop.
  - **6 Build Keystones**: Rule-bending pacts (`Lone Mastery`, `Reaction Overload`, `Gale Relay`, `Aegis Pact`, `Domain Swarm`, `Shatter Execution`) with high-impact bonuses, explicit trade-offs, and unlockable Overload effects.
- **Deep Combat & Buildcraft**:
  - **18 Active Skills** and **12 Passive Skills** (with Super Evolutions), **34 Relics** (Common, Rare, Legendary, and Cursed) across **6 Relic Sets** (2-piece & 4-piece bonuses), and **6 Team Synergies**.
  - **Tactical Terrain & Dynamic POIs**: Terrain synergies on Breeze Trail plus `ShardCluster`, `CursedObelisk`, `BountyTarget`, and `PactShrine` encounters.
  - **In-Run Banish & Post-Run Damage Recap**: Prune unwanted upgrades mid-run and inspect per-source damage attribution afterward.
- **3 Threat Tiers & Endless Extraction**:
  - Progress through **Breeze Meadow**, **Twilight Rift**, and **Starfall Abyss** with escalating affixes, surges, phenomena, and rewards.
  - After defeating the 08:00 regional boss, continue into **Endless Mode** and hold **Extraction Beacons** for escalating Lumen Shard multipliers—or cash out safely before the swarm overwhelms you.
- **Town Meta-Progression**:
  - Hatch collected eggs in the **Sanctuary**; duplicates convert into spirit cores and Lumen Shards.
  - Evolve spirits across 3 stages, raise star ranks, and train across **3 Mastery Paths** (`Echo`, `Guard`, `Relay`) with free switching once learned.
  - **10 Permanent Meta Upgrades**, **9 Guided Quests**, and **16 Long-Term Milestones**.
- **HD-2D Visuals, Audio & Offline Support**:
  - Three.js 0.180 renderer with custom shaders, 29 pre-rendered HD-2D tiles, 78 pixel-art creature sprites, packed HD combat VFX sprite sheets, day/night lighting, bloom, and tilt-shift.
  - Built-in **Combat Effects** preview studio for inspecting and benchmarking skill VFX.
  - Procedural Web Audio SFX, original instrumental soundtrack, and PWA Service Worker offline caching.

---

## Gameplay & Controls

The game defaults to **Simplified Chinese**. To switch languages, open the top-right menu, choose **设置 (Settings)**, and select **English**. Language and visual preferences persist locally.

1. **Start in Town**: Enter **Ember Lab** to the north, talk to **Professor Aster**, and choose your starter spirit.
2. **Enter the Wild**: Pick a threat tier and head into **Breeze Trail**. Spirits attack automatically while you weave through hordes, trigger terrain/POI events, and draft skills, relics, Awakenings, and Keystones.
3. **Break & Extract**: Each of the first twelve 40-second waves awards deployed spirits 1 practice point. At **08:00**, break the regional boss's shield using its elemental weakness. Defeat still keeps your earned rewards; victory unlocks **Endless Mode** (with **Extraction Beacons**) or lets you return to Professor Aster with the Wind Crest for a one-time **60 Shards** reward.

| Input | Controls |
| --- | --- |
| **Keyboard** | `WASD` / Arrow keys to move · `Space` to dash · `Q` to swap spirit · `E` / `Enter` to interact or fire full Resonance · `Esc` for menu |
| **Touch** | On-screen directional pad and action buttons; tap menus and draft cards directly |
| **Gamepad** | Left stick to move · D-pad for menus · `A` confirm / dash · `B` back · Town: `X` depart, `Y` Sanctuary, `LB`/`RB` threat tier · Combat: `LB`/`RB` swap spirit, `Y` fire Resonance |

- **Saves (Schema v9)**: Auto-resume, 3 manual slots, and portable `.sav` import/export under **Save & load**, backed by IndexedDB on web and native filesystem on Tauri. Automatic schema migration (v1–v9) and checksum verification protect against corruption. Export your `.sav` file before clearing browser data or uninstalling a differently signed Android build.
- **Settings**: Configure render quality, VFX presets, audio levels, fullscreen, language, tutorials, or time of day.

---

## Build from Source

### Prerequisites

- **Node.js 24** & **pnpm 10.28**
- **Rust (stable)** with `wasm32-unknown-unknown` target
- **wasm-bindgen-cli 0.2.105**
- Optional (for VFX atlas packing / CI scripts): `python3-pil` and `webp`

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.105 --locked
pnpm install --frozen-lockfile
pnpm dev:web
```

Open `http://localhost:3000` in a WebGL 2 browser. Run `pnpm wasm` whenever you want to rebuild the Rust/WASM bindings standalone.

### Production & Offline Preview

```sh
pnpm build
pnpm exec vite preview apps/web --port 3000
```

Serve `apps/web/dist` at the origin root over HTTPS or `localhost`. `offline.mjs` generates the Service Worker manifest so the build caches for offline play after the first load.

---

## Testing & Verification

```sh
# Full unit, simulation, WASM, audio, VFX, move, expedition & journey test suite
pnpm test

# Standalone data validation & balance / horde simulations
cargo run -p game-tools -- validate
cargo run --release -p game-tools -- simulate 10000
cargo run --release -p game-tools -- hordes

# Multi-run progression verification (after pnpm wasm)
node test-progression.mjs

# Headless Chromium smoke tests (with dev/preview server running on port 3000)
CHROME=/usr/bin/chromium node smoke.mjs
CHROME=/usr/bin/chromium node smoke-expedition.mjs
CHROME=/usr/bin/chromium node smoke-vfx.mjs
```

Set `VALE_URL` to override the target local URL (with a trailing slash) when running smoke scripts.

---

## Desktop & Android (Tauri v2)

Follow the [Tauri v2 prerequisites](https://www.google.com/search?q=https%3A%2F%2Fv2.tauri.app%2Fstart%2Fprerequisites%2F) for your platform. Android builds require the Android SDK, NDK, Java 17, and `aarch64-linux-android` Rust target (`ANDROID_HOME` and `NDK_HOME` set). Run all commands from the repository root:

```sh
# Android
pnpm android:init
pnpm tauri android dev
pnpm tauri android build --ci --apk --debug --target aarch64

# Desktop
pnpm tauri build
```

`pnpm android:init` patches the generated Android project (`apps/tauri/android.mjs`) for immersive landscape mode.

---

## Architecture

| Path | Responsibility |
| --- | --- |
| `crates/game-core` | Deterministic, seeded Rust simulation: movement, hordes (`horde.rs`), encounter director (`director.rs`), terrain/POIs & Extraction Beacons (`poi.rs`), 32 Awakenings & 6 Keystones (`awaken.rs`, `keystone.rs`), Banish & damage recap (`recap.rs`), combat move projections (`moves.rs`), meta progression (`meta.rs`), 16 milestones (`milestones.rs`), and save schema v1–v9 migrations (`save.rs`). |
| `crates/game-wasm` | WebAssembly bridge exporting typed commands and HUD/frame snapshots to the web client. |
| `crates/game-tools` | CLI validator for `vale.json` integrity, 10,000-run Monte Carlo combat simulator, and horde density profiler. |
| `content/data/vale.json` | Canonical data for maps, dialogue, 16 spirits, 6 foes, 8 types, 20 moves, 18 active skills, 12 passive skills, 34 relics, 6 relic sets, 6 synergies, 32 awakenings, 6 keystones, 10 meta upgrades, 3 threat tiers, and 9 quests. **Array indexes serve as save IDs—append new entries or add a save migration rather than reordering.** |
| `apps/web` | React 19 UI (`Expedition.tsx`, `Training.tsx`, `Journey.tsx`, `CombatEffects.tsx`), Three.js 0.180 HD-2D renderer (`world.ts`, `sceneShaders.ts`, `moveRenderer.ts`, `art.ts`), Web Audio (`sfx.ts`, `music.ts`), i18n (`i18n.ts`), and IndexedDB save persistence. |
| `apps/tauri` | Tauri v2 wrapper (`io.fanfront.lumenvale`, v0.1.1) bundling the web build with native filesystem saves and haptics for Desktop and Android. |

---

## CI/CD & Android APK Releases

GitHub Actions (`.github/workflows/build.yml`) runs `pnpm test`, `pnpm build`, and builds an ARM64 Android APK on every branch push and tag:

- **Push to `main`**: Automatically signs and publishes a prerelease ARM64 APK (`v<version>-main.<run>-<sha>`) with a `.sha256` checksum to [GitHub Releases](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2FFanFront%2FPokeRpg%2Freleases).
- **Push a `v*` tag** (e.g., `git tag v0.1.1 && git push origin v0.1.1`): Publishes a tagged release (tags containing `-` are marked as prereleases; existing tags are never overwritten).
- **Other branches**: Uploads web assets (`lumen-vale-web`) and a debug ARM64 APK as workflow artifacts.

To keep a consistent signing key across updates, configure all four repository Actions secrets:

| Secret | Description |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded Android signing keystore |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Signing key alias |
| `ANDROID_KEY_PASSWORD` | Signing key password |

If all four secrets are omitted, CI generates a temporary signing key and marks the release as a **prerelease** (updating from a differently signed APK requires exporting your save and uninstalling the old build first).
