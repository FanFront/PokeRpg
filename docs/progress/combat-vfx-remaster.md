# PokeRpg · 微光谷｜音乐循环与战斗特效重制进度记录

## 基线、分支与提交链路

- **原始需求计划**：`PokeRpg-Codex-Plan.md`（基线 `main @ f55d13296d8a14c588c939333b35f1e925e92416`）
- **Codex 接管起点 HEAD**：`cec314bd2bab6e83ac00d8dcd36f1101dcb26681`（单次提交 `feat generate image`，53 个文件）
- **开发分支**：`feat/combat-vfx-remaster`（未合并或推送至 `main`，等待项目负责人审阅授权）
- **本阶段提交记录**：
  - `a342457` `fix(vfx): repack moves.webp with premultiplied box filter and add atlas verification`
  - `31f59a8` `fix(vfx): overhaul moveRenderer outlines/tier growth, settings compliance, residuals, and tests`
  - `37f4245` `fix(vfx): preserve ally outlines and guard zero outline tile in moveRenderer`
  - `d8275b8` `perf(vfx): split art and outline fragment shaders in moveRenderer`
  - 紧随本文件的最终文档提交（记录全部最终测试与性能结果）

## 包体与资源体积对比

| 产物 | `cec314b` 接管时 | `feat/combat-vfx-remaster` 最终 | 变化 |
|---|---:|---:|---:|
| `apps/web/public/moves.webp` | `3,279,212` bytes | `2,768,590` bytes | **`-510,622` bytes (-15.6%)** |
| `apps/web/public/vale.mp3` | `448,940` bytes | `448,940` bytes | 未改动原曲 |
| `apps/web/dist`（全量预缓存） | `5,506,530` bytes | `5,003,441` bytes | **`-503,089` bytes (-9.1%)** |
| `game_wasm_bg.wasm` | `621.71 kB` (gzip `206.16 kB`) | `621.71 kB` (gzip `206.16 kB`) | 无变化 |

## 各模块最终验收状态

状态定义：`DONE` / `PARTIAL` / `TODO` / `DEFECT` / `UNVERIFIED` / `BLOCKED`

