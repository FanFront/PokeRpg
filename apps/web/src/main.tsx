import React from "react";
import { createRoot } from "react-dom/client";
import {
  Compass,
  BookOpen,
  Users,
  Menu,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  X,
  Save,
  Settings,
  Maximize,
  Sparkles,
  Flag,
  Swords,
  Shield,
  Zap,
  Flame,
  Droplets,
  Leaf,
  Mountain,
  Wind,
  Snowflake,
  Star,
  Heart,
  Magnet,
  Crosshair,
  Egg,
  Pause,
  Play,
  RotateCcw,
  Home,
  RefreshCw,
  Crown,
} from "lucide-react";
import init, { Engine, type Command } from "./pkg/game_wasm";
import db from "../../../content/data/vale.json";
import { world, type FrameBuffers, type WorldOverlay } from "./world";
import type { DamagePopup } from "./effects";
import { spirit, egg as eggArt, preloadSprites } from "./art";
import {
  PixelElementIcon,
  PixelShardIcon,
  PixelCoreIcon,
  TitleCrest,
  CrestDivider,
  CornerFiligree,
  CompassDialSvg,
} from "./uiArt";
import * as pal from "./platform";
import { language, setLocale, t, palette } from "./i18n";
import "./style.css";

interface TeamView {
  id: number;
  uid: number;
  level: number;
  hp: number;
  max: number;
  shiny: boolean;
  stars: number;
  evo: number;
}

interface SpeciesRecord {
  unlocked: boolean;
  evo: number;
  stars: number;
  cores: number;
  star_progress: number;
  practice: number;
  paths: number[];
  equipped: number;
  kills: number;
}

interface MetaSnapshot {
  shards: number;
  total_shards_earned: number;
  eggs: number[];
  roster: SpeciesRecord[];
  squad: number[];
  max_squad: number;
  upgrades: number[];
  threat_unlocked: number;
  selected_threat: number;
  runs_completed: number;
  best_wave: number;
}

interface ActiveSkillView {
  id: number;
  level: number;
  cd_ratio: number;
}

interface PassiveSlot {
  id: number;
  level: number;
}

interface UpgradeChoice {
  kind: "Active" | "Passive" | "EvolveActive" | "HealBonus";
  id: number;
  next_level: number;
}

interface BossView {
  species: number;
  hp: number;
  max_hp: number;
  enraged: boolean;
  shield: number;
  shield_max: number;
  weak_mask: number;
  broken: boolean;
  mini_boss: boolean;
}

interface HudSnapshot {
  map: number;
  minutes: number;
  quest: number;
  team: TeamView[];
  active: number;
  seen: number[];
  won: boolean;
  done: boolean;
  best_time: number;
  total_kills: number;
  eggs_hatched: number;
  near_npc: string | null;
  status: "Exploring" | "Fighting" | "LevelUp" | "RelicDraft" | "Victory" | "Defeat";
  mob_count: number;
  elapsed: number;
  wave: number;
  kills: number;
  run_level: number;
  run_xp: number;
  xp_next: number;
  active_skills: ActiveSkillView[];
  passive_skills: PassiveSlot[];
  level_choices: UpgradeChoice[];
  dash_cd_ratio: number;
  switch_cd_ratio: number;
  resonance: number;
  haste_active: boolean;
  tag_active: boolean;
  shield_hp: number;
  rerolls_left: number;
  revives_left: number;
  earned_shards: number;
  collected_eggs_total: number;
  graze_count: number;
  threat_tier: number;
  assist_charge: number[];
  relics: number[];
  relic_choices: number[];
  synergies: number[];
  phenomenon: number;
  phenomenon_t: number;
  shrine: [number, number, number] | null;
  treasure_pos: [number, number] | null;
  boss: BossView | null;
  meta: MetaSnapshot;
}

const wasm = await init();
await preloadSprites();
const core = new Engine(Math.floor(Math.random() * 4294967296));
const readHud = (): HudSnapshot => JSON.parse(core.hud());

let hud = readHud();
let panel = "";
let sanctTab: "incubator" | "squad" | "upgrades" = "incubator";
let note = "";
let sound = true;
let quality = 1;
let toastTimer = 0;
let lastHudPush = 0;
let dashQueued = false;
let onTitle = true;
let titleExiting = false;
let hasSave = false;
let bossBannerName = "";
let bossBannerTimer = 0;
let lastBossSp = -1;
let levelFlash = false;
let levelFlashTimer = 0;
const heldKeys = new Set<string>();
let joyX = 0;
let joyY = 0;
let joyPointer: number | null = null;
let joyOriginX = 0;
let joyOriginY = 0;
type TouchMode = "auto" | "on" | "off";
let touchMode: TouchMode = "auto";
try {
  const savedTouch = localStorage.getItem("vale.touch");
  if (savedTouch === "on" || savedTouch === "off" || savedTouch === "auto") {
    touchMode = savedTouch;
  }
} catch {}

function applyTouchModeClass() {
  const el = document.getElementById("root");
  if (!el) return;
  el.classList.toggle("vpad-on", touchMode === "on");
  el.classList.toggle("vpad-off", touchMode === "off");
}

function setTouchMode(next: TouchMode) {
  touchMode = next;
  try {
    localStorage.setItem("vale.touch", next);
  } catch {}
  applyTouchModeClass();
  render();
}
applyTouchModeClass();

// Pre-baked egg icons & lazy portrait cache: playable species × 3 evo stages × normal/shiny
const portraitCache = new Map<string, string>();
const eggIcons = db.species.map((_, sp) => eggArt(sp).toDataURL());
const portrait = (sp: number, evo = 0, shiny = false) => {
  const s = Math.min(db.species.length + db.foes.length - 1, Math.max(0, sp));
  const e = Math.min(2, Math.max(0, evo));
  const k = `${s}_${e}_${shiny ? 1 : 0}`;
  let url = portraitCache.get(k);
  if (!url) {
    url = spirit(s, false, e, shiny).toDataURL();
    portraitCache.set(k, url);
  }
  return url;
};

// Reaction callout labels
const REACTION_TEXT: Record<number, string> = {
  1: "Vaporize!",
  2: "Overload!",
  3: "Electro-Charge!",
  4: "Bloom!",
  5: "Shatter!",
  6: "Graze!",
  7: "Perfect Dash!",
  8: "Burst!",
  9: "BREAK!",
  10: "Assist Burst!",
};

// Imperative DOM damage & reaction popup pool
const popupLayer = document.createElement("div");
popupLayer.className = "popup-layer";
document.body.appendChild(popupLayer);
const POPUP_POOL = 28;
const popups = Array.from({ length: POPUP_POOL }, () => {
  const el = document.createElement("span");
  el.className = "dmg-pop";
  el.style.display = "none";
  popupLayer.appendChild(el);
  return { el, life: 0, maxLife: 0.65, x: 0, y: 0, vy: -52 };
});
let popupCursor = 0;

function spawnPopup(sx: number, sy: number, p: DamagePopup) {
  if (sx < -60 || sy < -60 || sx > innerWidth + 60 || sy > innerHeight + 60)
    return;
  const slot = popups[popupCursor++ % POPUP_POOL];
  slot.x = sx + (Math.random() - 0.5) * 18;
  slot.y = sy;
  if (p.reaction && REACTION_TEXT[p.reaction]) {
    slot.vy = -58;
    slot.life = 0.85;
    slot.maxLife = 0.85;
    slot.el.textContent = t(REACTION_TEXT[p.reaction]);
    slot.el.className = `dmg-pop react react-${p.reaction}`;
  } else {
    slot.vy = p.crit ? -68 : -46;
    slot.life = 0.65;
    slot.maxLife = 0.65;
    slot.el.textContent = (p.playerHit ? "-" : "") + String(Math.round(p.value));
    slot.el.className =
      "dmg-pop" +
      (p.playerHit ? " hit" : p.crit ? " crit" : p.superEff ? " super" : "");
  }
  slot.el.style.display = "block";
}

