# PokeRpg · 微光谷｜音乐循环与战斗特效重制进度记录

## 基线与分支

- **原始需求计划**：`PokeRpg-Codex-Plan.md`（基线 `main @ f55d13296d8a14c588c939333b35f1e925e92416`）
- **Codex 接管起点 HEAD**：`cec314bd2bab6e83ac00d8dcd36f1101dcb26681`（单次提交 `feat generate image`，变更 53 个文件）
- **当前开发分支**：`feat/combat-vfx-remaster`（禁止直接提交/强推 `main`）
- **基线产物体积（改造前）**：
  - `apps/web/public/moves.webp`: `3,279,212` bytes（3.2M，含 Alpha 条纹伪影）
  - `apps/web/public/vale.mp3`: `448,940` bytes（439K，未改动原曲，SHA-256 `562ab7579770dffbb874936587856678d172c948578030cfe2fbedfe620ecc42`）
  - `apps/web/dist`: `5,506,530` bytes（`game_wasm_bg.wasm`: 621.71 kB / gzip 206.16 kB）

## 接管任务核查与状态清单

状态定义：`DONE` / `PARTIAL` / `TODO` / `DEFECT` / `UNVERIFIED` / `BLOCKED`

| 模块 / 任务 | 初始状态 | 相关路径与提交 | 核查发现与缺陷 | 后续实施方案 |
|---|---|---|---|---|
| **1. 音乐无缝循环** | `UNVERIFIED` | `apps/web/src/music.ts`, `platform.ts`, `docs/music.md`, `test-music.mjs` (`cec314b`) | 自动化测试与 Chromium 10 接缝（44.1 kHz / 48 kHz）及 `AudioContext` 交互/可见性/静音/pagehide/pageshow 均已通过；尚缺**人工试听 10 次接缝**与 **Android WebView 真机验证**。 | 保留现有实现；最终报告如实列出真机/人工试听为 `UNVERIFIED`。 |
| **2. 战斗模拟层招式来源与预览 ABI** | `DONE`（待补基线字节一致复测） | `crates/game-core/src/survivor/moves.rs`, `preview.rs`, `save.rs`, `crates/game-wasm/src/lib.rs`, `docs/combat-sources.md` (`cec314b`) | `cargo test` (38 项)、`game-tools validate`、`test-moves.mjs` (283 时间线) 与 `crates/game-wasm/test-moves.mjs` (313 预览/53,277 记录/90 帧实战) 通过。 | Step 4 用临时 worktree 运行 `replay_combat.rs` 与 `f55d132` 逐字节比对确认零模拟漂移。 |
| **3. 逐帧素材打包 (`pack-moves.mjs` + `moves.webp`)** | `DONE` | `pack-moves.mjs`, `apps/web/public/moves.webp`, `docs/move-atlas.json`, `test-moves.mjs` | 已改为 Python 3 + Pillow `RGBa` 预乘 + `Image.Resampling.BOX` 重采样，同行统一缩放、单元格中心锚定、2px 安全边距及 1px 全透明外框。体积从 `3,279,212` bytes 降至 `2,768,590` bytes（-510,622 bytes / -15.6%）；1,216/1,216 帧 `emptyTiles=0`、`borderLeaks=0`；核心 Alpha 抖动显著消除（Tile 10: 21.9/18.9→2.12/2.57，Tile 50: 23.9/23.9→1.18/0.85，Tile 500: 7.7/14.4→0.93/0.85）；目视复检切片图确认清晰锐利无条纹。 | 已完成并接入 `test-moves.mjs` 自动校验。 |
| **4. 实战渲染器与敌我区分 (`moveRenderer.ts`)** | `DEFECT` | `apps/web/src/moveRenderer.ts` (`cec314b`) | **多项缺陷**：① `level===2/4/6` 绘出 44% 缩小克隆体并绕飞（光束飞出判定框，精灵阶段 1→2 倒退）；② `stage===0` 蓄力圆球被拉伸铺满整条光束/冲刺预警走廊；③ 360° 扇形（如 `Phantom Tempest`）被偏移 `0.55*r`；④ 大范围圆 AoE 直径硬封顶 `5`（小于实际半径）；⑤ `halo*.12` 雾盘和 `+.13` 灰提亮洗淡像素描边；⑥ 轮廓未按 DPR 缩放、敌方暗底边过薄、Boss 双轮廓未夹紧小弹半径、友方轮廓忽略 `prefs.ally`；⑦ 缺 `?debugHitboxes=1` 边界核对模式。 | 逐项重构 `moveRenderer.ts` 着色器、DPR 轮廓分层（独立 Boss 高危层 `renderOrder=3`）、蓄力锚定、360° 居中、四档档内成长与进化演出、精灵单调递进及 `?debugHitboxes=1` 调试叠加。 |
| **5. 粒子/光束/设置联动与环境残留 (`effects.ts` + `world.ts`)** | `DEFECT` | `apps/web/src/effects.ts`, `apps/web/src/world.ts` (`cec314b`) | ① `activeBeams`/`activeSlashes`/`activeBolts` 忽略 `prefs.ally`；② 弹道拖尾把 `prefs.trails` 当布尔 `>0` 处理；③ 共鸣爆发 (`rId===8`) 在 `prefs.ultimate=false` 时仍触发额外顿帧/震屏/速度线；④ 缺少轻量非描边元素地面残留（焦痕/水纹/霜迹/碎石/风涡）；⑤ 缺 `adaptive=false` 永不降档的自动化回归测试；⑥ `bloom.enabled` 未在 0% 时关闭 pass。 | 修复所有设置真实联动、补齐上限 24 的短时无描边地面残留、在 `world.ts` 0% 泛光时跳过 pass，并补充自动化回归测试。 |
| **6. 战斗特效设置 UI 与持久化** | `UNVERIFIED` | `apps/web/src/vfxSettings.ts`, `CombatEffects.tsx`, `i18n.ts` (`cec314b`) | `test-vfx-ui.mjs` 已通过（四预设、九项默认值、自定义记忆、恢复默认、损坏存储容错、双语）；尚缺完整生产包端到端 `smoke-vfx.mjs` 与视觉截图验收。 | 结合 Step 3 修复后跑 `smoke-vfx.mjs` 并人工审阅截图。 |
| **7. 玩家招式图鉴 (`vfxPreview.ts` + `CombatEffects.tsx`)** | `PARTIAL` | `apps/web/src/vfxPreview.ts`, `moveCatalog.ts`, `CombatEffects.tsx` (`cec314b`) | 分类/等级/阵营/播放/重播/循环/命中/叠加/预设组合均已实现，`test-vfx-ui.mjs` 通过；但 `vfxPreview.ts` 未设置 DPR 缩放、未监听 `webglcontextlost`，且未完成桌面/手机竖横屏截图及 0% 透明/0 粒子叠加验证。 | 在 `vfxPreview.ts` 补 DPR 缩放与上下文丢失防护；Step 4 执行 `smoke-vfx.mjs` 与专项截图验证。 |
| **8. 端到端回归、性能基准与视觉验收** | `TODO` | `smoke.mjs`, `smoke-vfx.mjs`, `bench-vfx.mjs` | 尚未执行生产预览 `smoke.mjs`（含离线 PWA）、`smoke-vfx.mjs`、`bench-vfx.mjs`、`replay_combat.rs` 对比及截图审阅。 | Step 4 全面执行并回填实际结果、截图与性能数据。 |

