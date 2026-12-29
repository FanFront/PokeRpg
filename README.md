# Lumen Vale · First Light

An original single-player, HD-2D monster RPG demo. Explore Firstlight Village and Breeze Trail, bind spirits and bring the Wind Crest back to Professor Aster.

## 微光谷 · 初遇

游戏默认使用简体中文。点击右上角菜单，进入「设置」可切换中文或英文，选择会保存在当前设备上。进入北面的红顶研究所领取伙伴，向东走到微风小径，在草丛里收服精灵，再过桥挑战罗文。战斗中点选招式即可出招，按钮显示属性、剩余次数和克制倍率。共鸣值满后可先选「共鸣」再选招式。左侧的 1× / 2× 按钮可以调整演出速度。

本次更新兼容旧存档。若安卓测试版签名不同，请先在旧版的「存档与读档」中导出存档，确认文件已保存后再卸载旧版。

## Play

The default language is Simplified Chinese. Open the top-right menu, choose 设置 (Settings), then select English. Your preference persists locally.

Use a recent WebGL 2 browser. Walk north through the red lab door, approach Aster and press **E**. Pick a starter, walk south out of the lab and follow the road east. Explore the grass or meet Mistral in the northwest. Use an orb from the Bag during a wild battle. Take two spirits across the bridge to challenge Rowan. Aster restores health, PP, orbs and tonics.

- **Keyboard** — WASD or arrows, E / Enter to interact, Escape to open or close a menu.
- **Touch** — directional pad and A, tap menus and battle commands.
- **Gamepad** — standard directional buttons / left stick, A to confirm and B to go back.
- **Progress** — auto-resume, three manual slots and portable .sav files under Save & load. Manual saves and imports replace their destination. A checksum detects accidental damage. Export before clearing site data.
- **Settings** — select quality, toggle audio, enter fullscreen or change time to find night spirits. The first gesture starts the original instrumental loop.

## Build from source

Install Node 24, pnpm 10.28, stable Rust and the matching wasm-bindgen CLI.

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.105 --locked
pnpm install --frozen-lockfile
pnpm dev:web
```

Open http://localhost:3000. The development server rebuilds bindings after Rust and content edits. For a standalone refresh, run `pnpm wasm`. Generated bindings are ignored. To test the installable offline build, run `pnpm build` and `pnpm exec vite preview apps/web --port 3000`. Serve apps/web/dist at the origin root over HTTPS or localhost. The service worker caches the current build after the first successful load.

```sh
pnpm test
cargo run -p game-tools -- validate
cargo run --release -p game-tools -- simulate 10000
# With the production preview running on port 3000
CHROME=/usr/bin/chromium node smoke.mjs
```

## Android and desktop

Follow the [Tauri v2 prerequisites](https://v2.tauri.app/start/prerequisites/) for your host. Android needs the SDK, NDK, Java 17 and Android Rust targets. Set ANDROID_HOME and NDK_HOME. Run these commands from the repository root.

```sh
pnpm android:init
pnpm tauri android dev
pnpm tauri android build --ci --apk --debug --target aarch64
# Desktop
pnpm tauri build
```

The Android initializer patches the generated project for immersive landscape. Branch builds upload web assets and an ARM64 debug APK to GitHub Actions. Store publication is separate.

## Architecture and status

- **crates/game-core** owns seeded turns, movement, encounters, progression and v1 to v2 save migration. **game-wasm** exports commands via tsify-next and exposes the frame buffer. **game-tools** validates data and runs simulations.
- **content/data/vale.json** holds maps, dialogue, six spirits, eight types, twenty moves and six items. Species and move indexes are save IDs. Append entries or migrate saves when changing IDs. Map symbols include T trees, ~ water, = paths, s steps, g grass, i lamps, W visible encounter, P professor and R trainer.
- **apps/web** uses React 19 for menus and an independent Three.js loop with instanced scenery, pixel art, day/night lighting, bloom, tilt-shift and camera transitions. IndexedDB backs browser saves. **apps/tauri** uses the same web build with native file storage and haptics.

This is the scoped v0.1 slice. It includes early resonance, status effects, field guide and storage. It uses custom tile grids and procedural art. It does not yet include editor import, full asset packing, depth-based bokeh, the expanded evolution and ability systems, later regions, additional languages beyond Simplified Chinese and English, multiplayer or store releases. Physical Android performance, lifecycle and signing still require device validation.

## Publish an Android APK

Pushes to `main` automatically publish a prerelease signed ARM64 APK (`v<version>-main.<run>-<sha>`) to [GitHub Releases](https://github.com/FanFront/PokeRpg/releases). You can also push a version tag (for example, `git tag v0.1.0-beta.2 && git push origin v0.1.0-beta.2`) or run Actions manually on an existing version tag to publish a tagged release. Other branch pushes only produce CI artifacts.

The workflow runs the tests and builds an ARM64 release APK. A separate job aligns, signs and verifies the APK, then attaches it and its SHA-256 checksum to [GitHub Releases](https://github.com/FanFront/PokeRpg/releases). Download the signed APK from the release page. The intermediate Actions artifact is for the signing job. Use a new tag for each release. Bump the Android app version before shipping updates.

For a consistent signing identity across updates, configure all four repository Actions secrets before tagging.

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded Android signing keystore |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Signing key alias |
| `ANDROID_KEY_PASSWORD` | Signing key password |

Keep the keystore backed up outside the repository. If all four secrets are absent, CI creates a temporary key and marks the release as a **prerelease**. Such builds may require uninstalling a previous build. Export saves first. Incomplete signing configuration fails the job. Tags with a hyphen also publish as prereleases. Existing releases are never overwritten.