function tickPopups(dt: number) {
  for (const s of popups) {
    if (s.life <= 0) continue;
    s.life -= dt;
    if (s.life <= 0) {
      s.el.style.display = "none";
      continue;
    }
    s.y += s.vy * dt;
    s.vy *= Math.exp(-3.2 * dt);
    const k = s.life / s.maxLife;
    s.el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) scale(${(0.85 + 0.3 * k).toFixed(2)})`;
    s.el.style.opacity = String(Math.min(1, k * 1.6));
  }
}

// Cache static terrain. Only the moving markers need refreshing with the HUD.
let radarBase: HTMLCanvasElement | undefined;
function updateRadar({ player, enemies }: FrameBuffers) {
  const canvas = document.querySelector<HTMLCanvasElement>(".wild-radar");
  const ctx = canvas?.getContext("2d");
  if (!ctx || !canvas) return;
  if (!radarBase) {
    radarBase = document.createElement("canvas");
    radarBase.width = canvas.width;
    radarBase.height = canvas.height;
    const base = radarBase.getContext("2d")!;
    db.maps[2].rows.forEach((row, y) =>
      [...row].forEach((tile, x) => {
        base.fillStyle =
          tile === "~"
            ? "#305c87"
            : tile === "T"
              ? "#092632"
              : tile === "="
                ? "#967448"
                : "#29524b";
        base.fillRect(x * 2, y * 2, 2, 2);
      }),
    );
  }
  ctx.drawImage(radarBase, 0, 0);
  const mark = (x: number, y: number, size: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x * 2 + 1 - size / 2), Math.round(y * 2 + 1 - size / 2), size, size);
  };
  for (let i = 0; i < enemies.length; i += 15) {
    const rare = enemies[i + 5] & 3;
    mark(enemies[i + 2], enemies[i + 3], rare ? 7 : 3, rare ? "#ff9438" : "#ff525e");
  }
  if (hud.shrine) mark(hud.shrine[0], hud.shrine[1], 8, "#91f9ff");
  if (hud.treasure_pos) mark(hud.treasure_pos[0], hud.treasure_pos[1], 8, "#ffe359");
  mark(player[0], player[1], 11, "#102332");
  mark(player[0], player[1], 7, "#ffffff");
}

function getBuffers(): FrameBuffers {
  const mem = wasm.memory.buffer;
  return {
    player: new Float32Array(mem, core.player_ptr(), core.player_len()),
    enemies: new Float32Array(mem, core.enemies_ptr(), core.enemies_len()),
    bullets: new Float32Array(mem, core.bullets_ptr(), core.bullets_len()),
    drops: new Float32Array(mem, core.drops_ptr(), core.drops_len()),
    hazards: new Float32Array(mem, core.hazards_ptr(), core.hazards_len()),
    fx: new Float32Array(mem, core.fx_ptr(), core.fx_len()),
  };
}

function readMoveVector(): [number, number] {
  let mx = joyX;
  let my = joyY;
  if (heldKeys.has("a") || heldKeys.has("arrowleft")) mx -= 1;
  if (heldKeys.has("d") || heldKeys.has("arrowright")) mx += 1;
  if (heldKeys.has("w") || heldKeys.has("arrowup")) my -= 1;
  if (heldKeys.has("s") || heldKeys.has("arrowdown")) my += 1;

  const pad = navigator.getGamepads?.()[0];
  if (pad) {
    const ax = pad.axes[0] || 0;
    const ay = pad.axes[1] || 0;
    if (Math.hypot(ax, ay) > 0.22) {
      mx += ax;
      my += ay;
    } else {
      if (pad.buttons[14]?.pressed) mx -= 1;
      if (pad.buttons[15]?.pressed) mx += 1;
      if (pad.buttons[12]?.pressed) my -= 1;
      if (pad.buttons[13]?.pressed) my += 1;
    }
  }
  const m = Math.hypot(mx, my);
  if (m > 1) {
    mx /= m;
    my /= m;
  }
  return [mx, my];
}

const root = createRoot(document.getElementById("root")!);
const formatTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return (
    String(Math.floor(s / 60)).padStart(2, "0") +
    ":" +
    String(s % 60).padStart(2, "0")
  );
};

const totalEggs = (m: MetaSnapshot) => m.eggs.reduce((a, b) => a + b, 0);
const evoCost = (evo: number): [number, number] | null =>
  (db.progression.evolution[evo] as [number,number] | undefined) ?? null;
const upgradeCost = (id: number, lv: number) =>
  db.meta_upgrades[id].base_cost + db.meta_upgrades[id].cost_step * lv;

const hasSanctuaryAlert = (m: MetaSnapshot) => {
  if (totalEggs(m) > 0) return true;
  if (
    db.meta_upgrades.some(
      (u) => m.upgrades[u.id] < u.max_lv && m.shards >= upgradeCost(u.id, m.upgrades[u.id]),
    )
  )
    return true;
  return m.roster.some((r) => {
    const c = evoCost(r.evo);
    return r.unlocked && c !== null && r.cores >= c[0] && m.shards >= c[1];
  });
};

function render() {
  root.render(<App />);
}

function toast(s: string) {
  if (!s) return;
  clearTimeout(toastTimer);
  note = t(s);
  render();
  toastTimer = window.setTimeout(() => {
    note = "";
    render();
  }, 2900);
}

async function save(i = 0) {
  try {
    await pal.write(i, core.save());
    if (i) toast("Slot " + i + " saved");
  } catch {
    toast("Storage unavailable · Export a backup");
  }
}

function restore(s: string) {
  if (!core.load(s)) return toast("Invalid or incompatible save");
  hud = readHud();
  open("");
  save();
  toast("Journey restored");
}

async function load(i: number) {
  try {
    const s = await pal.read(i);
    if (s) restore(s);
    else toast("Empty slot");
  } catch {
    toast("Could not read save");
  }
}

function open(s: string) {
  heldKeys.clear();
  joyX = joyY = 0;
  panel = s;
  render();
}

function openSanctuary(tab: "incubator" | "squad" | "upgrades" = "incubator") {
  sanctTab = tab;
  open("Sanctuary");
}

function back() {
  if (hud.status === "LevelUp" || hud.status === "RelicDraft") return;
  open(panel ? "" : "Menu");
}

// Commands run between ticks. Copy their transient events before tick clears them.
const commandFx: number[] = [];
const emptyFx = new Float32Array(0);

function send(c: Command) {
  const before = hud;
  const events = core.send(c);
  if (core.fx_len()) {
    const fx = new Float32Array(wasm.memory.buffer, core.fx_ptr(), core.fx_len());
    for (const n of fx) commandFx.push(n);
  }
  hud = readHud();
  if (events[0] === "Choose") {
    return open("Choose a companion");
  }
  if (
    c === "EnterWild" ||
    c === "RestartRun" ||
    c === "ReturnVillage" ||
    c === "ContinueEndless" ||
    (typeof c === "object" && "Choose" in c)
  ) {
    panel = "";
  }
  if (events.length) {
    toast(events.join(" "));
  } else {
    render();
  }
  if (
    (typeof c === "object" && ("Train" in c || "EquipPath" in c)) ||
    before.map !== hud.map ||
    before.team.length !== hud.team.length ||
    before.meta.shards !== hud.meta.shards ||
    before.eggs_hatched !== hud.eggs_hatched ||
    before.done !== hud.done ||
    before.won !== hud.won
  ) {
    save();
  }
}

const elemIcon = (kind: number, size = 20) => (
  <PixelElementIcon kind={kind} size={size} />
);

const passiveIcon = (stat: string) => {
  switch (stat) {
    case "atk":
      return <Swords />;
    case "spd":
      return <Wind />;
    case "cdr":
      return <Zap />;
    case "hp":
      return <Heart />;
    case "magnet":
      return <Magnet />;
    case "proj":
      return <Sparkles />;
    case "crit":
      return <Crosshair />;
    default:
      return <Egg />;
  }
};

function enterGame() {
  if (!onTitle || titleExiting) return;
  titleExiting = true;
  view.setTitleCamera(false);
  render();
  window.setTimeout(() => {
    onTitle = false;
    titleExiting = false;
    render();
  }, 240);
}

// Imperative DOM overlay pool for overhead Break shields & Shrine/Treasure waypoints
const overlayLayer = document.createElement("div");
overlayLayer.className = "world-overlay-layer";
document.body.appendChild(overlayLayer);

const BADGE_POOL = 12;
const badgeNodes = Array.from({ length: BADGE_POOL }, () => {
  const el = document.createElement("div");
  el.className = "break-badge";
  el.style.display = "none";
  overlayLayer.appendChild(el);
  return el;
});
const WAYPOINT_POOL = 4;
const waypointNodes = Array.from({ length: WAYPOINT_POOL }, () => {
  const el = document.createElement("div");
  el.className = "event-waypoint";
  el.style.display = "none";
  overlayLayer.appendChild(el);
  return el;
});

function updateOverlay(data: WorldOverlay) {
  const show = !onTitle && !panel && hud.map === 2 && hud.status === "Fighting";
  let bi = 0;
  if (show) {
    for (const e of data.enemies) {
      if (bi >= BADGE_POOL) break;
      const el = badgeNodes[bi++];
      el.style.display = "flex";
      el.style.transform = `translate3d(${e.x.toFixed(1)}px, ${e.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      if (e.broken) {
        el.className = "break-badge broken";
        el.textContent = t("Broken!");
      } else {
        el.className = "break-badge";
        const dots = [0, 1, 2, 3, 4, 5, 6, 7]
          .filter((k) => (e.weakMask & (1 << k)) !== 0)
          .map((k) => `<span class="wb-dot" style="background:${palette[k]}"></span>`)
          .join("");
        el.innerHTML = `<span class="wb-sh">🛡${e.shield}</span>${dots}`;
      }
    }
  }
  for (; bi < BADGE_POOL; bi++) badgeNodes[bi].style.display = "none";

  let wi = 0;
  if (show) {
    for (const w of data.waypoints) {
      if (wi >= WAYPOINT_POOL) break;
      const el = waypointNodes[wi++];
      el.style.display = "flex";
      el.style.transform = `translate3d(${w.x.toFixed(1)}px, ${w.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      el.className = `event-waypoint ${w.kind}` + (w.onScreen ? " on" : " off");
      if (w.kind === "shrine") {
        const pct = Math.round(w.progress * 100);
        el.style.setProperty("--element", palette[w.elem] || "#ffe275");
        el.textContent = pct > 0 ? `${t("Shrine")} ${pct}%` : t("Shrine");
      } else {
        el.style.setProperty("--element", "#ffe26a");
        el.textContent = `✦ ${t("Treasure")}`;
      }
    }
  }
  for (; wi < WAYPOINT_POOL; wi++) waypointNodes[wi].style.display = "none";
}

const view = world(
  document.querySelector("canvas")!,
  (dt) => {
    tickPopups(dt);
    const paused = onTitle || panel !== "" || (hud.map === 2 && hud.status !== "Fighting");
    const [mx, my] = paused ? [0, 0] : readMoveVector();
    const dash = !paused && dashQueued;
    dashQueued = false;

    const beforeMap = hud.map;
    const beforeStatus = hud.status;
    const beforeEggs = hud.collected_eggs_total;
    const beforeWon = hud.won;
    const events = paused ? [] : core.tick(dt, mx, my, dash);
    const bufs = getBuffers();
    if (paused) bufs.fx = emptyFx;
    if (commandFx.length) {
      const combined = new Float32Array(commandFx.length + bufs.fx.length);
      combined.set(commandFx);
      combined.set(bufs.fx, commandFx.length);
      commandFx.length = 0;
      bufs.fx = combined;
    }

    const now = performance.now();
    if (events.length || bufs.player[14] > 0.5 || now - lastHudPush > 90) {
      if (bufs.player[14] > 0.7 && hud.map === 2) {
        view?.hit();
        pal.vibrate();
      }
      hud = readHud();
      if (hud.map === 2) updateRadar(bufs);
      // Trigger boss arrival banner
      const curBossSp = hud.boss ? hud.boss.species : -1;
      if (hud.map === 2 && curBossSp >= 0 && curBossSp !== lastBossSp) {
        lastBossSp = curBossSp;
        bossBannerName = t(db.species[curBossSp].name);
        clearTimeout(bossBannerTimer);
        bossBannerTimer = window.setTimeout(() => {
          bossBannerName = "";
          render();
        }, 2600);
      } else if (curBossSp < 0) {
        lastBossSp = -1;
      }
      // Trigger golden level-up flash pulse
      if (beforeStatus !== "LevelUp" && hud.status === "LevelUp") {
        levelFlash = true;
        clearTimeout(levelFlashTimer);
        levelFlashTimer = window.setTimeout(() => {
          levelFlash = false;
          render();
        }, 650);
      }
      lastHudPush = now;
      if (events[0] === "Choose") {
        open("Choose a companion");
      } else if (events.length) {
        toast(events.join(" "));
      } else {
        render();
      }
      if (
        beforeMap !== hud.map ||
        beforeStatus !== hud.status ||
        beforeEggs !== hud.collected_eggs_total ||
        beforeWon !== hud.won
      ) {
        save();
      }
    }
    return bufs;
  },
  spawnPopup,
  updateOverlay,
);
quality = view.initial;
view.setTitleCamera(true);

const menuItems = [
  ["Sanctuary", Sparkles],
  ["Party", Users],
  ["Field guide", BookOpen],
  ["Journal", Flag],
  ["Save & load", Save],
  ["Settings", Settings],
] as const;

function toggleSound() {
  sound = !sound;
  pal.play(sound);
  render();
}

function spiritCard(m: TeamView) {
  const sp = db.species[m.id];
  return (
    <div className="card">
      <img src={portrait(m.id, m.evo, m.shiny)} alt={t(sp.evolutions[m.evo])} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <strong>{(m.shiny ? "✦ " : "") + t(sp.evolutions[m.evo])}</strong> ·{" "}
        {t("Lv")} {m.level} <small>{"★".repeat(m.stars)}</small>
        <div className="bar">
          <div
            style={{
              width: (100 * m.hp) / Math.max(1, m.max) + "%",
              background: m.hp < m.max * 0.3 ? "#ff8368" : "",
            }}
          />
        </div>
        {m.hp} / {m.max} HP · {t(db.types[sp.kind])} · {t(`Stage ${m.evo}`)}
      </div>
    </div>
  );
}

function Mastery({ sp, rec }: { sp: number; rec: SpeciesRecord }) {
  const cn = language === "zh-CN";
  const names = cn ? ["震爆", "御风", "接力"] : ["Echo", "Guard", "Relay"];
  const next = db.progression.star_copies[rec.stars - 1];
  const equipped = rec.paths[rec.equipped];
  return (
    <details className="mastery">
      <summary>
        {cn ? "专精" : "Mastery"} · {rec.practice} {cn ? "修习点" : "PT"}{" "}
        {equipped > 0 && " · " + names[rec.equipped] + " " + equipped}
      </summary>
      {next && (
        <small>
          {cn ? "升星所需重复孵化" : "Duplicates to next star"} {rec.star_progress}/{next}
        </small>
      )}
      {rec.paths.map((rank, path) => {
        const cost = db.progression.training[rank];
        const selected = !!rank && rec.equipped === path;
        const level = Math.min(rank + 1, 5);
        const effect = cn
          ? [
              `每第三击引爆，造成 ${25 + 15 * level}% 范围伤害`,
              `闪避获得 ${1 + level} 护盾，最多叠三次`,
              `切入时恢复 ${3 * level} 共鸣，冷却 3.5 秒`,
            ]
          : [
              `Every third hit blasts for ${25 + 15 * level}% power`,
              `Dash grants ${1 + level} shield, stacks 3 times`,
              `Gain ${3 * level} resonance on entry every 3.5s`,
            ];
        return (
          <div key={path}>
            <strong>
              {names[path]} {rank}/5
            </strong>
            {selected ? (
              <b>✓ {cn ? "生效中" : "Active"}</b>
            ) : (
              rank > 0 && (
                <button disabled={hud.map === 2} onClick={() => send({ EquipPath: { sp, path } })}>
                  {cn ? "启用" : "Equip"}
                </button>
              )
            )}
            <small>
              {cost && (cn ? "下一级 · " : "Next · ")}
              {effect[path]}
            </small>
            {cost && (
              <button
                disabled={hud.map === 2 || rec.practice < cost[0] || hud.meta.shards < cost[1]}
                onClick={() => send({ Train: { sp, path } })}
              >
                {cn
                  ? `研习并启用 · ${cost[0]} 点 + ${cost[1]} 晶尘`
                  : `Train & equip · ${cost[0]} PT + ${cost[1]} shards`}
              </button>
            )}
          </div>
        );
      })}
    </details>
  );
}

function SanctuaryContent() {
  const meta = hud.meta;
  const eggsSum = totalEggs(meta);
  return (
    <>
      <div className="sanct-head">
        <span className="pill shard-pill">
          <PixelShardIcon size={15} /> {meta.shards} {t("Shards")}
        </span>
        <span className="pill">
          <Egg /> {eggsSum} {t("Eggs")}
        </span>
        <span className="pill">
          <Crown /> {meta.best_wave}
        </span>
      </div>
      <CrestDivider className="tight" />
      <div className="tabs">
        <button
          className={sanctTab === "incubator" ? "active" : ""}
          onClick={() => {
            sanctTab = "incubator";
            render();
          }}
        >
          <Egg /> {t("Incubator")} {eggsSum > 0 ? `(${eggsSum})` : ""}
        </button>
        <button
          className={sanctTab === "squad" ? "active" : ""}
          onClick={() => {
            sanctTab = "squad";
            render();
          }}
        >
          <Users /> {t("Squad & Evolution")}
        </button>
        <button
          className={sanctTab === "upgrades" ? "active" : ""}
          onClick={() => {
            sanctTab = "upgrades";
            render();
          }}
        >
          <Swords /> {t("Permanent Upgrades")}
        </button>
      </div>

      {sanctTab === "incubator" && (
        <div className="sanct-body">
          <p className="muted">
            {t(
              "Eggs collected in wild battles hatch here to unlock new spirits, stars, and evolution cores.",
            )}
          </p>
          {eggsSum > 0 ? (
            <>
              <div className="row">
                <button
                  className="active"
                  onClick={() => send("HatchAllEggs")}
                >
                  <Sparkles /> {t("Hatch All")} ({eggsSum})
                </button>
              </div>
              <div className="egg-list">
                {db.species.map((sp, i) => {
                  const cnt = meta.eggs[i] || 0;
                  if (!cnt) return null;
                  const unlocked = meta.roster[i].unlocked;
                  return (
                    <div className="egg-row" key={i}>
                      <img src={eggIcons[i]} alt={t(sp.name)} />
                      <div className="egg-info">
                        <strong style={{ color: sp.color }}>
                          {t(sp.name)} ×{cnt}
                        </strong>
                        <small>
                          {unlocked
                            ? `+1 ${t("Cores")} · +5 ${t("Shards")}`
                            : t("NEW")}
                        </small>
                      </div>
                      <button onClick={() => send({ HatchEgg: i })}>
                        {t("Hatch")}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="empty-hint">
              {t("No eggs stored yet. Collect eggs dropped in Breeze Trail!")}
            </p>
          )}
        </div>
      )}

      {sanctTab === "squad" && (
        <div className="sanct-body">
          <p className="muted">
            {t("Squad")}: <strong>{meta.squad.length}</strong> / {meta.max_squad}
          </p>
          {hud.synergies.length > 0 && (
            <div className="sanct-synergies">
              {hud.synergies.map((sid) => {
                const s = db.synergies[sid];
                if (!s) return null;
                return (
                  <span
                    key={"ssyn" + sid}
                    className="syn-chip"
                    style={{ "--element": palette[s.kind] } as React.CSSProperties}
                    title={`${t(s.req)} · ${t(s.desc)}`}
                  >
                    <PixelElementIcon kind={s.kind} size={13} />
                    <strong>{t(s.name)}</strong>
                    <small>{t(s.desc)}</small>
                  </span>
                );
              })}
            </div>
          )}
          <p className="mastery-tip">{language==="zh-CN" ? "前 12 波每撑过 40 秒，队中每只精灵获得 1 修习点。三系均可研习，每次仅一系生效，回村免费切换。" : "Each deployed spirit earns 1 point per completed wave for 12 waves. Learn all three paths and equip one at a time. Switch freely in town."}</p>
          <div className="roster-grid">
            {db.species.map((sp, i) => {
              const rec = meta.roster[i];
              const inSquad = meta.squad.includes(i);
              const isLead = meta.squad[0] === i;
              const cost = evoCost(rec.evo);
              const canEvo =
                rec.unlocked &&
                cost !== null &&
                rec.cores >= cost[0] &&
                meta.shards >= cost[1];
              return (
                <div
                  key={i}
                  className={
                    "roster-card" +
                    (rec.unlocked ? "" : " locked") +
                    (inSquad ? " deployed" : "")
                  }
                  style={{ "--element": sp.color } as React.CSSProperties}
                >
                  <div className="roster-top">
                    <img
                      className={rec.unlocked ? "" : "silhouette"}
                      src={portrait(i, rec.evo)}
                      alt={rec.unlocked ? t(sp.evolutions[rec.evo]) : "???"}
                    />
                    <div>
                      <strong style={{ color: rec.unlocked ? sp.color : "#89a" }}>
                        {rec.unlocked ? t(sp.evolutions[rec.evo]) : t("Locked · Collect egg")}
                      </strong>
                      <div className="roster-meta">
                        <span>{t(db.types[sp.kind])}</span>
                        {rec.unlocked && (
                          <>
                            <span>{t(`Stage ${rec.evo}`)}</span>
                            <span>{"★".repeat(rec.stars)}</span>
                          </>
                        )}
                      </div>
                      {rec.unlocked && (
                        <>
                          <div className="evo-chain">
                            {sp.evolutions.map((en, stageIdx) => (
                              <React.Fragment key={stageIdx}>
                                {stageIdx > 0 && <span className="evo-arrow">→</span>}
                                <span
                                  className={
                                    stageIdx === rec.evo
                                      ? "evo-cur"
                                      : stageIdx < rec.evo
                                        ? "evo-done"
                                        : "evo-next"
                                  }
                                >
                                  {t(en)}
                                </span>
                              </React.Fragment>
                            ))}
                          </div>
                          <small className="trait-line">
                            {t(sp.trait)} · {t("Resonance Burst")}: {t(sp.ult_name)}
                          </small>
                          {cost && (
                            <div className="core-wrap">
                              <small className="core-lbl">
                                <PixelCoreIcon size={13} /> {t("Cores")} {rec.cores}/{cost[0]}
                              </small>
                              <div className="core-bar">
                                <div
                                  style={{
                                    width: Math.min(100, (100 * rec.cores) / cost[0]) + "%",
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  {rec.unlocked && <Mastery sp={i} rec={rec} />}
                  {rec.unlocked && (
                    <div className="roster-actions">
                      <button
                        disabled={hud.map === 2 || isLead}
                        onClick={() => send({ SetLead: i })}
                      >
                        {t(isLead ? "Lead" : "Set Lead")}
                      </button>
                      <button
                        disabled={
                          hud.map === 2 ||
                          (inSquad && meta.squad.length <= 1) ||
                          (!inSquad && meta.squad.length >= meta.max_squad)
                        }
                        onClick={() => send({ ToggleSquad: i })}
                      >
                        {t(inSquad ? "Bench" : "Deploy")}
                      </button>
                      <button
                        className={canEvo ? "active" : ""}
                        disabled={!canEvo}
                        onClick={() => send({ EvolveSpirit: i })}
                      >
                        {cost
                          ? `${t("Evolve")} (${cost[0]}/${cost[1]})`
                          : t("Max Evo")}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {sanctTab === "upgrades" && (
        <div className="sanct-body">
          <div className="upgrade-list">
            {db.meta_upgrades.map((u) => {
              const lv = meta.upgrades[u.id] || 0;
              const maxed = lv >= u.max_lv;
              const cost = upgradeCost(u.id, lv);
              return (
                <div className="upgrade-row" key={u.id}>
                  <div className="up-icon">{passiveIcon(u.stat)}</div>
                  <div className="up-info">
                    <strong>
                      {t(u.name)}{" "}
                      <small>
                        {lv}/{u.max_lv}
                      </small>
                    </strong>
                    <div className="upgrade-pips" aria-hidden="true">
                      {Array.from({ length: u.max_lv }, (_, pi) => (
                        <span key={pi} className={pi < lv ? "pip filled" : "pip"} />
                      ))}
                    </div>
                    <small>{t(u.desc)}</small>
                  </div>
                  <button
                    className={!maxed && meta.shards >= cost ? "active" : ""}
                    disabled={maxed || meta.shards < cost}
                    onClick={() => send({ BuyMeta: u.id })}
                  >
                    {maxed ? t("Maxed") : <>{cost} <PixelShardIcon size={13} /></>}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button
              disabled={meta.upgrades.every((x) => x === 0)}
              onClick={() => send("RefundMeta")}
            >
              <RotateCcw /> {t("Refund All")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function panelContent() {
  if (panel === "Sanctuary") return <SanctuaryContent />;
  if (panel === "Menu") {
    const lead = hud.team[hud.active] ?? hud.team[0];
    const leadSp = lead ? db.species[lead.id] : null;
    const eggsSum = totalEggs(hud.meta);
    const unlockedCnt = hud.meta.roster.filter((r) => r.unlocked).length;
    return (
      <div className="menu-layout">
        <div
          className="menu-showcase"
          style={
            { "--element": leadSp ? palette[leadSp.kind] : "#f0cf85" } as React.CSSProperties
          }
        >
          <div className="showcase-stage">
            {lead && leadSp ? (
              <img
                src={portrait(lead.id, lead.evo, lead.shiny)}
                alt={t(leadSp.evolutions[lead.evo])}
              />
            ) : (
              <div className="banner-placeholder">
                <Compass />
              </div>
            )}
          </div>
          <small className="showcase-kicker">{t("Menu Overview")}</small>
          <strong className="showcase-name">
            {lead && leadSp
              ? (lead.shiny ? "✦ " : "") + t(leadSp.evolutions[lead.evo])
              : t(db.maps[hud.map].name)}
          </strong>
          {lead && leadSp && (
            <small className="showcase-meta">
              {t(db.types[leadSp.kind])} · {"★".repeat(lead.stars)} · {t(`Stage ${lead.evo}`)}
            </small>
          )}
          <div className="banner-stats">
            <span className="pill shard-pill">
              <PixelShardIcon size={13} /> {hud.meta.shards}
            </span>
            <span className="pill">
              <Egg /> {eggsSum}
            </span>
            <span className="pill">
              <Crown /> {hud.meta.best_wave}
            </span>
            <span className="pill">
              <BookOpen /> {unlockedCnt}/{db.species.length}
            </span>
          </div>
          {hud.team.length > 0 && (
            <div className="showcase-squad">
              {hud.team.map((m, i) => (
                <img
                  key={m.uid}
                  className={i === hud.active ? "cur" : ""}
                  src={portrait(m.id, m.evo, m.shiny)}
                  alt={t(db.species[m.id].name)}
                />
              ))}
            </div>
          )}
        </div>
        <div className="menu-actions">
          <div className="menu-primary-row">
            {hud.map === 2 && (
              <button className="btn-gold" onClick={() => open("")}>
                <Play />
                {t("Resume")}
              </button>
            )}
            {hud.map === 2 && (
              <button onClick={() => send("ReturnVillage")}>
                <Home />
                {t("Return to Village")}
              </button>
            )}
            {hud.map !== 2 && hud.team.length > 0 && (
              <button className="btn-gold" onClick={() => send("EnterWild")}>
                <Swords />
                {t("Enter Wild Battle")}
              </button>
            )}
          </div>
          <CrestDivider className="tight" />
          <div className="grid">
            {menuItems.map(([s, I]) => (
              <button
                key={s}
                onClick={() => (s === "Sanctuary" ? openSanctuary("incubator") : open(s))}
              >
                <I />
                {t(s)}
              </button>
            ))}
          </div>
          <button
            className="menu-title-btn"
            onClick={() => {
              open("");
              onTitle = true;
              titleExiting = false;
              view.setTitleCamera(true);
              render();
            }}
          >
            <Compass /> {t("Title Screen")}
          </button>
        </div>
      </div>
    );
  }
  if (panel === "Journal") {
    return db.quests.map((s, i) => (
      <p key={s} className={i === hud.quest ? "gold" : ""}>
        {i < hud.quest ? "✓ " : i === hud.quest ? "◆ " : "◇ "}
        {t(s)}
      </p>
    ));
  }
  if (panel === "Save & load") {
    return (
      <>
        {[1, 2, 3].map((i) => (
          <div className="row" key={i}>
            {t("Slot")} {i}
            <button onClick={() => save(i)}>{t("Save")}</button>
            <button onClick={() => load(i)}>{t("Load")}</button>
          </div>
        ))}
        <div className="row">
          <button onClick={() => pal.download(core.save())}>
            {t("Export .sav")}
          </button>
          <label>
            {t("Import .sav")}
            <input
              hidden
              type="file"
              accept=".sav"
              onChange={(e) => e.target.files?.[0]?.text().then(restore)}
            />
          </label>
        </div>
      </>
    );
  }
  if (panel === "Settings") {
    return (
      <>
        <div className="row">
          {(["zh-CN", "en"] as const).map((lang) => (
            <button
              key={lang}
              className={language === lang ? "active" : ""}
              onClick={() => {
                setLocale(lang);
                render();
              }}
            >
              {lang === "zh-CN" ? "简体中文" : "English"}
            </button>
          ))}
        </div>
        <div className="row">
          {["Low", "Medium", "High"].map((s, i) => (
            <button
              key={s}
              className={i === quality ? "active" : ""}
              onClick={() => {
                view.quality((quality = i));
                render();
              }}
            >
              {t(s)}
            </button>
          ))}
        </div>
        <div className="row">
          <span className="setting-label">{t("Virtual Controls")}</span>
          {(
            [
              ["auto", "Auto"],
              ["on", "Always On"],
              ["off", "Off"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              className={touchMode === mode ? "active" : ""}
              onClick={() => setTouchMode(mode)}
            >
              {t(label)}
            </button>
          ))}
        </div>
        <div className="row">
          <button onClick={toggleSound}>
            {t(sound ? "Mute" : "Play music")}
          </button>
          <button
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen?.()
            }
          >
            <Maximize /> {t("Fullscreen")}
          </button>
        </div>
        <p>
          {t("Time of day")}{" "}
          <input
            aria-label={t("Time")}
            type="range"
            min="0"
            max="1439"
            value={hud.minutes}
            onChange={(e) => send({ Clock: +e.target.value })}
          />
        </p>
        <p id="stats">{t(view.stats())}</p>
        <p>
          {t(
            "Move with WASD, arrows or joystick. Space to dash. E/R for Resonance Burst. 1–6 or Q to switch spirits. Esc opens the menu.",
          )}
        </p>
      </>
    );
  }
  if (panel === "Party") {
    return hud.team.length ? (
      <>
        {hud.team.map((m, i) => (
          <button
            key={m.uid}
            className={"wide" + (i === hud.active ? " active" : "")}
            disabled={i === hud.active || m.hp <= 0}
            onClick={() => {
              send({ Switch: i });
              open("");
            }}
          >
            {spiritCard(m)}
            <small>{t(i === hud.active ? "Lead" : "Switch")}</small>
          </button>
        ))}
      </>
    ) : (
      <p>{t("Visit Professor Aster in Ember Lab.")}</p>
    );
  }
  const choose = panel.startsWith("Choose");
  return (choose ? db.species.slice(0, 3) : [...db.species, ...db.foes]).map((s, i) => (
    <button
      className="wide"
      key={i}
      disabled={!choose}
      onClick={() => send({ Choose: i })}
    >
      <img
        className={!choose && !hud.seen[i] ? "silhouette" : ""}
        src={portrait(i, hud.meta.roster[i]?.evo || 0)}
        alt={t(s.name)}
      />
      <div>
        <strong style={{ color: s.color }}>
          {choose || hud.seen[i] ? t(s.name) : "???"}
        </strong>{" "}
        · {t(db.types[s.kind])} {hud.seen[i] === 2 ? "✓" : ""}
        <br />
        {t(choose ? s.note : s.home)}
      </div>
    </button>
  ));
}

function RingSvg({ ratio, color }: { ratio: number; color: string }) {
  const r = 29;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, ratio));
  return (
    <svg className="ring-svg" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="3.5" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={circ * (1 - clamped)}
        transform="rotate(-90 32 32)"
      />
    </svg>
  );
}

function Joystick() {
  const updateJoy = (cx: number, cy: number, zone: HTMLDivElement) => {
    const dx = cx - joyOriginX;
    const dy = cy - joyOriginY;
    const maxR = 42;
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, d);
    const ang = Math.atan2(dy, dx);
    const kx = d > 0 ? Math.cos(ang) * clamped : 0;
    const ky = d > 0 ? Math.sin(ang) * clamped : 0;
    joyX = kx / maxR;
    joyY = ky / maxR;
    const ring = zone.firstElementChild as HTMLElement | null;
    if (!ring) return;
    const knob = ring.querySelector(".joy-knob") as HTMLElement | null;
    const dir = ring.querySelector(".joy-dir") as HTMLElement | null;
    if (knob) knob.style.transform = `translate(${kx}px, ${ky}px)`;
    if (dir) {
      dir.style.opacity = d > 6 ? String(Math.min(1, clamped / maxR)) : "0";
      dir.style.transform = `rotate(${(ang * 180) / Math.PI}deg)`;
    }
  };
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const zone = e.currentTarget;
    zone.setPointerCapture(e.pointerId);
    joyPointer = e.pointerId;
    const zRect = zone.getBoundingClientRect();
    const ox = Math.max(46, Math.min(zRect.width - 46, e.clientX - zRect.left));
    const oy = Math.max(46, Math.min(zRect.height - 46, e.clientY - zRect.top));
    joyOriginX = zRect.left + ox;
    joyOriginY = zRect.top + oy;
    const ring = zone.firstElementChild as HTMLElement | null;
    if (ring) {
      ring.classList.add("dragging");
      ring.style.left = `${ox}px`;
      ring.style.top = `${oy}px`;
      ring.style.bottom = "auto";
    }
    updateJoy(e.clientX, e.clientY, zone);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointer !== e.pointerId) return;
    updateJoy(e.clientX, e.clientY, e.currentTarget);
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointer !== e.pointerId) return;
    joyPointer = null;
    joyX = 0;
    joyY = 0;
    const ring = e.currentTarget.firstElementChild as HTMLElement | null;
    if (!ring) return;
    ring.classList.remove("dragging");
    ring.style.left = "";
    ring.style.top = "";
    ring.style.bottom = "";
    const knob = ring.querySelector(".joy-knob") as HTMLElement | null;
    const dir = ring.querySelector(".joy-dir") as HTMLElement | null;
    if (knob) knob.style.transform = "";
    if (dir) dir.style.opacity = "0";
  };
  return (
    <div
      className="joystick-zone"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div className="joy-ring joystick">
        <CompassDialSvg />
        <div className="joy-dir" />
        <div className="joy-knob" />
      </div>
    </div>
  );
}

function WildHud() {
  const xpPct = Math.min(100, (100 * hud.run_xp) / Math.max(1, hud.xp_next));
  const ultReady = hud.resonance >= 100;
  const activeMon = hud.team[hud.active];
  const lowHp = !!activeMon && activeMon.hp > 0 && activeMon.hp < activeMon.max * 0.3;
  return (
    <>
      <div
        className={
          "combat-vignette" +
          (lowHp ? " low-hp" : "") +
          (ultReady ? " ult-full" : "")
        }
        aria-hidden="true"
      />
      {levelFlash && <div className="lvlup-flash" aria-hidden="true" />}
      {bossBannerName && (
        <div className="boss-banner ornate-panel" role="alert">
          <CornerFiligree />
          <small>{t("Boss Approaching")}</small>
          <strong>{bossBannerName}</strong>
        </div>
      )}
      <canvas className="wild-radar" width={db.maps[2].rows[0].length*2} height={db.maps[2].rows.length*2} aria-label={language==="zh-CN"?"野外地图":"Wild map"}/>
      <div className="survivor-top">
        <div className="xp-wrap">
          <span className="lv-pill">Lv.{hud.run_level}</span>
          <div className="xp-bar">
            <div style={{ width: xpPct + "%" }} />
          </div>
          <span className="xp-text">
            {hud.run_xp}/{hud.xp_next}
          </span>
        </div>
        <div className="run-stats">
          <span className="pill">{formatTime(hud.elapsed)}</span>
          <span className="pill">
            {t("Wave")} {hud.wave}
          </span>
          <span className="pill">
            {language==="zh-CN" ? (hud.elapsed%40>=30 ? "狂潮" : "在场") : (hud.elapsed%40>=30 ? "Surge" : "Foes")} {hud.mob_count}
          </span>
          <span className="pill">
            {t("Kills")} {hud.kills}
          </span>
          <span className="pill">
            <Egg /> +{hud.collected_eggs_total}
          </span>
          <span className="pill shard-pill">
            <PixelShardIcon size={13} /> +{hud.earned_shards}
          </span>
          {hud.shield_hp > 0.5 && (
            <span className="pill shield-pill">
              <Shield /> {Math.round(hud.shield_hp)}
            </span>
          )}
          {hud.phenomenon > 0 && (
            <span className={"pill phen-pill phen-" + hud.phenomenon}>
              <Sparkles />{" "}
              {t(
                hud.phenomenon === 1
                  ? "Starfall Storm"
                  : hud.phenomenon === 2
                    ? "Blood Moon"
                    : "Tailwind Surge",
              )}{" "}
              {Math.ceil(hud.phenomenon_t)}s
            </span>
          )}
        </div>
        {(hud.synergies.length > 0 || hud.relics.length > 0) && (
          <div className="build-strip">
            {hud.synergies.map((sid) => {
              const s = db.synergies[sid];
              if (!s) return null;
              return (
                <span
                  key={"syn" + sid}
                  className="syn-chip"
                  style={{ "--element": palette[s.kind] } as React.CSSProperties}
                  title={`${t(s.name)} (${t(s.req)}): ${t(s.desc)}`}
                >
                  <PixelElementIcon kind={s.kind} size={12} />
                  {t(s.name)}
                </span>
              );
            })}
            {hud.relics.map((rid, idx) => {
              const r = db.relics[rid];
              if (!r) return null;
              return (
                <span
                  key={"rel" + rid + "_" + idx}
                  className="rel-chip"
                  style={{ "--element": palette[r.kind] } as React.CSSProperties}
                  title={`${t(r.name)}: ${t(r.desc)}`}
                >
                  <PixelElementIcon kind={r.kind} size={12} />
                </span>
              );
            })}
          </div>
        )}
        {hud.boss && (
          <div
            className={
              "boss-bar ornate" +
              (hud.boss.enraged ? " enraged" : "") +
              (hud.boss.broken ? " broken" : "")
            }
          >
            <CornerFiligree />
            <strong>
              <Crown />{" "}
              {hud.boss.mini_boss ? `${t("MINI-BOSS")} · ` : `${t("Boss")} · `}
              {t(db.species[hud.boss.species].name)}
              {hud.boss.enraged ? ` · ${t("Enraged")}` : ""}
              {hud.boss.broken && (
                <span className="boss-broken-tag">{t("BROKEN +75% DMG")}</span>
              )}
            </strong>
            <div className="boss-break-row">
              {!hud.boss.broken && hud.boss.shield_max > 0 && (
                <span className="boss-shield-badge">
                  <Shield /> {hud.boss.shield}/{hud.boss.shield_max}
                </span>
              )}
              {hud.boss.weak_mask > 0 && (
                <span className="boss-weak-list">
                  {[0, 1, 2, 3, 4, 5, 6, 7]
                    .filter((k) => (hud.boss!.weak_mask & (1 << k)) !== 0)
                    .map((k) => (
                      <PixelElementIcon key={k} kind={k} size={14} />
                    ))}
                </span>
              )}
            </div>
            <div className="bar">
              <div
                style={{
                  width: (100 * hud.boss.hp) / Math.max(1, hud.boss.max_hp) + "%",
                  background: hud.boss.broken
                    ? "linear-gradient(90deg, #ffe066, #fff6b8, #ffb833)"
                    : hud.boss.enraged
                      ? "linear-gradient(90deg, #ff1e56, #ff9933)"
                      : "linear-gradient(90deg, #b82947, #ff6b4a, #ffd67a)",
                }}
              />
            </div>
          </div>
        )}
      </div>

      <nav>
        <button
          aria-label={t("Return to Village")}
          title={t("Return to Village")}
          onClick={() => send("ReturnVillage")}
        >
          <Home />
        </button>
        <button aria-label={t("Sound")} onClick={toggleSound}>
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button aria-label={t("Pause")} onClick={back}>
          <Pause />
        </button>
      </nav>

      {/* Spirit Focus Card + Switch Dock */}
      <div className="spirit-dock">
        {hud.team[hud.active] && (() => {
          const act = hud.team[hud.active];
          const actSp = db.species[act.id];
          const actHpPct = Math.min(100, (100 * act.hp) / Math.max(1, act.max));
          const shieldPct = Math.min(100, (100 * hud.shield_hp) / Math.max(1, act.max));
          return (
            <div
              className="active-hud-card"
              style={{ "--element": palette[actSp.kind] } as React.CSSProperties}
            >
              <img src={portrait(act.id, act.evo, act.shiny)} alt={t(actSp.evolutions[act.evo])} />
              <div className="active-hud-info">
                <div className="active-hud-title">
                  <strong>{t(actSp.evolutions[act.evo])}</strong>
                  {hud.haste_active && <span className="buff-chip haste">{t("Haste")}</span>}
                  {hud.tag_active && <span className="buff-chip tag">{t("Tag")}</span>}
                </div>
                <div className="active-hp-bar">
                  <div
                    className="hp-fill"
                    style={{
                      width: actHpPct + "%",
                      background: act.hp < act.max * 0.3 ? "#ff6e66" : "#7be5ab",
                    }}
                  />
                  {hud.shield_hp > 0.5 && (
                    <div className="shield-fill" style={{ width: shieldPct + "%" }} />
                  )}
                </div>
                <small>
                  {Math.ceil(act.hp)}/{act.max}
                  {hud.shield_hp > 0.5 ? ` +${Math.round(hud.shield_hp)}` : ""}
                </small>
              </div>
            </div>
          );
        })()}
        <div className="spirit-row">
          {hud.team.map((m, i) => {
            const isAct = i === hud.active;
            const healing = !isAct && m.hp > 0 && m.hp < m.max;
            const hpPct = (100 * m.hp) / Math.max(1, m.max);
            const assistPct = Math.min(100, hud.assist_charge[i] ?? 0);
            const assistReady = !isAct && m.hp > 0 && assistPct >= 100;
            return (
              <button
                key={m.uid}
                className={
                  "spirit-slot" +
                  (isAct ? " current" : "") +
                  (assistReady ? " assist-ready" : "") +
                  (isAct && (hud.haste_active || hud.tag_active) ? " buffed" : "") +
                  (m.hp <= 0 ? " fainted" : "") +
                  (healing ? " healing" : "")
                }
                style={{ "--element": palette[db.species[m.id].kind] } as React.CSSProperties}
                disabled={m.hp <= 0}
                onClick={() => send({ Switch: i })}
                title={
                  assistReady
                    ? `${t(db.species[m.id].evolutions[m.evo])} [${i + 1}] · ${t("Assist Ready")}`
                    : `${t(db.species[m.id].evolutions[m.evo])} [${i + 1}]`
                }
              >
                <span className="slot-key">{i + 1}</span>
                {assistReady ? (
                  <span className="slot-assist-tag">Q</span>
                ) : (
                  <span className="slot-stars">{"★".repeat(m.stars)}</span>
                )}
                <img src={portrait(m.id, m.evo, m.shiny)} alt={t(db.species[m.id].name)} />
                <div className="mini-bar">
                  <div
                    style={{
                      width: hpPct + "%",
                      background: m.hp < m.max * 0.3 ? "#ff6e66" : "#7be5ab",
                    }}
                  />
                </div>
                {!isAct && m.hp > 0 && (
                  <div className="assist-bar">
                    <div style={{ width: assistPct + "%" }} />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Skills + Dash + Resonance Ultimate Dock (6+6 Slots) */}
      <div className="skill-dock">
        <div className="skill-row skill-row-6">
          {Array.from({ length: 6 }, (_, i) => {
            const slot = hud.active_skills[i];
            if (!slot)
              return (
                <div className="skill-slot empty" key={"a" + i}>
                  <Shield />
                </div>
              );
            const def = db.active_skills[slot.id];
            const evolved = slot.level >= 6;
            return (
              <div
                className={"skill-slot active-skill" + (evolved ? " evolved" : "")}
                style={{ "--element": palette[def.kind] } as React.CSSProperties}
                key={"a" + i}
                title={
                  evolved
                    ? `★ ${t(def.evolved_name)}: ${t(def.evolved_desc)}`
                    : `${t(def.name)} Lv.${slot.level}: ${t(def.desc)}`
                }
              >
                <div
                  className="cd-overlay"
                  style={{ height: Math.round(slot.cd_ratio * 100) + "%" }}
                />
                {elemIcon(def.kind, 18)}
                <small>{evolved ? "★MAX" : `Lv.${slot.level}`}</small>
              </div>
            );
          })}
        </div>
        <div className="skill-row skill-row-6">
          {Array.from({ length: 6 }, (_, i) => {
            const slot = hud.passive_skills[i];
            if (!slot)
              return (
                <div className="skill-slot empty" key={"p" + i}>
                  <Sparkles />
                </div>
              );
            const def = db.passive_skills[slot.id];
            return (
              <div
                className="skill-slot passive-skill"
                key={"p" + i}
                title={`${t(def.name)} Lv.${slot.level}: ${t(def.desc)}`}
              >
                {passiveIcon(def.stat)}
                <small>Lv.{slot.level}</small>
              </div>
            );
          })}
        </div>
        <div className="action-row">
          <button
            className={"ult-btn" + (ultReady ? " ready" : "")}
            disabled={!ultReady}
            onClick={() => send("Ultimate")}
          >
            <div
              className="cd-overlay"
              style={{ height: Math.round((1 - hud.resonance / 100) * 100) + "%" }}
            />
            <Sparkles />
            <span>
              {t("Resonance Burst")} {Math.floor(hud.resonance)}%
            </span>
            <kbd>E</kbd>
          </button>
          <button
            className={"dash-btn" + (hud.dash_cd_ratio > 0 ? " cooling" : "")}
            onClick={() => (dashQueued = true)}
          >
            <div
              className="cd-overlay"
              style={{ height: Math.round(hud.dash_cd_ratio * 100) + "%" }}
            />
            <Wind />
            <span>{t("Dash")}</span>
            <kbd>Space</kbd>
          </button>
        </div>
      </div>

      {/* Mobile controls */}
      <Joystick />
      {(() => {
        const nextIdx = hud.team.findIndex((m, i) => i !== hud.active && m.hp > 0);
        const nextM = nextIdx >= 0 ? hud.team[nextIdx] : null;
        const nextAssistReady = nextIdx >= 0 && (hud.assist_charge[nextIdx] ?? 0) >= 100;
        return (
          <>
            {hud.team.length > 1 && nextM && (
              <button
                className={"action wild-switch" + (nextAssistReady ? " assist-ready" : "")}
                aria-label={t("Switch Spirit")}
                onPointerDown={(e) => {
                  e.preventDefault();
                  send("CycleSpirit");
                }}
              >
                <RingSvg
                  ratio={nextAssistReady ? 1 : (hud.assist_charge[nextIdx] ?? 0) / 100}
                  color={nextAssistReady ? "#fff07a" : hud.switch_cd_ratio > 0 ? "#8ef4de99" : "#ffe28a"}
                />
                <img src={portrait(nextM.id, nextM.evo, nextM.shiny)} alt={t(db.species[nextM.id].name)} />
                <span className="act-lbl">{nextAssistReady ? t("Assist Ready") : t("Swap")}</span>
              </button>
            )}
            <button
              className={"action wild-ult" + (ultReady ? " ready" : "")}
              aria-label={t("Resonance Burst")}
              disabled={!ultReady}
              onPointerDown={(e) => {
                e.preventDefault();
                send("Ultimate");
              }}
            >
              <RingSvg ratio={hud.resonance / 100} color={ultReady ? "#fff07a" : "#ffcf55"} />
              <Sparkles />
              <span className="act-lbl">{t("Burst")}</span>
            </button>
            <button
              className={"action wild-dash" + (hud.dash_cd_ratio > 0 ? " cooling" : "")}
              aria-label={t("Dash")}
              onPointerDown={(e) => {
                e.preventDefault();
                dashQueued = true;
              }}
            >
              <RingSvg
                ratio={1 - hud.dash_cd_ratio}
                color={hud.dash_cd_ratio > 0 ? "#8ef4de88" : "#70ffe0"}
              />
              <Wind />
              <span className="act-lbl">{t("Dash")}</span>
            </button>
          </>
        );
      })()}

      {/* Level Up Draft Modal (Tarot / Crest Cards) */}
      {hud.status === "LevelUp" && (
        <div className="shade">
          <section className="draft-modal ornate-panel">
            <CornerFiligree />
            <h2>
              <span>
                <Sparkles /> {t("Level Up! Choose a Skill")} · Lv.{hud.run_level}
              </span>
              {hud.rerolls_left > 0 && (
                <button
                  className="reroll-btn"
                  onClick={() => send("RerollUpgrade")}
                >
                  <RefreshCw /> {t("Reroll")} ({hud.rerolls_left})
                </button>
              )}
            </h2>
            <CrestDivider className="tight" />
            <div className="draft-grid">
              {hud.level_choices.map((ch, idx) => {
                if (ch.kind === "HealBonus") {
                  return (
                    <button
                      key={"h" + idx}
                      className="draft-card bonus tarot"
                      onClick={() => send({ PickUpgrade: idx })}
                    >
                      <CornerFiligree />
                      <div className="draft-top">
                        <span className="draft-badge">{t("BONUS")}</span>
                      </div>
                      <div className="draft-emblem">
                        <Heart />
                      </div>
                      <strong>{t("Restored health · +5% ATK")}</strong>
                      <p>{t("Restore 40% team HP and gain +5% ATK permanently")}</p>
                      <kbd>{idx + 1}</kbd>
                    </button>
                  );
                }
                if (ch.kind === "EvolveActive") {
                  const def = db.active_skills[ch.id];
                  return (
                    <button
                      key={"evo" + ch.id}
                      className="draft-card evolved tarot"
                      style={{ "--element": palette[def.kind] } as React.CSSProperties}
                      onClick={() => send({ PickUpgrade: idx })}
                    >
                      <CornerFiligree />
                      <div className="draft-top">
                        <span className="draft-badge">★ {t("EVOLVE")}</span>
                        <span className="draft-lv">Lv.5 → ★MAX</span>
                      </div>
                      <div className="draft-emblem">{elemIcon(def.kind, 28)}</div>
                      <strong>{t(def.evolved_name)}</strong>
                      <p>{t(def.evolved_desc)}</p>
                      <kbd>{idx + 1}</kbd>
                    </button>
                  );
                }
                const isAct = ch.kind === "Active";
                const def = isAct
                  ? db.active_skills[ch.id]
                  : db.passive_skills[ch.id];
                const tint = isAct
                  ? palette[db.active_skills[ch.id].kind]
                  : "#ffda86";
                const pairPassive = isAct
                  ? db.passive_skills[db.active_skills[ch.id].pair_passive]
                  : null;
                const pairOwned =
                  isAct &&
                  hud.passive_skills.some(
                    (p) => p.id === db.active_skills[ch.id].pair_passive,
                  );
                return (
                  <button
                    key={ch.kind + ch.id}
                    className={"draft-card tarot " + (isAct ? "is-act" : "is-pas")}
                    style={{ "--element": tint } as React.CSSProperties}
                    onClick={() => send({ PickUpgrade: idx })}
                  >
                    <CornerFiligree />
                    <div className="draft-top">
                      <span className="draft-badge">
                        {t(isAct ? "ACTIVE" : "PASSIVE")}
                      </span>
                      <span className="draft-lv">
                        {ch.next_level === 1
                          ? t("NEW")
                          : `Lv.${ch.next_level - 1} → Lv.${ch.next_level}`}
                      </span>
                    </div>
                    <div className="draft-emblem">
                      {isAct
                        ? elemIcon(db.active_skills[ch.id].kind, 26)
                        : passiveIcon(db.passive_skills[ch.id].stat)}
                    </div>
                    <strong>{t(def.name)}</strong>
                    <p>{t(def.desc)}</p>
                    {pairPassive && (
                      <small className={"pair-hint" + (pairOwned ? " ready" : "")}>
                        {t("Pair:")} {t(pairPassive.name)}
                        {pairOwned ? ` · ${t("✓ Evo Ready")}` : ""}
                      </small>
                    )}
                    <kbd>{idx + 1}</kbd>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Relic Blessing Draft Modal */}
      {hud.status === "RelicDraft" && (
        <div className="shade">
          <section className="draft-modal relic-modal ornate-panel">
            <CornerFiligree />
            <h2>
              <span>
                <Crown /> {t("Relic Blessing")} · {t("Choose 1 Relic Blessing")}
              </span>
              {hud.rerolls_left > 0 && (
                <button
                  className="reroll-btn"
                  onClick={() => send("RerollUpgrade")}
                >
                  <RefreshCw /> {t("Reroll")} ({hud.rerolls_left})
                </button>
              )}
            </h2>
            <CrestDivider className="tight" />
            <div className="draft-grid">
              {hud.relic_choices.map((rid, idx) => {
                const rel = db.relics[rid];
                if (!rel) return null;
                const tint = palette[rel.kind] || "#ffda86";
                return (
                  <button
                    key={"rel" + rid + "_" + idx}
                    className="draft-card relic tarot"
                    style={{ "--element": tint } as React.CSSProperties}
                    onClick={() => send({ PickUpgrade: idx })}
                  >
                    <CornerFiligree />
                    <div className="draft-top">
                      <span className="draft-badge">{t("Relics")}</span>
                    </div>
                    <div className="draft-emblem">{elemIcon(rel.kind, 28)}</div>
                    <strong>{t(rel.name)}</strong>
                    <p>{t(rel.desc)}</p>
                    <kbd>{idx + 1}</kbd>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Victory / Defeat Summary Modal */}
      {(hud.status === "Victory" || hud.status === "Defeat") && (
        <div className="shade">
          <section
            className={
              "summary-modal ornate-panel " +
              (hud.status === "Victory" ? "victory" : "defeat")
            }
          >
            <CornerFiligree />
            <h2>
              <span>
                {hud.status === "Victory" ? <Crown /> : <Shield />}
                {hud.status === "Victory"
                  ? t("Victory · Wind Crest Won!")
                  : t("Defeated · All Spirits Fainted")}
              </span>
            </h2>
            <CrestDivider className="tight" />
            <div className="summary-stats">
              <div>
                <small>{t("Survived")}</small>
                <strong>{formatTime(hud.elapsed)}</strong>
              </div>
              <div>
                <small>{t("Wave")}</small>
                <strong>{hud.wave}</strong>
              </div>
              <div>
                <small>{t("Kills")}</small>
                <strong>{hud.kills}</strong>
              </div>
              <div>
                <small>{t("Shards")}</small>
                <strong>+{hud.earned_shards}</strong>
              </div>
              <div>
                <small>{t("Eggs")}</small>
                <strong>+{hud.collected_eggs_total}</strong>
              </div>
              <div>
                <small>{t("Graze!")}</small>
                <strong>{hud.graze_count}</strong>
              </div>
            </div>
            <div className="row">
              {hud.status === "Victory" && (
                <button
                  className="btn-gold"
                  onClick={() => send("ContinueEndless")}
                >
                  <Play /> {t("Continue Endless")}
                </button>
              )}
              <button
                className="btn-gold"
                onClick={() => openSanctuary("incubator")}
              >
                <Sparkles /> {t("Sanctuary")}
              </button>
              <button onClick={() => send("RestartRun")}>
                <RotateCcw /> {t("Retry Wild")}
              </button>
              <button onClick={() => send("ReturnVillage")}>
                <Home /> {t("Return to Village")}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

function TitleScreen() {
  const canContinue = hasSave || hud.team.length > 0;
  return (
    <div className={"title-screen" + (titleExiting ? " exiting" : "")}>
      <div className="title-top">
        <button
          className="title-chip"
          onClick={() => {
            setLocale(language === "zh-CN" ? "en" : "zh-CN");
            render();
          }}
        >
          {language === "zh-CN" ? "EN" : "中文"}
        </button>
        <button
          className="title-chip"
          aria-label={t("Sound")}
          onClick={toggleSound}
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
      </div>
      <div className="title-hero">
        <TitleCrest />
        <small className="title-kicker">{t("FIRST LIGHT")}</small>
        <h1 className="title-main">{t("LUMEN VALE")}</h1>
        <p className="title-sub">{t("Lumen Vale • First Light")}</p>
        <CrestDivider />
        <button className="title-cta" onClick={enterGame}>
          <Play />
          <span>{t(canContinue ? "Continue Journey" : "Begin Journey")}</span>
        </button>
        <div className="title-secondary">
          {hasSave && (
            <button onClick={() => open("Save & load")}>
              <Save /> {t("Load Save")}
            </button>
          )}
          <button onClick={() => open("Settings")}>
            <Settings /> {t("Settings")}
          </button>
        </div>
        <small className="title-hint">
          {t("Press Enter or click to enter the vale")}
        </small>
      </div>
    </div>
  );
}

function App() {
  const hour = Math.floor(hud.minutes / 60);
  const inWild = hud.map === 2;
  const eggTotal = totalEggs(hud.meta);
  const sanctAlert = hasSanctuaryAlert(hud.meta);

  return (
    <>
      {onTitle ? (
        <TitleScreen />
      ) : inWild ? (
        <WildHud />
      ) : (
        <>
          <header>
            <div className="location">
              <Compass />
              <div>
                <small>{t("LUMEN VALE")}</small>
                <h1>{t(db.maps[hud.map].name)}</h1>
              </div>
            </div>
            <div className="clock">
              {hour >= 6 && hour < 18 ? <Sun /> : <Moon />}
              {String(hour).padStart(2, "0")}:
              {String(hud.minutes % 60).padStart(2, "0")}
            </div>
            {hud.team.length > 0 && (
              <div className="hub-currencies">
                <button
                  className="pill shard-pill"
                  onClick={() => openSanctuary("upgrades")}
                >
                  <PixelShardIcon size={14} /> {hud.meta.shards}
                </button>
                <button
                  className="pill"
                  onClick={() => openSanctuary("incubator")}
                >
                  <Egg /> {eggTotal}
                </button>
              </div>
            )}
          </header>
          <nav>
            <button
              title={t("Sanctuary")}
              aria-label={t("Sanctuary")}
              className={sanctAlert ? "has-badge" : ""}
              onClick={() => openSanctuary("incubator")}
            >
              <Sparkles />
            </button>
            <button
              title={t("Field guide")}
              aria-label={t("Field guide")}
              onClick={() => open("Field guide")}
            >
              <BookOpen />
            </button>
            <button aria-label={t("Sound")} onClick={toggleSound}>
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button aria-label={t("Menu")} onClick={back}>
              <Menu />
            </button>
          </nav>
          <footer>
            <div className="footer-left">
              <button className="quest" onClick={() => open("Journal")}>
                <div className="diamond">
                  <Sparkles />
                </div>
                <div>
                  <small>{t("FIRST LIGHT")}</small>
                  <div>{t(db.quests[hud.quest])}</div>
                </div>
              </button>
              {hud.team.length > 0 && (
                <>
                  <button
                    className={"sanct-cta" + (sanctAlert ? " has-badge" : "")}
                    onClick={() => openSanctuary(eggTotal > 0 ? "incubator" : "squad")}
                  >
                    <Egg />
                    {t("Sanctuary")}
                    {eggTotal > 0 ? ` (${eggTotal})` : ""}
                  </button>
                  <div className="threat-picker">
                    {db.threat_tiers.map((tier) => (
                      <button
                        key={tier.id}
                        disabled={tier.id > hud.meta.threat_unlocked}
                        className={hud.meta.selected_threat === tier.id ? "active" : ""}
                        title={t(tier.name) + " · " + t(tier.desc)}
                        onClick={() => send({ SetThreat: tier.id })}
                      >
                        {["I", "II", "III"][tier.id]}
                      </button>
                    ))}
                  </div>
                  <button
                    className="wild-cta"
                    onClick={() => send("EnterWild")}
                  >
                    <Swords />
                    {t("Enter Wild Battle")}
                  </button>
                </>
              )}
            </div>
            <div className="keys">
              <kbd>WASD</kbd> {t("Move")}{" "}
              <button onClick={() => send("Talk")}>
                <kbd>E</kbd>
                {t("Interact")}
              </button>
              <kbd>Esc</kbd> {t("Menu")}
            </div>
          </footer>
          {hud.near_npc && !panel && (
            <button className="talk" onClick={() => send("Talk")}>
              {"E · " + t("Interact")}
            </button>
          )}
          <Joystick />
          <button className="action" onClick={() => send("Talk")}>
            A
          </button>
        </>
      )}

      {panel && (
        <div className="shade" onClick={back}>
          <section
            className={
              "ornate-panel" +
              (panel === "Sanctuary"
                ? " sanctuary-modal"
                : panel === "Menu"
                  ? " menu-modal"
                  : "")
            }
            onClick={(e) => e.stopPropagation()}
          >
            <CornerFiligree />
            <h2>
              <span>{t(panel)}</span>
              <button aria-label={t("Close")} onClick={back}>
                <X />
              </button>
            </h2>
            {panelContent()}
          </section>
        </div>
      )}

      {note && (
        <div role="status" className={inWild ? "toast casting" : "toast"}>
          {note}
        </div>
      )}
    </>
  );
}

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(k)) {
    e.preventDefault();
  }
  if (k === "escape") {
    back();
    return;
  }
  if (onTitle && !panel) {
    if (k === "enter" || k === " ") enterGame();
    return;
  }
  if (hud.status === "LevelUp" || hud.status === "RelicDraft") {
    if (["1", "2", "3"].includes(k)) {
      send({ PickUpgrade: Number(k) - 1 });
    } else if (k === "r") {
      send("RerollUpgrade");
    }
    return;
  }
  if (hud.map === 2 && !panel && hud.status === "Fighting") {
    if (k === " " || k === "shift") {
      dashQueued = true;
      return;
    }
    if (k === "e" || k === "r") {
      send("Ultimate");
      return;
    }
    if (k === "q" || k === "tab") {
      send("CycleSpirit");
      return;
    }
    if (["1", "2", "3", "4", "5", "6"].includes(k)) {
      const idx = Number(k) - 1;
      if (idx < hud.team.length) send({ Switch: idx });
      return;
    }
  }
  if (!panel && hud.map !== 2 && (k === "e" || k === "enter")) {
    send("Talk");
    return;
  }
  if (panel && (k === "enter" || k === " ")) {
    if (document.activeElement?.closest("section")) {
      (document.activeElement as HTMLElement).click();
    }
    return;
  }
  heldKeys.add(k);
});

window.addEventListener("keyup", (e) => {
  heldKeys.delete(e.key.toLowerCase());
});

window.addEventListener("blur", () => {
  heldKeys.clear();
  joyX = joyY = 0;
  joyPointer = null;
});

let padBtns = "";
setInterval(() => {
  if (document.hidden) return;
  const pad = navigator.getGamepads?.()[0];
  if (!pad) return;
  const cur = pad.buttons[0]?.pressed
    ? "a"
    : pad.buttons[1]?.pressed || pad.buttons[9]?.pressed
      ? "b"
      : pad.buttons[4]?.pressed || pad.buttons[5]?.pressed
        ? "q"
        : pad.buttons[3]?.pressed
          ? "y"
          : "";
  if (cur !== padBtns) {
    padBtns = cur;
    if (cur === "a") {
      if (hud.map === 2 && !panel && hud.status === "Fighting") {
        dashQueued = true;
      } else if (!panel && hud.map !== 2) {
        send("Talk");
      }
    } else if (cur === "b") {
      back();
    } else if (cur === "q" && hud.map === 2 && !panel) {
      send("CycleSpirit");
    } else if (cur === "y" && hud.map === 2 && !panel) {
      send("Ultimate");
    }
  }
}, 40);

setInterval(() => {
  const s = document.getElementById("stats");
  if (s) s.textContent = t(view.stats());
}, 600);

for (const event of ["keydown", "pointerdown"]) {
  window.addEventListener(event, () => pal.play(sound), { once: true });
}
pal.lifecycle(
  () => save(),
  back,
  () => sound,
);

try {
  const s = await pal.read(0);
  if (s && core.load(s)) {
    hud = readHud();
    hasSave = true;
  }
} catch {
  toast("Storage unavailable");
}
setInterval(() => {
  if (!document.hidden) save();
}, 15000);

render();