## 素材覆盖与来源核对

- **生图环境说明**：当前仓库已包含 Codex 生成并提交的 **19 张** 1254×1254 RGBA 8×8 原创逐帧透明图集（`generated_images/`），共 152 行 / 1,216 帧（全部保留原文件作为生成溯源，不改动）。
  - **主动技能（18 个 × 4 档 = 72 行，覆盖 108 个等级组合）**：Sheets 0–8，rows 0–71，ID 0–17（Lv.1–2 / Lv.3–4 / Lv.5 / Lv.6）。
  - **精灵动作（16 只 × 3 动作 = 48 行）**：Sheets 9–14，rows 72–119，ID 18–65（普攻 / 第三击终结技 / 专属大招）。
  - **敌方/精英/小首领/首领攻击（29 种 = 29 行）**：Sheets 15–18，rows 120–148，ID 66–94。
  - **独立触发效果（2 种 = 2 行）**：Sheet 18，rows 149–150，ID 95（元素反应）、96（遗物反击）。
  - **通用爆闪辅助行（1 行）**：Sheet 18，row 151（`id: null`）。
  - **未引用废弃原图（1 张）**：`generated_images/exec-4f94d3e6-e4d4-4c3f-9453-dd3eb8faa554.png`（四角 Alpha 为 `[86, 120, 173, 166]` 非透明背景，未列入 `docs/move-atlas.json`，予以保留不删除以免丢失 Codex 历史记录）。
- **有效素材覆盖率**：108/108 主动技能等级组合、48/48 精灵动作、29/29 敌方招式分支、2/2 触发类（151/151 招式行）。
- **当前阻塞/待优化**：原图素材本身质量良好（仅个别网格线边缘有轻度 Alpha 接近边界，将在 `pack-moves.mjs` 用 2px 边界羽化+独立安全缩放修复），待 Step 2 重新打包后复查全部关键行切片截图。

## 基线命令实测记录（`cec314b` 改造前）

- `pnpm install --frozen-lockfile`: 通过（exit 0，pnpm 10.28.0）
- `pnpm build`: 通过（`dist` 5,506,530 bytes，`game_wasm_bg.wasm` 621.71 kB / gzip 206.16 kB）
- `pnpm test`: 通过（`cargo test` 38/38，`simulate 10000` ok，`test-effects.mjs`、`test-music.mjs`、`test-vfx-ui.mjs`、`test-moves.mjs` 全部通过）
- `CHROME=/usr/bin/google-chrome node test-music.mjs`: 通过
  - 44.1 kHz：`legacyJump=0.15383` → `maxJump=0.00523`，`minRms=0.05926`，`maxError=0.01171`
  - 48 kHz：`legacyJump=0.10940` → `maxJump=0.00483`，`minRms=0.05951`，`maxError=0.00704`
- `node test-progression.mjs`: 通过（4 局全部 Victory，peak 97–110，16 只精灵全部解锁）
- `node crates/game-wasm/test-moves.mjs`: 通过（313 预览，53,277 记录，90 实战帧）

## 下一阶段任务

1. 重写 `pack-moves.mjs`（Python 3 + Pillow 预乘 `RGBa` + `BOX` 重采样）并重新打包 `apps/web/public/moves.webp`，验证条纹伪影消除与体积变化。
2. 加强 `test-moves.mjs` 自动化检查（全 151 行 × 8 帧非空与透明边距）。
3. 提交 Milestone 1 后进入 `moveRenderer.ts`、`effects.ts`、`world.ts`、`vfxPreview.ts` 深度修复。
