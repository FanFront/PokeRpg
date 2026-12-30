# Lumen Vale · First Light

An original single-player, HD-2D monster RPG demo. Explore Firstlight Village and Breeze Trail, bind spirits and bring the Wind Crest back to Professor Aster.

## 微光谷 · 初遇

默认使用简体中文，可在设置中切换语言或重新开启教学。向北进入红顶研究所，靠近博士互动并选择伙伴。选好险度后进入野外，伙伴会自动攻击。移动避开怪潮，适时闪避，升级时选择本局强化。前 12 波每完成 40 秒，出战伙伴各获 1 修习点。

战败也保留收益。回村到微光工坊孵蛋，重复伙伴可转为灵核和晶尘。在编队页消耗修习点和晶尘研习专精，已学专精可免费切换。8 分钟时区域首领出现，用弱点属性破盾。首次胜利可继续无尽，也可回村找博士交付风之徽章，领取一次性 60 晶尘。

本次更新兼容旧存档。若安卓测试版签名不同，请先在旧版的「存档与读档」中导出存档，确认文件已保存后再卸载旧版。

## Play

The default language is Simplified Chinese. Open the top-right menu, choose 设置 (Settings), then select English. Your preference persists locally.

Use a WebGL 2 browser. Enter the red lab to the north, press **E** near Aster and choose a spirit. Select a threat tier and enter the wild. Attacks are automatic. Dodge the horde with **Space**, swap with **Q** and fire full resonance with **E**. Each of the first twelve 40-second waves grants deployed spirits one practice point.

Defeat keeps your rewards. Hatch eggs in the Sanctuary. Duplicates give cores and Shards. Spend practice points and Shards on mastery in town. Switching learned paths is free. Break the regional boss’s shield at 08:00 using its weakness. After victory, continue Endless or return to Aster with the Wind Crest for a one-time 60 Shards.

- **Keyboard** — WASD or arrows, E / Enter to interact, Escape to open or close a menu.
- **Touch** — directional pad and A, tap menus and battle commands.
- **Gamepad** — left stick to move, D-pad to navigate dialogs, A to confirm or dash, B to go back. In town use X to depart, Y for Sanctuary and LB/RB to cycle tiers. In combat LB/RB swaps spirits and Y fires resonance.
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

Run `node test-progression.mjs` after WASM generation for four full expeditions. With the web server running on port 3000, run `node smoke-expedition.mjs` for Chromium screenshots in `/tmp/vale-expedition/`. Set `CHROME` to the browser executable and `VALE_URL` to the local root URL with a trailing slash if needed. The smoke test uses isolated browser contexts and staged saves for result screens.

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

- **crates/game-core** owns seeded real-time combat, movement, encounters, progression and save migration through schema 7. **game-wasm** exports commands via tsify-next and exposes the frame buffer. **game-tools** validates data and runs simulations.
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