| 模块 / 任务 | 最终状态 | 相关路径与提交 | 实现与验证摘要 | 遗留 / 备注 |
|---|---|---|---|---|
| **1. 音乐无缝循环** | `UNVERIFIED`（自动验证通过，待人工试听与真机） | `apps/web/src/music.ts`, `platform.ts`, `docs/music.md`, `test-music.mjs` (`cec314b`) | 保留原曲 `vale.mp3`（SHA-256 `562ab7579770dffbb874936587856678d172c948578030cfe2fbedfe620ecc42`），前奏仅播一次，`[10.616667s, 31.95s)` 主体无缝循环，70ms 半余弦交叉淡化。`CHROME=/usr/bin/google-chrome node test-music.mjs` 通过：44.1 kHz `legacyJump 0.15383 → maxJump 0.00523`、`minRms 0.05926`、`maxError 0.01171`；48 kHz `legacyJump 0.10940 → maxJump 0.00483`、`minRms 0.05951`、`maxError 0.00704`；真实 `AudioContext` 交互/可见性/静音/pagehide/pageshow 通过。 | 需**人工连续试听 10 次接缝**并在 **Android WebView 真机**测试锁屏/后台恢复/静音恢复。 |
| **2. 战斗模拟层招式来源与确定性一致** | `DONE` | `crates/game-core/src/survivor/moves.rs`, `preview.rs`, `save.rs`, `crates/game-wasm/src/lib.rs`, `docs/combat-sources.md` (`cec314b`) | `cargo test` 38/38、`game-tools validate`、`simulate 10000`、`crates/game-wasm/test-moves.mjs`（313 预览 / 53,277 记录 / 90 帧实战）通过。**基线 `f55d132` 确定性回放对比**：`replay_combat.rs` 1,800 帧、`55,560,668` bytes `cmp` 退出码 `0`（字节完全一致）。 | 无。 |
| **3. 逐帧素材打包与全量覆盖** | `DONE` | `pack-moves.mjs`, `apps/web/public/moves.webp`, `docs/move-atlas.json`, `test-moves.mjs` (`a342457`) | 重写 `pack-moves.mjs` 为 Python 3 + Pillow `RGBa` 预乘 + `Image.Resampling.BOX`，同行统一基准缩放、单元格中心锚定、2px 安全边距及 1px 全透明外框。彻底消除 `cec314b` 的 Alpha 棋盘条纹伪影（Tile 10: `21.9/18.9→2.12/2.57`，Tile 50: `23.9/23.9→1.18/0.85`，Tile 500: `7.7/14.4→0.93/0.85`）；1,216/1,216 帧 `emptyTiles=0`、`borderLeaks=0`；已接入 `test-moves.mjs` 自动校验。 | `generated_images/` 中保留 Codex 原始 19 张有效 PNG（152 行 / 1,216 帧）及 1 张未引用废片 `exec-4f94d3e6-e4d4-4c3f-9453-dd3eb8faa554.png`（非透明背景，未入图集）。 |
| **4. 实战渲染器、四档成长与敌我区分** | `DONE`（桌面 Chromium 已验，待真机） | `apps/web/src/moveRenderer.ts` (`31f59a8`, `37f4245`, `d8275b8`) | 拆分独立 `artFragmentShader` 与 `outlineFragmentShader`（精灵像素跳过 `fwidth`/`atan`/`sin`）；DPR 自适应描边；独立 Boss 高危层 `bossDanger` (`renderOrder=3`)；敌方轮廓与 `prefs.enemy` 解耦（0% 透明度下仍 100% 可见）；修复友方轮廓 `meta.y=-1` 及 `-0.0` 防护；移除灰雾与描边洗淡；光束/冲刺预警锚定施法者原点不再拉伸；360° `Phantom Tempest` 居中；大范围 AoE 放宽至 `11.5`；Lv.2/Lv.4 档内细节严格留在判定内，Lv.6 独立进化造型与二段击碎演出；精灵形态 1→2→3 单调增强；新增 `?debugHitboxes=1` 判定核对模式。 | 可选微调：低画质下极小敌弹（`r=0.22`）的红色外框可在后续版本尝试从 `1.45*dpr` 略微收细至 `1.15*dpr`，当前清晰度无遮挡问题。 |
| **5. 粒子/光束/设置联动与地面残留** | `DONE` | `apps/web/src/effects.ts`, `world.ts`, `test-effects.mjs` (`31f59a8`) | 补齐 `activeBeams`/`activeSlashes`/`activeBolts` 阵营透明度联动；弹道拖尾按 `prefs.trails` 概率平滑缩放；`prefs.ultimate=false` 抑制共鸣爆发额外顿帧/震屏/速度线；新增上限 24、短时（0.36–0.52s）、无描边的元素地面残留层 `env-residuals`（焦痕/水纹/电闪/碎石/风涡/霜迹）；`bloom.enabled = prefs.bloom > 0.005`；`webglcontextrestored` 调用 `moves.reset()`。自动化测试验证 `adaptive=false` 绝不降档、`adaptive=true` 降档且不篡改偏好。 | 无。 |
| **6. 战斗特效设置 UI 与持久化** | `DONE`（桌面/模拟触屏已验，待真机） | `apps/web/src/vfxSettings.ts`, `CombatEffects.tsx`, `i18n.ts`, `test-vfx-ui.mjs`, `smoke-vfx.mjs` | 四预设（简洁/均衡/华丽/自定义）、九项默认值、独立 `localStorage` (`vale.combat-effects.v1`) 持久化、损坏/越界容错、恢复默认、中英文全覆盖；`test-vfx-ui.mjs` 补齐 0–96 全量 `atlasRow` 映射校验。`smoke-vfx.mjs` 完整通过。 | 真机 WebView 存储持久性待 Android 验证。 |
| **7. 玩家招式图鉴** | `DONE`（桌面/模拟触屏已验，待真机） | `apps/web/src/vfxPreview.ts`, `moveCatalog.ts`, `CombatEffects.tsx`, `smoke-vfx.mjs` (`31f59a8`) | 补齐 DPR 渲染缩放、`webglcontextlost`/`webglcontextrestored` 监听及切换招式时 `director.reset()`。分类/等级/形态/敌我切换/播放/重播/循环/命中/最多 6+1 层叠加/同属性对射/六技与首领预警/实时特效设置全部复用实战管线且隔离存档与 RNG。 | 手机竖横屏布局已通过 Chromium 模拟触屏截图验收；真机触控待 Android 验证。 |
| **8. 端到端回归、离线缓存与性能基准** | `DONE`（桌面 Chromium 全通，待 Android 真机） | `smoke.mjs`, `smoke-vfx.mjs`, `bench-vfx.mjs`, `offline.mjs` | 未修改版 `smoke.mjs`（含离线 PWA 重载、竖/横屏、暂停菜单、英文切换、导航按钮真实点击）及 `smoke-vfx.mjs` 均 0 错误通过；`bench-vfx.mjs` 完成与 `f55d132` 同机对比（绘制调用与贴图数反而更低）。 | **Android APK / WebView 实机性能与生命周期**仍为 `UNVERIFIED`。 |

