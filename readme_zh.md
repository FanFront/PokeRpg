# 微光谷 · 初遇（Lumen Vale · First Light）

[English](https://www.google.com/search?q=.%2FREADME.md) | [简体中文](https://www.google.com/search?q=.%2Freadme_zh.md)

一款原创单人 **HD-2D 像素风类幸存者肉鸽 RPG**，采用确定性 **Rust/WASM** 模拟核心、**Three.js** HD-2D 渲染、**React 19** 界面与 **Tauri v2** 跨端封装（支持 Web、桌面端与 ARM64 安卓）。

探索初光村与微风小径，与 20 只元素精灵缔结羁绊，通过「精灵觉醒 + 构筑基石」双层肉鸽体系改写战斗规则，击破区域首领弱点护盾，并在无尽模式中借助撤离信标博弈高倍收益。

---

## 核心特色与当前内容

- **20 只可出战精灵（18 条进化线和 2 只搭档）与 6 种敌对魔物**，覆盖 **8 大元素属性**（火、潮、叶、雷、岩、风、霜、光）。
- **「精灵觉醒 + 构筑基石」双层肉鸽质变**：
  - **40 种精灵觉醒**：每只精灵拥有 2 条互斥觉醒分支（T1 / T2 两阶），决定单局核心玩法与操作节奏。
  - **6 块构筑基石**：自带强力增益、明确代价与可解锁「超载」效果的底层规则契约（如孤狼精研、反应过载、疾风接力、圣盾契约、领域虫群、破盾处决）。
- **深度构筑与局内博弈**：
  - **18 个主动技能**、**12 个被动技能**（支持技能超进化）、**34 件圣物**（含普通、稀有、传说与诅咒圣物，组成 **6 套圣物套装**的 2/4 件套效果）以及 **6 种编队元素共鸣**。
  - **地形协同与动态事件点（POI）**：微风小径地形增益，以及晶尘簇（ShardCluster）、诅咒方尖碑（CursedObelisk）、悬赏目标（BountyTarget）与**契约圣坛（PactShrine）**。
  - **局内排除（Banish）与战后伤害复盘**：局内可排除不想要的升级项，战后按来源查看完整伤害占比统计。
- **3 档险度与无尽撤离机制**：
  - 依次挑战 **微风草甸**、**暮光裂隙** 与 **星陨深渊**，解锁双词缀、额外怪潮、异象与更高晶尘/精灵蛋掉落倍率。
  - 击败 08:00 登场的区域首领后，可继续挑战**无尽模式**，驻守**撤离信标**锁定递增的晶尘倍率安全撤离，或选择继续深潜博弈更高收益。
- **城镇局外养成与长期目标**：
  - 在**微光工坊**孵化野外获取的精灵蛋，重复伙伴自动转化为灵核与晶尘。
  - 支持 3 阶段进化、升星、以及 **3 条专精路线**（`震爆` / `御风` / `接力`，习得后可免费切换）。
  - 包含 **10 项永久工坊强化**、**9 个引导任务**与 **16 项长期里程碑**。
- **HD-2D 视听表现与离线体验**：
  - Three.js 0.180 + 自定义着色器渲染，内置 29 张预制 HD-2D 场景瓦片、69 张精灵与魔物像素立绘、打包高清战斗特效图集、昼夜光照、泛光（Bloom）与移轴景深。
  - 内置 **Combat Effects 特效预览工坊**，可独立检视与压测技能特效。
  - Web Audio 程序化战斗音效 + 原创循环配乐，并支持 PWA Service Worker 离线缓存。

---

## 搭档收集

选好初始伙伴后，在微光工坊的「编队与进化」选择皮卡丘或伊布，可直接设为领队。已有存档自动获得两位搭档。搭档不参加野外敌人、首领、捕捉与孵蛋，也不能永久进化。

- 皮卡丘可在村内解锁和更换八套服装，穿戴后改变普攻。伊布初始拥有火、潮、叶三颗进化石，另有雷、岩、风、霜、光五颗可解锁。
- 服装或进化石按编号花费 20 到 160 晶尘。每件可再消耗 30 晶尘和 1 灵核强化一次，普攻伤害提高 20%。
- 伊布出战时点击属性按钮变身，持续 10 秒，强化后为 14 秒。每次发动开始计算 22 秒冷却。释放必杀技后，形态结束即可再变身。
- 伊布的火、潮、叶、岩、风、霜、光形态已有独立外观。雷系伊布与皮卡丘服装暂时显示原形，能力正常生效。

## 游玩指南与操作说明

游戏默认使用**简体中文**，可在右上角菜单 → **设置** 中切换为 English，或重新开启新手教学，设置会自动保存在本地。

1. **初光村启程**：向北进入红顶的**余烬研究所**，靠近**星野博士**互动并选择初始伙伴。
2. **野外探险**：选择险度后进入**微风小径**。出战伙伴会自动攻击，你只需走位规避怪潮、把握闪避与换人时机，在升级与事件点中挑选技能、圣物、精灵觉醒与构筑基石。
3. **破盾、成长与撤离**：前 12 波每完成 40 秒，出战伙伴各获 1 修习点；即使战败也会保留本局收获。**08:00** 时区域首领现身，利用弱点属性击破护盾。首胜后可继续**无尽模式**挑战**撤离信标**，或回村向星野博士交付风之徽章，领取一次性 **60 晶尘**奖励。

| 操作方式 | 按键说明 |
| --- | --- |
| **键盘** | `WASD` / 方向键移动 · `Space` 闪避 · `Q` 切换伙伴 · `E` / `Enter` 互动或释放满槽共鸣 · `Esc` 打开/关闭菜单 |
| **触屏** | 虚拟方向盘与动作按钮，直接点按菜单与三选一卡片 |
| **手柄** | 左摇杆移动 · 十字键选择菜单 · `A` 确认/闪避 · `B` 返回 · 村内：`X` 出发、`Y` 微光工坊、`LB`/`RB` 切换险度 · 战斗：`LB`/`RB` 换人、`Y` 释放共鸣 |

- **存档系统（Schema v9）**：支持自动续玩、3 个手动档位与便携 `.sav` 文件导入/导出（Web 端基于 IndexedDB，Tauri 端使用本地文件系统）。内置 v1–v9 自动存档迁移与校验和防损坏检测。清除浏览器数据或卸载不同签名的安卓包前，请务必先导出 `.sav` 存档。
- **设置项**：可调整画质档位、特效预设、音量、全屏、语言、教学提示与昼夜时间。

---

## 从源码构建

### 环境要求

- **Node.js 24** 与 **pnpm 10.28**
- **Rust（stable）** 及 `wasm32-unknown-unknown` 编译目标
- **wasm-bindgen-cli 0.2.105**
- 可选（用于特效图集打包与 CI 脚本）：`python3-pil`、`webp`

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.105 --locked
pnpm install --frozen-lockfile
pnpm dev:web
```

在支持 WebGL 2 的浏览器中访问 `http://localhost:3000`。修改 Rust 核心逻辑后，如需单独刷新 WASM 绑定，可运行 `pnpm wasm`。

### 生产构建与离线预览

```sh
pnpm build
pnpm exec vite preview apps/web --port 3000
```

将 `apps/web/dist` 部署在 HTTPS 或 `localhost` 根路径下，`offline.mjs` 生成的 Service Worker 会在首次加载成功后缓存当前版本以支持离线运行。

---

## 测试与验证

```sh
# 完整测试套件（Rust 单测、万局模拟、WASM、音效/音乐、特效、招式、探险与旅程测试）
pnpm test

# 独立数据校验、数值模拟与怪潮密度压测
cargo run -p game-tools -- validate
cargo run --release -p game-tools -- simulate 10000
cargo run --release -p game-tools -- hordes

# 完整多局成长回归测试（需先运行 pnpm wasm）
node test-progression.mjs

# 无头 Chromium 冒烟测试（需先在 3000 端口启动开发或预览服务）
CHROME=/usr/bin/chromium node smoke.mjs
CHROME=/usr/bin/chromium node smoke-expedition.mjs
CHROME=/usr/bin/chromium node smoke-vfx.mjs
```

如需指定本地访问地址，可通过环境变量 `VALE_URL`（末尾带 `/`）覆盖默认 URL。

---

## 桌面端与安卓构建（Tauri v2）

请先按 [Tauri v2 官方前置要求](https://www.google.com/search?q=https%3A%2F%2Fv2.tauri.app%2Fstart%2Fprerequisites%2F) 配置本机环境。安卓构建需安装 Android SDK、NDK、Java 17 及 `aarch64-linux-android` Rust 目标，并配置 `ANDROID_HOME` 与 `NDK_HOME`。所有命令均在仓库根目录执行：

```sh
# 安卓端
pnpm android:init
pnpm tauri android dev
pnpm tauri android build --ci --apk --debug --target aarch64

# 桌面端
pnpm tauri build
```

`pnpm android:init` 会通过 `apps/tauri/android.mjs` 自动为生成的安卓工程打上沉浸式横屏补丁。

---

## 项目架构

| 目录 / 文件 | 职责说明 |
| --- | --- |
| `crates/game-core` | 确定性 Rust 游戏核心：移动与战斗、怪潮生成（`horde.rs`）、导演调度（`director.rs`）、地形/POI 与撤离信标（`poi.rs`）、32 觉醒与 6 基石（`awaken.rs`、`keystone.rs`）、排除与伤害复盘（`recap.rs`）、招式投影（`moves.rs`）、局外养成（`meta.rs`）、16 项里程碑（`milestones.rs`）及 v1–v9 存档迁移（`save.rs`）。 |
| `crates/game-wasm` | WebAssembly 桥接层，向前端导出类型化指令与帧/HUD 快照。 |
| `crates/game-tools` | 命令行工具：校验 `vale.json` 数据一致性、执行 10,000 局战斗模拟与怪潮密度分析。 |
| `content/data/vale.json` | 游戏核心数据表，涵盖 3 张地图、对话、16 只精灵、6 种魔物、8 种属性、20 个招式、18 个主动技能、12 个被动技能、34 件圣物、6 套圣物套装、6 种共鸣、32 种觉醒、6 块基石、10 项局外强化、3 档险度与 9 个任务。**数组下标即存档 ID，新增内容请末尾追加或编写迁移逻辑，切勿调整原有顺序。** |
| `apps/web` | React 19 界面（`Expedition.tsx`、`Training.tsx`、`Journey.tsx`、`CombatEffects.tsx`）、Three.js 0.180 HD-2D 渲染器（`world.ts`、`sceneShaders.ts`、`moveRenderer.ts`、`art.ts`）、Web Audio 音频（`sfx.ts`、`music.ts`）、多语言（`i18n.ts`）与 IndexedDB 存档。 |
| `apps/tauri` | Tauri v2 跨端壳工程（`io.fanfront.lumenvale`，当前版本 `0.1.1`），复用同一套 Web 构建并提供原生文件存档与触觉反馈。 |

---

## CI/CD 与安卓 APK 发布

GitHub Actions（`.github/workflows/build.yml`）会在每次分支推送与标签推送时运行 `pnpm test`、`pnpm build` 并编译 ARM64 安卓 APK：

- **推送至 `main` 分支**：自动签名并发布预览版 ARM64 APK（`v<version>-main.<run>-<sha>`）及 `.sha256` 校验文件至 [GitHub Releases](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2FFanFront%2FPokeRpg%2Freleases)。
- **推送 `v*` 标签**（如 `git tag v0.1.1 && git push origin v0.1.1`）：发布正式/带后缀预发布版本（含 `-` 的标签标记为 prerelease，且不会覆盖已有 Release）。
- **其他分支**：仅上传 Web 产物（`lumen-vale-web`）与 ARM64 debug APK 至 Actions Artifacts。

为保证版本更新时签名一致，请在仓库 Actions Secrets 中配置以下 4 项密钥：

| Secret | 说明 |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64 编码的安卓签名 keystore |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore 密码 |
| `ANDROID_KEY_ALIAS` | 签名密钥别名 |
| `ANDROID_KEY_PASSWORD` | 签名密钥密码 |

若 4 项密钥均未配置，CI 会生成临时密钥并将该版本标记为 **prerelease**（覆盖安装不同签名版本前，需先在旧版导出存档再卸载重装）。