## 素材覆盖矩阵

- **主动技能（18 个 × 4 档 = 72 行，108/108 等级组合）**：Sheets 0–8，rows 0–71，ID 0–17（Lv.1–2 / Lv.3–4 / Lv.5 / Lv.6）。
- **精灵动作（16 只 × 3 动作 = 48 行，48/48 动作）**：Sheets 9–14，rows 72–119，ID 18–65（普攻 / 第三击终结技 / 专属大招）。
- **敌方 / 精英 / 小首领 / 首领攻击（29/29 招式）**：Sheets 15–18，rows 120–148，ID 66–94。
- **独立触发效果（2/2）**：Sheet 18，rows 149–150，ID 95（元素反应）、96（遗物反击）。
- **通用爆闪辅助行（1）**：Sheet 18，row 151（`id: null`）。
- **废弃未引用原图（1）**：`generated_images/exec-4f94d3e6-e4d4-4c3f-9453-dd3eb8faa554.png`（四角 Alpha `[86, 120, 173, 166]` 非透明背景，未入图集）。

## 确定性战斗模拟一致性证据 (`replay_combat.rs` vs `f55d132`)

3 组用例 × 600 帧（共 1,800 帧，剥离仅视觉 `source` 字段后整状态与原 FX 逐字节比较）：

- `case 0`: hits `26`, damage `1348`, kills `13`, rng `1979698131`, levels `[6,6,6,6,6,6]`, cd `[1.3333336, 2.4533336, 1.9733336, 1.5733336, 2.5333335, 1.4933337]`
- `case 1`: hits `20`, damage `1161`, kills `9`, rng `967625134`, levels `[6,6,6,6,6,6]`, cd `[1.8133335, 2.2133336, 2.1333337, 1.4133335, 1.6533337, 3.2533338]`
- `case 2`: hits `31`, damage `1506`, kills `18`, rng `1256697199`, levels `[6,6,6,6,6,6]`, cd `[1.6333342, 2.113334, 2.803334, 1.3933342, 1.5533342, 2.9133341]`
- 结果：`PARITY_EXIT=0`，`before.jsonl` 与 `after.jsonl` 均为 `1800` 行 / **`55,560,668` bytes** 完全一致。

## 性能基准对比 (`bench-vfx.mjs`, SwiftShader 720×405, `quality(0)`)

| 场景 | 基线 `f55d132` (`adaptive=true`) | 当前 `d8275b8` (`adaptive=false`) | 当前 `d8275b8` (`adaptive=true`) | `adaptive=true` 对比基线 |
|---|---:|---:|---:|---:|
| `k=0` (12 弹) | 4.79 FPS · P95 247.9 ms · 223 draws · 23 tex | 4.84 FPS · P95 230.7 ms · 222 draws · 22 tex | 4.57 FPS · P95 252.5 ms · 221 draws · 22 tex | -4.6% FPS · **-2 draws · -1 tex** |
| `k=1` (72 弹) | 4.47 FPS · P95 269.8 ms · 223 draws · 23 tex | 4.39 FPS · P95 264.3 ms · 222 draws · 22 tex | 4.40 FPS · P95 256.9 ms · 221 draws · 22 tex | -1.6% FPS · **-2 draws · -1 tex** |
| `k=2` (230 弹) | 4.64 FPS · P95 233.1 ms · 223 draws · 23 tex | 3.76 FPS · P95 326.9 ms · 222 draws · 22 tex | 4.32 FPS · P95 258.7 ms · 221 draws · 22 tex | -6.9% FPS · **-2 draws · -1 tex** |
| `k=3` (160 弹 + Boss + 4 迫击预警) | 4.62 FPS · P95 247.2 ms · 229 draws · 24 tex | 3.67 FPS · P95 336.5 ms · 225 draws · 23 tex | 4.30 FPS · P95 252.7 ms · 225 draws · 23 tex | -6.9% FPS · **-4 draws · -1 tex** |

注：软件光栅器（SwiftShader）FPS 绝对值仅用于同机横向回归对比；`adaptive=false` 在极端弹幕下忠实不降档，`adaptive=true` 可将 `k=2`/`k=3` P95 从 `326.9/336.5 ms` 拉回 `258.7/252.7 ms`。

## 测试命令与视觉核验证据

- `pnpm install --frozen-lockfile`: exit 0
- `pnpm build`: exit 0（`apps/web/dist` `5,003,441` bytes）
- `pnpm test`: exit 0（`cargo test` 38/38、`simulate 10000` ok、`test-effects.mjs` 含设置联动与残留上限、`test-music.mjs`、`test-vfx-ui.mjs` 含全量 `atlasRow`、`test-moves.mjs` 含 `pack-moves.mjs --verify` 全 1,216 帧校验）
- `CHROME=/usr/bin/google-chrome node test-music.mjs`: exit 0（10 接缝 × 2 采样率 + 浏览器生命周期）
- `node test-progression.mjs`: exit 0（4 局 Victory）
- `node crates/game-wasm/test-moves.mjs`: exit 0（313 预览 / 53,277 记录 / 90 实战帧）
- `CHROME=/usr/bin/google-chrome node smoke.mjs`: exit 0（0 错误，含离线 PWA 重载及竖/横屏；已检查 `/tmp/wild.png`, `/tmp/phone.png`, `/tmp/landscape.png`, `/tmp/menu.png`）
- `CHROME=/usr/bin/google-chrome VFX_URL=http://127.0.0.1:3000 node smoke-vfx.mjs`: exit 0（0 错误；已检查 `/tmp/vfx-guide.png`, `/tmp/vfx-guide-mobile.png`）
- 专项视觉与像素采样（`capture-vfx.mjs`）：
  - `Flame Orbit` Lv.1 → Lv.3 → Lv.5 → Lv.6 (`Solar Corona`) 四档造型与档内细节清晰可辨。
  - `Solar Beam` Lv.1 → `Hyper Prism` Lv.6 严格贴合胶囊外框；`Phantom Tempest` Lv.6 居中 360° 无缝。
  - `Same-element duel`（同属性对射）：左青蓝细边（我方，`cyan=666`），右暗底+高亮红边（敌方，`red=803`），火焰原色保留。
  - `6 skills + Boss` 预警（`t=1.5`）蓄力星芒锚定发射原点不拉伸；爆发（`t=2.0`）双层红框稳压 6 个满级进化技能。
  - 极端设置（我方 0% / 敌方 0% / 粒子 0%）：我方轮廓归零（仅剩左侧静态靶环 `cyan=664`），Boss 双层红色危险走廊完整保留（`red=10918` / 默认 `11017`）。
  - `?debugHitboxes=1` 实机截图（`/tmp/vfx-verify-debug-hitboxes.png`）：亮绿/亮黄精确碰撞圈与火球及敌弹完全重合。
  - `bench-vfx.mjs` 对比图（`/tmp/base3.png` vs `/tmp/fixed3.png` / `/tmp/auto3.png`）：低画质密集弹幕下 4 个 Boss 迫击预警圈和敌弹可读性大幅超越基线。

## 待人工 / 真机验收事项 (`UNVERIFIED`)

1. **音乐循环听感**：请在桌面浏览器和 Android 设备上从头播放 `vale.mp3` 并连续试听至少 10 次接缝，确认重拍、和声、混响过渡自然，再在接缝前后测试锁屏、切后台、静音及恢复。
2. **Android WebView 真机验证**：按 README 中 Tauri v2 Android 流程构建 ARM64 APK 并在真机上验证 FPS/P95、纹理内存、触控热区、前后台切换、WebGL 上下文恢复及 `localStorage` / 存档持久化。
3. **合并发布**：所有代码与文档提交均保存在分支 `feat/combat-vfx-remaster`，等待项目负责人确认后再合并至 `main`（并触发 CI 发布 APK）。
