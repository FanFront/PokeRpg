import React from "react";
import { createRoot } from "react-dom/client";
import {
  Compass,
  Sun,
  Moon,
  Maximize,
  Sparkles,
  Shield,
  Wind,
} from "lucide-react";
import init, { Engine, type Command } from "./pkg/game_wasm";
import db from "../../../content/data/vale.json";
import { world, type FrameBuffers, type WorldOverlay } from "./world";
import type { DamagePopup } from "./effects";
import { spirit, egg as eggArt, preloadSprites, preloadTiles } from "./art";
import {
  PixelElementIcon,
  PixelShardIcon,
  PixelCoreIcon,
  PixelStatIcon,
  PixelSetIcon,
  PixelUiIcon,
  TitleCrest,
  CrestDivider,
  CornerFiligree,
  CompassDialSvg,
} from "./uiArt";
import * as pal from "./platform";
import { setMusicIntensity, resolveMusicIntensity } from "./music";
import { sfx } from "./sfx";
import { language, setLocale, t, palette } from "./i18n";
import { CombatEffects, MoveGuide } from "./CombatEffects";
import { vfxSettings } from "./vfxSettings";
import "./style.css";
import { Hint, Threat, Timeline, resumeTips, reviewTips, observe, padInput, showTip } from "./Journey";
import { Training, receipt } from "./Training";
import { BuddyPanel, ShiftDock } from "./BuddyPanel";
import { PIKACHU, EEVEE, isBuddy, looks } from "./buddy";
import { growth, readySpirits, tr } from "./growth";
import { Expedition } from "./Expedition";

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

export interface MilestoneView {
  id: number;
  key: string;
  category: string;
  title: string;
  desc: string;
  progress: number;
  target: number;
  reward_shards: number;
  done: boolean;
  claimed: boolean;
}

export interface MetaSnapshot {
  buddies: { outfit: number; costumes: number[]; stones: number[] };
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
  extractions_completed: number;
  best_extraction_mult: number;
  discovered_awakenings: number;
  discovered_keystones: number;
  shrine_pacts_completed: number;
  milestones: MilestoneView[];
  sigils?: number[];
  facilities?: number[];
  crest_tiers?: number[];
  equipped_crest?: number | null;
  start_biome?: number;
  bounties?: {
    template_id: number;
    biome: number | null;
    progress: number;
    target: number;
    claimed: boolean;
    reward_shards: number;
    reward_egg: number | null;
  }[];
  bounty_rerolls_used?: number;
  bounty_reroll_cost?: number;
  dispatches?: { species: number; biome: number }[];
  max_dispatches?: number;
  last_dispatch_report?: {
    species: number;
    biome: number;
    practice_gain: number;
    shards_gain: number;
    egg_species: number | null;
    nature_unlocked: number | null;
  }[];
  apex_kills?: number[];
  tier_clears?: number;
}

interface AwakenOffer {
  kind: "awaken_t1" | "awaken_t2" | "keystone_overload" | "bonus_stats";
  species: number;
  branch: number;
  tier: number;
  keystone_id: number;
}

interface ShrineOffer {
  kind: "blood_awaken" | "transmute_relic" | "frenzy_trial";
  species: number;
  branch: number;
  tier: number;
  sacrifice_relic: number | null;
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
  apex_lord?: number | null;
  apex_p2?: boolean;
  molten_armor?: boolean;
  channel_t?: number;
  channel_kind?: number;
  vuln_t?: number;
}

export interface DamageEntry {
  kind: "spirit" | "skill" | "awakening" | "keystone" | "reaction" | "other";
  id: number;
  elem: number;
  damage: number;
}

export interface DamageRecap {
  total: number;
  breaks: number;
  reactions: number;
  entries: DamageEntry[];
}

export interface TerrainBuffView {
  shore: boolean;
  ambush_t: number;
  lantern: boolean;
}

export interface PoiView {
  kind: "shrine" | "treasure" | "shard_cluster" | "cursed_obelisk" | "bounty_target" | "pact_shrine";
  x: number;
  y: number;
  progress: number;
  hp: number;
  max_hp: number;
  species: number | null;
  timer: number;
  elem: number;
}

export interface ExtractionView {
  x: number;
  y: number;
  timer: number;
  max_timer: number;
  progress: number;
  mult: number;
  bonus_preview: number;
}

export interface HudSnapshot {
  shift: { form: number; remaining: number; cooldown: number };
  report: null | {
    cores: number[];
    practice: number[] | null;
    first_crest: boolean;
    unlocked: number | null;
    recap: DamageRecap | null;
    extracted: boolean;
    extraction_mult: number;
    extraction_bonus_shards: number;
    awakenings?: [number, number, number][];
    keystone?: [number, boolean] | null;
  };
  milestones: number[];
  next_target: ["mini" | "region" | "endless", number] | null;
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
  status: "Exploring" | "Fighting" | "LevelUp" | "RelicDraft" | "AwakenDraft" | "KeystoneDraft" | "ShrineDraft" | "RouteDraft" | "Victory" | "Defeat";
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
  banishes_left: number;
  earned_shards: number;
  collected_eggs_total: number;
  graze_count: number;
  threat_tier: number;
  endless: boolean;
  boss_kills: number;
  enemy_scale: number;
  auto_cast: boolean;
  assist_charge: number[];
  relics: number[];
  relic_choices: number[];
  relic_tag_counts: number[];
  synergies: number[];
  phenomenon: number;
  phenomenon_t: number;
  shrine: [number, number, number] | null;
  treasure_pos: [number, number] | null;
  poi: PoiView | null;
  extraction: ExtractionView | null;
  extraction_mult: number;
  extraction_next_cd: number;
  terrain_buff: TerrainBuffView;
  awakenings: number[];
  awaken_tiers: number[];
  keystone: number | null;
  keystone_overloaded: boolean;
  awaken_choices: AwakenOffer[];
  keystone_choices: number[];
  shrine_choices: ShrineOffer[];
  frenzy_trial_t: number;
  act?: number;
  route_modifier?: number | null;
  route_choices?: { map_id: number; modifier_id: number; next_boss_species: number; next_boss_weak_mask: number; stay_current?: boolean; is_apex?: boolean }[];
  camp_budget?: number;
  camp_buys_left?: number;
  camp_offers?: { kind: number; target_id: number; cost: number; purchased: boolean; label: string; desc: string }[];
  earned_sigils?: number[];
  contraptions?: { kind: number; x: number; y: number; ready: boolean; cd_ratio: number }[];
  context_prompt?: { kind: string; ready: boolean; cd_ratio: number; species?: number | null; contraption_kind?: number | null };
  roaming_pos?: [number, number, number] | null;
  bond_count?: number;
  captured_count?: number;
  boss: BossView | null;
  meta: MetaSnapshot;
}

const isDraftStatus = (s: HudSnapshot["status"]) =>
  s === "LevelUp" ||
  s === "RelicDraft" ||
  s === "AwakenDraft" ||
  s === "KeystoneDraft" ||
  s === "ShrineDraft" ||
  s === "RouteDraft";

const wasm = await init();
await Promise.all([preloadSprites(), preloadTiles()]);
const core = new Engine(Math.floor(Math.random() * 4294967296));
const readHud = (): HudSnapshot => JSON.parse(core.hud());

let hud = readHud();
let panel = "";
let sanctTab: "incubator" | "squad" | "upgrades" | "bounties" | "dispatch" | "village" | "milestones" = "incubator";
let selDispatchBiome = 0;
let guideTab: "spirits" | "codex" = "spirits";
let prevExtActive = false;
let prevExtProgress = 0;
let prevExtracted = false;
let selUpgrade = 0;
let selSpecies = 0;
let selEgg = -1;
let menuTab: "actions" | "build" = "actions";
let selRelic = 0;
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
let lastHaptic = 0;
function syncMusicIntensity() {
  setMusicIntensity(
    resolveMusicIntensity({
      map: hud.map,
      status: hud.status,
      elapsed: hud.elapsed,
      phenomenon: hud.phenomenon,
      phenomenonT: hud.phenomenon_t,
      hasBoss: hud.boss !== null,
      paused:
        onTitle ||
        panel !== "" ||
        (hud.map >= 2 && hud.status !== "Fighting"),
      onTitle,
      hasPanel: panel !== "",
    }),
  );
}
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

let autoCastPref = false;
let hasAutoCastPref = false;
try {
  const savedAuto = localStorage.getItem("vale.autocast");
  if (savedAuto === "1" || savedAuto === "0") {
    autoCastPref = savedAuto === "1";
    hasAutoCastPref = true;
  }
} catch {}

function syncAutoCastPref() {
  if (!hasAutoCastPref) return;
  core.send({ SetAutoCast: autoCastPref });
  hud = readHud();
}

function toggleAutoCast(next?: boolean) {
  autoCastPref = typeof next === "boolean" ? next : !hud.auto_cast;
  hasAutoCastPref = true;
  try {
    localStorage.setItem("vale.autocast", autoCastPref ? "1" : "0");
  } catch {}
  send({ SetAutoCast: autoCastPref });
}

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
  const e = s === PIKACHU ? hud.meta.buddies.outfit : s === EEVEE ? (hud.map >= 2 ? hud.shift.form : 0) : Math.min(2, Math.max(0, evo));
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
  const mapRows = db.maps[hud.map]?.rows ?? db.maps[2].rows;
  const expectedW = mapRows[0].length * 2;
  const expectedH = mapRows.length * 2;
  if (canvas.width !== expectedW || canvas.height !== expectedH) {
    canvas.width = expectedW;
    canvas.height = expectedH;
    radarBase = undefined;
  }
  if (!radarBase || (radarBase as any).datasetMap !== hud.map) {
    radarBase = document.createElement("canvas");
    radarBase.width = canvas.width;
    radarBase.height = canvas.height;
    (radarBase as any).datasetMap = hud.map;
    const base = radarBase.getContext("2d")!;
    mapRows.forEach((row, y) =>
      [...row].forEach((tile, x) => {
        if (tile === "~") base.fillStyle = hud.map === 3 ? "#c84b1e" : hud.map === 4 ? "#67b7dc" : "#2f6b8c";
        else if (tile === "T" || tile === "#") base.fillStyle = hud.map === 3 ? "#2c1916" : hud.map === 4 ? "#2e485c" : hud.map === 5 ? "#262244" : x > 62 && y < 35 ? "#5b3b24" : "#153336";
        else if (tile === "O") base.fillStyle = "#6f7f7d";
        else if (tile === "U") base.fillStyle = hud.map === 4 ? "#bfefff" : "#c2b394";
        else if (tile === "=") base.fillStyle = hud.map === 3 ? "#6b554c" : hud.map === 5 ? "#564b7a" : "#967448";
        else if (tile === "g") base.fillStyle = hud.map === 3 ? "#4b2c25" : hud.map === 4 ? "#8db8ce" : hud.map === 5 ? "#3f3868" : "#24533c";
        else if (tile === "i") base.fillStyle = "#ffd66b";
        else {
          if (hud.map === 3) base.fillStyle = "#4c2620";
          else if (hud.map === 4) base.fillStyle = "#52788f";
          else if (hud.map === 5) base.fillStyle = "#2f2a4f";
          else {
            const inRuins = x >= 42 && x <= 68 && y >= 24 && y <= 48;
            const inAutumn = x >= 63 && y <= 34;
            const inSouth = y >= 46;
            base.fillStyle = inRuins
              ? "#44574c"
              : inAutumn
                ? "#515636"
                : inSouth
                  ? "#2b5944"
                  : "#325c48";
          }
        }
        base.fillRect(x * 2, y * 2, 2, 2);
      }),
    );
  }
  ctx.drawImage(radarBase, 0, 0);
  const mark = (x: number, y: number, size: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x * 2 + 1 - size / 2), Math.round(y * 2 + 1 - size / 2), size, size);
  };
  for (const c of hud.contraptions ?? []) {
    mark(c.x, c.y, c.ready ? 5 : 3, c.ready ? "#6bf5ff" : "#447788");
  }
  if (hud.roaming_pos) {
    mark(hud.roaming_pos[0], hud.roaming_pos[1], 6, hud.roaming_pos[2] > 0.5 ? "#ffe552" : "#ff7af5");
  }
  for (let i = 0; i < enemies.length; i += 15) {
    const rare = enemies[i + 5] & 3;
    const isBounty = (enemies[i + 5] & 2048) !== 0;
    if (isBounty) continue;
    mark(enemies[i + 2], enemies[i + 3], rare ? 7 : 3, rare ? "#ff9438" : "#ff525e");
  }
  if (hud.shrine) mark(hud.shrine[0], hud.shrine[1], 8, "#91f9ff");
  if (hud.treasure_pos) mark(hud.treasure_pos[0], hud.treasure_pos[1], 8, "#ffe359");
  if (hud.poi) {
    const px = Math.round(hud.poi.x * 2 + 1);
    const py = Math.round(hud.poi.y * 2 + 1);
    if (hud.poi.kind === "shard_cluster") {
      // Aqua diamond with bright center
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#102332";
      ctx.fillRect(-5, -5, 10, 10);
      ctx.fillStyle = "#5cf2ff";
      ctx.fillRect(-4, -4, 8, 8);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-1.5, -1.5, 3, 3);
      ctx.restore();
    } else if (hud.poi.kind === "cursed_obelisk") {
      // Magenta-violet outlined circle
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#e05cff";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#1b1026";
      ctx.stroke();
    } else if (hud.poi.kind === "bounty_target") {
      // Crimson-gold crosshair ring
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ff6242";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffe27a";
      ctx.stroke();
      ctx.fillStyle = "#ffe27a";
      ctx.fillRect(px - 1, py - 1, 2, 2);
    } else if (hud.poi.kind === "pact_shrine") {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#241422";
      ctx.fillRect(-5.5, -5.5, 11, 11);
      ctx.fillStyle = "#ffbe55";
      ctx.fillRect(-4, -4, 8, 8);
      ctx.fillStyle = "#e84a76";
      ctx.fillRect(-2, -2, 4, 4);
      ctx.restore();
    }
  }
  if (hud.extraction) {
    const ex = Math.round(hud.extraction.x * 2 + 1);
    const ey = Math.round(hud.extraction.y * 2 + 1);
    const pulseR = 7.5 + Math.sin(performance.now() * 0.01) * 1.5;
    ctx.beginPath();
    ctx.arc(ex, ey, pulseR, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(92, 242, 232, 0.9)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#092426";
    ctx.fillRect(-5.5, -5.5, 11, 11);
    ctx.fillStyle = "#5cf2e8";
    ctx.fillRect(-4.5, -4.5, 9, 9);
    ctx.fillStyle = "#ffe47a";
    ctx.fillRect(-2.5, -2.5, 5, 5);
    ctx.restore();
  }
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
    moves: new Float32Array(mem,core.moves_ptr(),core.moves_len()),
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
const upgradeCost = (id: number, lv: number) =>
  db.meta_upgrades[id].base_cost + db.meta_upgrades[id].cost_step * lv;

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
  syncAutoCastPref();
  hud = readHud();
  resumeTips(hud);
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

function clearControls() {
  joyPointer = null;
  dashQueued = false;
  heldKeys.clear();
  joyX = joyY = 0;
}

function open(s: string) {
  const prev = panel;
  clearControls();
  if (s !== "Menu") menuTab = "actions";
  panel = s;
  if (s !== prev && !onTitle) {
    sfx.playUi(s ? "click" : "back");
  }
  syncMusicIntensity();
  render();
}

function openSanctuary(tab: "incubator" | "squad" | "upgrades" | "bounties" | "dispatch" | "village" | "milestones" = "incubator") {
  sanctTab = tab;
  if (tab === "squad" && hud.meta.squad.length > 0 && !hud.meta.roster[selSpecies]?.unlocked) {
    selSpecies = hud.meta.squad[0];
  }
  open("Sanctuary");
}

function back() {
  if (isDraftStatus(hud.status)) return;
  if (panel) {
    open(panel === "Move guide" ? "Field guide" : "");
  } else {
    menuTab = "actions";
    open("Menu");
  }
}

// Commands run between ticks. Copy their transient events before tick clears them.
const commandMoves:number[]=[];
const commandFx: number[] = [];
const emptyFx = new Float32Array(0);

function send(c: Command) {
  const before = hud;
  if (before.report) clearControls();
  const events = core.send(c);
  const moves=new Float32Array(wasm.memory.buffer,core.moves_ptr(),core.moves_len());
  for(let i=0;i<moves.length;i+=16) if(moves[i+5]===2)commandMoves.push(...moves.subarray(i,i+16))
  if (core.fx_len()) {
    const fx = new Float32Array(wasm.memory.buffer, core.fx_ptr(), core.fx_len());
    for (const n of fx) commandFx.push(n);
  }
  hud = readHud();
  view.setVillageFacilities(hud.meta.facilities ?? [0, 0, 0, 0], hud.map);
  observe(before, hud);
  if (c === "EnterWild" || c === "RestartRun" || c === "ContinueEndless") {
    sfx.playUi("enter");
  } else if (c === "ReturnVillage" || c === "SkipRelic") {
    sfx.playUi("back");
  } else if (c === "Talk") {
    sfx.playUi("interact");
    if (before.map === 0 && hud.map === 0 && hud.team.length > 0) {
      if (before.near_npc === "R") openSanctuary("bounties");
      else if (before.near_npc === "M") openSanctuary("dispatch");
      else if (before.near_npc === "N") openSanctuary("village");
    }
  } else if (c === "RerollUpgrade" || c === "RefundMeta" || c === "RerollBounties") {
    sfx.playUi("click");
  } else if (c === "HatchAllEggs") {
    sfx.playUi("card");
  } else if (c === "ClaimAllMilestones") {
    sfx.playUi("relic");
  } else if (typeof c === "object") {
    if ("CampBuy" in c || "UpgradeFacility" in c || "ForgeCrest" in c || "ClaimBounty" in c) {
      sfx.playUi("relic");
    }
    if ("PickUpgrade" in c) {
      sfx.playUi(before.status === "RelicDraft" ? "relic" : "card");
    } else if ("ClaimMilestone" in c) {
      sfx.playUi("relic");
    } else if (
      "Choose" in c ||
      "HatchEgg" in c ||
      "BuyMeta" in c || "Bond" in c || "Transform" in c || "Wear" in c ||
      "EvolveSpirit" in c ||
      "Train" in c
    ) {
      sfx.playUi("card");
    } else if (
      "SetLead" in c ||
      "ToggleSquad" in c ||
      "SetThreat" in c ||
      "EquipPath" in c ||
      "SetAutoCast" in c ||
      "BanishUpgrade" in c
    ) {
      sfx.playUi("click");
    }
  }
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
    clearControls();
    panel = "";
    menuTab = "actions";
  }
  syncMusicIntensity();
  const change = receipt(c, before, hud);
  if (change || events.length) {
    toast(change || events.join(" "));
  } else {
    render();
  }
  if (
    (typeof c === "object" && ("Train" in c || "EquipPath" in c || "Wear" in c || "Bond" in c || "Transform" in c)) ||
    before.status !== hud.status || before.report !== null ||
    before.meta.selected_threat !== hud.meta.selected_threat ||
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

const passiveIcon = (stat: string, size = 20) => (
  <PixelStatIcon stat={stat} size={size} />
);

function enterGame() {
  if (!onTitle || titleExiting) return;
  sfx.unlock();
  sfx.playUi("enter");
  titleExiting = true;
  view.setTitleCamera(false);
  syncMusicIntensity();
  render();
  window.setTimeout(() => {
    onTitle = false;
    titleExiting = false;
    syncMusicIntensity();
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
const WAYPOINT_POOL = 6;
const waypointNodes = Array.from({ length: WAYPOINT_POOL }, () => {
  const el = document.createElement("div");
  el.className = "event-waypoint";
  el.style.display = "none";
  overlayLayer.appendChild(el);
  return el;
});

function updateOverlay(data: WorldOverlay) {
  const show = !onTitle && !panel && hud.map >= 2 && hud.status === "Fighting";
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
      let label = "";
      if (w.kind === "extraction") {
        const multTxt = (w.mult ?? 1.25).toFixed(2).replace(/\.?0+$/, "");
        el.style.setProperty("--element", "#5cf2e8");
        if (w.progress > 0.01) {
          label = `◈ ${t("Extraction")} ${Math.round(w.progress * 100)}%`;
        } else {
          const timerTxt = w.timer !== undefined && w.timer > 0 ? ` · ${Math.ceil(w.timer)}s` : "";
          label = `◈ ${t("Extraction")} ×${multTxt}${timerTxt}`;
        }
      } else if (w.kind === "shrine") {
        const pct = Math.round(w.progress * 100);
        el.style.setProperty("--element", palette[w.elem] || "#ffe275");
        label = pct > 0 ? `${t("Shrine")} ${pct}%` : t("Shrine");
      } else if (w.kind === "shard_cluster") {
        const pct = Math.round(w.progress * 100);
        el.style.setProperty("--element", "#5cf2ff");
        label = `◆ ${t("Shard Cluster")} ${pct}%`;
      } else if (w.kind === "cursed_obelisk") {
        const pct = Math.round(w.progress * 100);
        el.style.setProperty("--element", "#e05cff");
        label = pct > 0 ? `▲ ${t("Cursed Obelisk")} ${pct}%` : `▲ ${t("Cursed Obelisk")}`;
      } else if (w.kind === "pact_shrine") {
        const pct = Math.round(w.progress * 100);
        el.style.setProperty("--element", "#ffbe55");
        label = pct > 0 ? `✦ ${t("Pact Shrine")} ${pct}%` : `✦ ${t("Pact Shrine")}`;
      } else if (w.kind === "bounty_target") {
        el.style.setProperty("--element", "#ff6b4a");
        const spName =
          w.species !== undefined && db.species[w.species]
            ? t(db.species[w.species].name)
            : "";
        const timerTxt = w.timer !== undefined && w.timer > 0 ? ` ${Math.ceil(w.timer)}s` : "";
        label = `◎ ${t("Bounty")}${spName ? " " + spName : ""}${timerTxt}`;
      } else {
        el.style.setProperty("--element", "#ffe26a");
        label = `✦ ${t("Treasure")}`;
      }
      if (!w.onScreen) {
        const deg = ((w.angle * 180) / Math.PI).toFixed(1);
        el.innerHTML = `<span class="wp-label">${label}</span><span class="wp-arrow" style="transform:rotate(${deg}deg)">▸</span>`;
      } else {
        el.textContent = label;
      }
    }
  }
  for (; wi < WAYPOINT_POOL; wi++) waypointNodes[wi].style.display = "none";
}

const view = world(
  document.querySelector("canvas")!,
  (dt) => {
    tickPopups(dt);
    const paused = onTitle || panel !== "" || (hud.map >= 2 && hud.status !== "Fighting");
    const [mx, my] = paused ? [0, 0] : readMoveVector();
    const dash = !paused && dashQueued;
    dashQueued = false;

    const beforeMap = hud.map;
    const beforeStatus = hud.status;
    const beforeEggs = hud.collected_eggs_total;
    const beforeWon = hud.won;
    const events = paused ? [] : core.tick(dt, mx, my, dash);
    const bufs = getBuffers();
    bufs.paused=paused;
    bufs.phenomenon = hud.phenomenon;
    bufs.phenomenonT = hud.phenomenon_t;
    bufs.poi = hud.poi;
    bufs.extraction = hud.extraction;
    if(paused){
      bufs.fx=emptyFx;
      let end=bufs.moves.length;
      while(end>=16&&bufs.moves[end-11]===2)end-=16;
      bufs.moves=bufs.moves.subarray(0,end)
    }
    if(commandMoves.length){
      const merged=new Float32Array(bufs.moves.length+commandMoves.length);
      merged.set(bufs.moves);merged.set(commandMoves,bufs.moves.length);
      bufs.moves=merged;commandMoves.length=0
    }
    if (commandFx.length) {
      const combined = new Float32Array(commandFx.length + bufs.fx.length);
      combined.set(commandFx);
      combined.set(bufs.fx, commandFx.length);
      commandFx.length = 0;
      bufs.fx = combined;
    }
    if (!paused && bufs.fx.length > 0) {
      sfx.processFx(bufs.fx);
      for (let i = 0; i + 7 < bufs.fx.length; i += 8) {
        const k = Math.floor(bufs.fx[i]);
        const v = bufs.fx[i + 7];
        if ((k === 10 && Math.round(v) === 9) || (k === 14 && v >= 0.5)) {
          const hNow = performance.now();
          if (hNow - lastHaptic > 140) {
            lastHaptic = hNow;
            pal.vibrate();
          }
          break;
        }
      }
    }

    const now = performance.now();
    if (events.length || bufs.player[14] > 0.5 || now - lastHudPush > 90) {
      if (!paused && vfxSettings.shake > 0 && bufs.player[14] > 0.7 && hud.map >= 2) {
        view?.hit();
        pal.vibrate();
      }
      const previous = hud;
      hud = readHud();
      bufs.poi = hud.poi;
      bufs.extraction = hud.extraction;
      const extActive = !!hud.extraction;
      const extProg = hud.extraction?.progress ?? 0;
      const extDone = !!hud.report?.extracted;
      if (!paused && hud.map >= 2) {
        if (extDone && !prevExtracted) {
          sfx.playExtraction("complete");
        } else if (extActive && !prevExtActive) {
          sfx.playExtraction("open");
        } else if (extActive && extProg > prevExtProgress + 0.005) {
          sfx.playExtraction("charge", extProg);
        }
      }
      prevExtActive = extActive;
      prevExtProgress = extProg;
      prevExtracted = extDone;
      if (!paused) observe(previous, hud, !!(mx || my));
      if (beforeStatus !== hud.status) clearControls();
      syncMusicIntensity();
      if (hud.map >= 2) updateRadar(bufs);
      // Trigger boss arrival banner
      const curBossSp = hud.boss ? hud.boss.species : -1;
      if (hud.map >= 2 && curBossSp >= 0 && curBossSp !== lastBossSp) {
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
  () => panel === "Move guide",
);
quality = view.initial;
view.setTitleCamera(true);

function toggleSound() {
  sound = !sound;
  pal.play(sound);
  sfx.setEnabled(sound);
  if (sound) {
    sfx.unlock();
    sfx.playUi("toggle");
  }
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
        {m.hp} / {m.max} HP · {t(db.types[sp.kind])} · {isBuddy(m.id) ? tr("搭档", "Buddy") : t(`Stage ${m.evo}`)}
      </div>
    </div>
  );
}

function SanctuaryContent() {
  const meta = hud.meta;
  const eggsSum = totalEggs(meta);
  const milestones = meta.milestones ?? [];
  const claimableCount = milestones.filter((m) => m.done && !m.claimed).length;
  const claimedCount = milestones.filter((m) => m.claimed).length;
  // Ensure valid selections
  const availEggs = db.species
    .map((sp, i) => ({ sp, i, cnt: meta.eggs[i] || 0 }))
    .filter((x) => x.cnt > 0);
  if (availEggs.length > 0 && !availEggs.some((x) => x.i === selEgg)) {
    selEgg = availEggs[0].i;
  }
  if (selSpecies < 0 || selSpecies >= db.species.length) selSpecies = 0;
  if (selUpgrade < 0 || selUpgrade >= db.meta_upgrades.length) selUpgrade = 0;

  return (
    <>
      <div className="sanct-head">
        <span className="pill shard-pill">
          <PixelShardIcon size={14} /> {meta.shards}
        </span>
        <span className="pill">
          <PixelUiIcon name="egg" size={14} /> {eggsSum}
        </span>
        <span className="pill">
          <PixelUiIcon name="crown" size={14} /> {meta.best_wave}
        </span>
        <span className="pill">
          <PixelUiIcon name="users" size={14} /> {meta.squad.length}/{meta.max_squad}
        </span>
      </div>
      <div className="tabs jrpg-tabs four-tabs">
        <button
          className={sanctTab === "incubator" ? "active" : ""}
          onClick={() => {
            sanctTab = "incubator";
            sfx.playUi("click");
            render();
          }}
        >
          <PixelUiIcon name="egg" size={14} />
          <span>{t("Incubator")}{eggsSum > 0 ? ` (${eggsSum})` : ""}</span>
        </button>
        <button
          className={sanctTab === "squad" ? "active" : ""}
          onClick={() => {
            sanctTab = "squad";
            sfx.playUi("click");
            render();
          }}
        >
          <PixelUiIcon name="users" size={14} />
          <span>{t("Squad & Evolution")}</span>
        </button>
        <button
          className={sanctTab === "upgrades" ? "active" : ""}
          onClick={() => {
            sanctTab = "upgrades";
            sfx.playUi("click");
            render();
          }}
        >
          <PixelUiIcon name="sword" size={14} />
          <span>{t("Permanent Upgrades")}</span>
        </button>
        <button
          className={
            (sanctTab === "bounties" ? "active" : "") +
            ((hud.meta.bounties ?? []).some((b) => !b.claimed && b.progress >= b.target) ? " has-badge tab-claimable" : "")
          }
          onClick={() => {
            sanctTab = "bounties";
            sfx.playUi("click");
            render();
          }}
        >
          <PixelUiIcon name="flag" size={14} />
          <span>{t("Bounties")}</span>
        </button>
        <button
          className={sanctTab === "dispatch" ? "active" : ""}
          onClick={() => {
            sanctTab = "dispatch";
            sfx.playUi("click");
            render();
          }}
        >
          <PixelUiIcon name="users" size={14} />
          <span>{t("Dispatch")}</span>
        </button>
        <button
          className={sanctTab === "village" ? "active" : ""}
          onClick={() => {
            sanctTab = "village";
            sfx.playUi("click");
            render();
          }}
        >
          <PixelUiIcon name="crown" size={14} />
          <span>{t("Village")}</span>
        </button>
        <button
          className={
            (sanctTab === "milestones" ? "active" : "") +
            (claimableCount > 0 ? " has-badge tab-claimable" : "")
          }
          onClick={() => {
            sanctTab = "milestones";
            sfx.playUi("click");
            render();
          }}
        >
          <PixelUiIcon name="flag" size={14} />
          <span>{t("Milestones")}{claimableCount > 0 ? ` (${claimableCount})` : ""}</span>
        </button>
      </div>

      {sanctTab === "incubator" && (
        <div className="sanct-split">
          {availEggs.length > 0 ? (
            <>
              <div className="egg-grid">
                {availEggs.map(({ sp, i, cnt }) => {
                  const unlocked = meta.roster[i].unlocked;
                  return (
                    <button
                      key={i}
                      className={"egg-tile" + (selEgg === i ? " selected" : "")}
                      style={{ "--element": sp.color } as React.CSSProperties}
                      onClick={() => {
                        selEgg = i;
                        sfx.playUi("click");
                        render();
                      }}
                    >
                      <img src={eggIcons[i]} alt={t(sp.name)} />
                      <span className="tile-badge">×{cnt}</span>
                      {!unlocked && <span className="tile-new">NEW</span>}
                    </button>
                  );
                })}
              </div>
              {(() => {
                const cur = availEggs.find((x) => x.i === selEgg) ?? availEggs[0];
                const unlocked = meta.roster[cur.i].unlocked;
                return (
                  <div className="inspector-panel">
                    <div className="insp-head">
                      <img src={eggIcons[cur.i]} alt={t(cur.sp.name)} />
                      <div className="insp-title">
                        <strong style={{ color: cur.sp.color }}>{t(cur.sp.name)}</strong>
                        <small>
                          {t(db.types[cur.sp.kind])} · ×{cur.cnt} ·{" "}
                          {unlocked ? `+1 ${t("Cores")} · +5 ${t("Shards")}` : t("NEW")}
                        </small>
                      </div>
                    </div>
                    <div className="insp-actions">
                      <button className="btn-gold" onClick={() => send({ HatchEgg: cur.i })}>
                        <PixelUiIcon name="egg" size={14} /> {t("Hatch")}
                      </button>
                      <button onClick={() => send("HatchAllEggs")}>
                        <PixelUiIcon name="sparkles" size={14} /> {t("Hatch All")} ({eggsSum})
                      </button>
                    </div>
                  </div>
                );
              })()}
            </>
          ) : (
            <p className="empty-hint">
              {t("No eggs stored yet. Collect eggs dropped in Breeze Trail!")}
            </p>
          )}
        </div>
      )}

      {sanctTab === "squad" && (
        <div className="sanct-split">
          <div className="sanct-grid-col">
            {hud.synergies.length > 0 && (
              <div className="sanct-synergies compact">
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
                      <PixelElementIcon kind={s.kind} size={12} />
                      <strong>{t(s.name)}</strong>
                    </span>
                  );
                })}
              </div>
            )}
            <div className="roster-grid compact-grid">
              {db.species.map((sp, i) => {
                const rec = meta.roster[i];
                const inSquad = meta.squad.includes(i);
                const isLead = meta.squad[0] === i;
                const option = growth(meta, i);
                const canEvo = option.ready;
                return (
                  <button
                    key={i}
                    className={
                      "roster-tile" +
                      (rec.unlocked ? "" : " locked") +
                      (inSquad ? " deployed" : "") +
                      (selSpecies === i ? " selected" : "") +
                      (canEvo ? " ready-evo" : "")
                    }
                    style={{ "--element": sp.color } as React.CSSProperties}
                    onClick={() => {
                      selSpecies = i;
                      sfx.playUi("click");
                      render();
                    }}
                  >
                    <img
                      className={rec.unlocked ? "" : "silhouette"}
                      src={portrait(i, rec.evo)}
                      alt={rec.unlocked ? t(sp.evolutions[rec.evo]) : "???"}
                    />
                    {isLead && <span className="tile-crown">★</span>}
                    {inSquad && !isLead && <span className="tile-dep">●</span>}
                    {rec.unlocked && <span className="tile-lv">{isBuddy(i) ? tr("搭档", "Buddy") : option.label || "E" + rec.evo}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {(() => {
            const sp = db.species[selSpecies];
            const rec = meta.roster[selSpecies];
            const inSquad = meta.squad.includes(selSpecies);
            const isLead = meta.squad[0] === selSpecies;
            const option = growth(meta, selSpecies);
            const cost = option.evolution?.cost;
            const canEvo = option.evolve;
            const nextStar = db.progression.star_copies[rec.stars - 1];
            return (
              <div
                className="inspector-panel"
                style={{ "--element": sp.color } as React.CSSProperties}
              >
                <div className="insp-head">
                  <img
                    className={rec.unlocked ? "" : "silhouette"}
                    src={portrait(selSpecies, rec.evo)}
                    alt={rec.unlocked ? t(sp.evolutions[rec.evo]) : "???"}
                  />
                  <div className="insp-title">
                    <strong style={{ color: rec.unlocked ? sp.color : "#89a" }}>
                      {rec.unlocked ? t(sp.evolutions[rec.evo]) : t("Locked · Collect egg")}
                    </strong>
                    <small>
                      {t(db.types[sp.kind])}
                      {rec.unlocked && isBuddy(selSpecies) && tr(" · 初始搭档", " · Buddy")}
                      {rec.unlocked && !isBuddy(selSpecies) && ` · ${t(`Stage ${rec.evo}`)} · ${"★".repeat(rec.stars)}`}
                      {rec.unlocked && !isBuddy(selSpecies) && nextStar ? ` (${rec.star_progress}/${nextStar})` : ""}
                    </small>
                    {rec.unlocked && !isBuddy(selSpecies) && (
                      <div className="evo-chain">
                        {sp.evolutions.map((en, stageIdx) => (
                          <React.Fragment key={stageIdx}>
                            {stageIdx > 0 && <span className="evo-arrow">›</span>}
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
                    )}
                  </div>
                </div>
                {rec.unlocked ? (
                  <>
                    <div className="insp-meta">
                      <span className="trait-line">
                        {t(sp.trait)} · {t("Resonance Burst")}: {t(sp.ult_name)}
                      </span>
                      {cost && (
                        <div className="core-wrap">
                          <small className="core-lbl">
                            <PixelCoreIcon size={12} /> {rec.cores}/{cost[0]}
                          </small>
                          <div className="core-bar">
                            <div
                              style={{
                                width: Math.min(100, (100 * rec.cores) / cost[0]) + "%",
                              }}
                            />
                          </div>
                          <small className="core-lbl">
                            <PixelShardIcon size={12} /> {meta.shards}/{cost[1]}
                          </small>
                        </div>
                      )}
                    </div>
                    {isBuddy(selSpecies) && <BuddyPanel h={hud} id={selSpecies} send={send} />}
                    <Training h={hud} id={selSpecies} send={send} />
                    <div className="insp-actions">
                      <button
                        disabled={hud.map >= 2 || isLead}
                        onClick={() => send({ SetLead: selSpecies })}
                      >
                        {t(isLead ? "Lead" : "Set Lead")}
                      </button>
                      <button
                        disabled={
                          hud.map >= 2 ||
                          (inSquad && meta.squad.length <= 1) ||
                          (!inSquad && meta.squad.length >= meta.max_squad)
                        }
                        onClick={() => send({ ToggleSquad: selSpecies })}
                      >
                        {t(inSquad ? "Bench" : "Deploy")}
                      </button>
                      {!isBuddy(selSpecies) && <button
                        className={canEvo ? "btn-gold evolve-now" : ""}
                        disabled={!canEvo}
                        onClick={() => send({ EvolveSpirit: selSpecies })}
                      >
                        {cost ? `${t("Evolve")} (${cost[0]}/${cost[1]})` : t("Max Evo")}
                      </button>}
                    </div>
                  </>
                ) : (
                  <p className="muted">{t(sp.home)}</p>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {sanctTab === "upgrades" && (
        <div className="sanct-split">
          <div className="talent-grid">
            {db.meta_upgrades.map((u) => {
              const lv = meta.upgrades[u.id] || 0;
              const maxed = lv >= u.max_lv;
              const cost = upgradeCost(u.id, lv);
              const canBuy = !maxed && meta.shards >= cost;
              return (
                <button
                  key={u.id}
                  className={
                    "talent-tile" +
                    (selUpgrade === u.id ? " selected" : "") +
                    (maxed ? " maxed" : canBuy ? " affordable" : "")
                  }
                  onClick={() => {
                    selUpgrade = u.id;
                    sfx.playUi("click");
                    render();
                  }}
                >
                  <PixelStatIcon stat={u.stat} size={22} />
                  <span className="tile-lv">{lv}/{u.max_lv}</span>
                  <div className="mini-pips" aria-hidden="true">
                    {Array.from({ length: u.max_lv }, (_, pi) => (
                      <i key={pi} className={pi < lv ? "on" : ""} />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
          {(() => {
            const u = db.meta_upgrades[selUpgrade] ?? db.meta_upgrades[0];
            const lv = meta.upgrades[u.id] || 0;
            const maxed = lv >= u.max_lv;
            const cost = upgradeCost(u.id, lv);
            const canBuy = !maxed && meta.shards >= cost;
            return (
              <div className="inspector-panel">
                <div className="insp-head">
                  <div className="insp-icon-box">
                    <PixelStatIcon stat={u.stat} size={26} />
                  </div>
                  <div className="insp-title">
                    <strong>
                      {t(u.name)} <small className="gold">{lv}/{u.max_lv}</small>
                    </strong>
                    <div className="upgrade-pips" aria-hidden="true">
                      {Array.from({ length: u.max_lv }, (_, pi) => (
                        <span key={pi} className={pi < lv ? "pip filled" : "pip"} />
                      ))}
                    </div>
                  </div>
                </div>
                <p className="insp-desc">{t(u.desc)}</p>
                <div className="insp-actions">
                  <button
                    className={canBuy ? "btn-gold" : ""}
                    disabled={!canBuy}
                    onClick={() => send({ BuyMeta: u.id })}
                  >
                    {maxed ? (
                      t("Maxed")
                    ) : (
                      <>
                        {t("Upgrade")} · {cost} <PixelShardIcon size={13} />
                      </>
                    )}
                  </button>
                  <button
                    disabled={meta.upgrades.every((x) => x === 0)}
                    onClick={() => send("RefundMeta")}
                  >
                    <PixelUiIcon name="refresh" size={14} /> {t("Refund All")}
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {sanctTab === "bounties" && (
        <div className="village-panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <small>{language === "zh-CN" ? "所有悬赏自动追踪，回村一键领取" : "Auto-tracked during runs · Claim in village"}</small>
            <button
              type="button"
              className="btn small"
              disabled={hud.meta.shards < (hud.meta.bounty_reroll_cost ?? 15)}
              onClick={() => send("RerollBounties")}
            >
              {t("Reroll")} ({(hud.meta.bounty_reroll_cost ?? 15) === 0 ? (language === "zh-CN" ? "免费" : "Free") : `${hud.meta.bounty_reroll_cost ?? 15} Shards`})
            </button>
          </div>
          <div className="village-grid">
            {(hud.meta.bounties ?? []).map((b, idx) => {
              const tpl = ((db as any).bounty_templates ?? [])[b.template_id];
              const done = b.progress >= b.target && !b.claimed;
              const pct = Math.min(100, (100 * b.progress) / Math.max(1, b.target));
              return (
                <div key={idx} className={"bounty-card ornate-card" + (done ? " ready" : "")}>
                  <strong>{t(tpl?.title ?? "Bounty")}</strong>
                  <small>{tpl?.desc ?? ""}</small>
                  <div className="xp-bar" style={{ width: "100%", margin: "6px 0" }}>
                    <div style={{ width: pct + "%" }} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <small>{b.progress}/{b.target} · +{b.reward_shards} {b.reward_egg != null ? `+ Egg` : ""}</small>
                    <button
                      type="button"
                      className={"btn small" + (done ? " btn-gold" : "")}
                      disabled={!done}
                      onClick={() => send({ ClaimBounty: idx })}
                    >
                      {t("Claim")}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {sanctTab === "dispatch" && (
        <div className="village-panel">
          {(hud.meta.last_dispatch_report ?? []).length > 0 && (
            <div className="bounty-card ornate-card ready" style={{ marginBottom: 8 }}>
              <small>
                {language === "zh-CN" ? "上次派遣结算：" : "Last Dispatch Report: "}
                {(hud.meta.last_dispatch_report ?? [])
                  .map((r) => `${t(db.species[r.species]?.name ?? "")} +${r.practice_gain}修习 +${r.shards_gain}晶尘`)
                  .join(" · ")}
              </small>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <small>
              {language === "zh-CN"
                ? `派遣槽位 ${(hud.meta.dispatches ?? []).length}/${hud.meta.max_dispatches ?? 1} · 与出战编队互斥 · 存活≥160s或击破小首领结算`
                : `Slots ${(hud.meta.dispatches ?? []).length}/${hud.meta.max_dispatches ?? 1} · Bench only · Settles on ≥160s or mini-boss clear`}
            </small>
            <div style={{ display: "flex", gap: 4 }}>
              {[0, 1, 2, 3].map((bi) => (
                <button
                  key={bi}
                  type="button"
                  className={"btn small" + (selDispatchBiome === bi ? " active" : "")}
                  onClick={() => {
                    selDispatchBiome = bi;
                    render();
                  }}
                >
                  {t(db.maps[2 + bi]?.name ?? `B${bi}`).slice(0, 2)}
                </button>
              ))}
            </div>
          </div>
          <div className="village-grid" style={{ marginBottom: 8 }}>
            {(hud.meta.dispatches ?? []).map((d, slot) => (
              <div key={slot} className="bounty-card ornate-card">
                <strong>{t(db.species[d.species]?.name ?? "")}</strong>
                <small>{t(db.maps[2 + d.biome]?.name ?? "")}</small>
                <button type="button" className="btn small" onClick={() => send({ RecallDispatch: slot })}>
                  {t("Recall")}
                </button>
              </div>
            ))}
          </div>
          {(hud.meta.dispatches ?? []).length < (hud.meta.max_dispatches ?? 1) && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {hud.meta.roster
                .map((rec, sp) => ({ rec, sp }))
                .filter(
                  ({ rec, sp }) =>
                    rec.unlocked &&
                    !hud.meta.squad.includes(sp) &&
                    !(hud.meta.dispatches ?? []).some((d) => d.species === sp),
                )
                .map(({ sp }) => (
                  <button
                    key={sp}
                    type="button"
                    className="btn small"
                    onClick={() =>
                      send({
                        AssignDispatch: {
                          slot: (hud.meta.dispatches ?? []).length,
                          sp,
                          biome: selDispatchBiome,
                        },
                      })
                    }
                  >
                    {t(db.species[sp]?.name ?? "")} →
                  </button>
                ))}
            </div>
          )}
        </div>
      )}

      {sanctTab === "village" && (
        <div className="village-panel">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 8, fontSize: 12 }}>
            {((db as any).apex_lords ?? []).map((l: any, i: number) => (
              <span key={i} className="pill">
                ✦ {t(l.sigil_name)}: <strong>{hud.meta.sigils?.[i] ?? 0}</strong>
              </span>
            ))}
          </div>
          <div className="village-grid" style={{ marginBottom: 10 }}>
            {((db as any).village_facilities ?? []).map((f: any, i: number) => {
              const lv = hud.meta.facilities?.[i] ?? 0;
              const maxed = lv >= f.max_lv;
              const sCost = maxed ? 0 : f.shard_costs[lv];
              const gCost = maxed ? 0 : f.sigil_costs[lv];
              const sigName = ((db as any).apex_lords ?? [])[f.sigil_biome]?.sigil_name ?? "Sigil";
              const canUp = !maxed && hud.meta.shards >= sCost && (hud.meta.sigils?.[f.sigil_biome] ?? 0) >= gCost;
              return (
                <div key={i} className="bounty-card ornate-card">
                  <strong>{t(f.name)} Lv.{lv}/{f.max_lv}</strong>
                  <small>{maxed ? t("MAX") : f.descs[lv]}</small>
                  {!maxed && (
                    <button
                      type="button"
                      className={"btn small" + (canUp ? " btn-gold" : "")}
                      disabled={!canUp}
                      onClick={() => send({ UpgradeFacility: i })}
                    >
                      {t("Upgrade")} ({sCost} / {gCost}{t(sigName).slice(0, 2)})
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <div className="village-grid" style={{ marginBottom: 10 }}>
            {((db as any).apex_lords ?? []).map((l: any, i: number) => {
              const tier = hud.meta.crest_tiers?.[i] ?? 0;
              const eq = hud.meta.equipped_crest === i;
              const sCost = [40, 90, 160][tier] ?? 0;
              const gCost = [1, 2, 4][tier] ?? 0;
              const canForge = tier < 3 && hud.meta.shards >= sCost && (hud.meta.sigils?.[i] ?? 0) >= gCost;
              return (
                <div key={i} className={"bounty-card ornate-card" + (eq ? " ready" : "")}>
                  <strong>{t(l.crest_name)} {tier > 0 ? `T${tier}` : ""}</strong>
                  <small>{tier > 0 ? l.crest_tiers[tier - 1] : l.crest_tiers[0]}</small>
                  <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
                    {tier < 3 && (
                      <button
                        type="button"
                        className={"btn small" + (canForge ? " btn-gold" : "")}
                        disabled={!canForge}
                        onClick={() => send({ ForgeCrest: i })}
                      >
                        {t("Forge")} ({sCost}/{gCost})
                      </button>
                    )}
                    {tier > 0 && (
                      <button
                        type="button"
                        className={"btn small" + (eq ? " active" : "")}
                        onClick={() => send({ EquipCrest: eq ? undefined : i })}
                      >
                        {eq ? t("Equipped") : t("Equip")}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <small>{language === "zh-CN" ? "起始生态:" : "Start Biome:"}</small>
            {[2, 3, 4, 5].map((mId) => {
              const unlocked = mId === 2 || ((hud.meta.tier_clears ?? 0) & 1) !== 0;
              const active = (hud.meta.start_biome ?? 2) === mId;
              return (
                <button
                  key={mId}
                  type="button"
                  disabled={!unlocked}
                  className={"btn small" + (active ? " active" : "")}
                  onClick={() => send({ SetStartBiome: mId })}
                >
                  {t(db.maps[mId]?.name ?? `Biome ${mId}`)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {sanctTab === "milestones" && (
        <div className="ms-pane">
          <div className="ms-toolbar">
            <div className="ms-summary">
              <strong>
                {t("Milestones")} {claimedCount}/{milestones.length}
              </strong>
              {meta.best_extraction_mult >= 1.25 && (
                <small>
                  {t("Best Extraction")} ×
                  {meta.best_extraction_mult.toFixed(2).replace(/\.?0+$/, "")}
                </small>
              )}
            </div>
            <button
              className={"ms-claim-all" + (claimableCount > 0 ? " btn-gold" : "")}
              disabled={claimableCount === 0}
              onClick={() => send("ClaimAllMilestones")}
            >
              <PixelUiIcon name="sparkles" size={13} /> {t("Claim All")}
              {claimableCount > 0 ? ` (${claimableCount})` : ""}
            </button>
          </div>
          <div className="ms-list">
            {[...milestones]
              .sort((a, b) => {
                const rank = (m: MilestoneView) => (m.done && !m.claimed ? 0 : !m.claimed ? 1 : 2);
                return rank(a) - rank(b) || a.id - b.id;
              })
              .map((m) => {
                const pct = Math.min(100, Math.round((100 * m.progress) / Math.max(1, m.target)));
                const canClaim = m.done && !m.claimed;
                return (
                  <div
                    key={m.key}
                    className={
                      "ms-card" + (canClaim ? " ready" : m.claimed ? " claimed" : "")
                    }
                  >
                    <div className="ms-main">
                      <div className="ms-title-row">
                        <span className={`ms-cat cat-${m.category}`}>{t(m.category)}</span>
                        <strong>{t(m.title)}</strong>
                      </div>
                      <span className="ms-desc">{t(m.desc)}</span>
                      <div className="ms-prog-row">
                        <div className="ms-prog-bar" aria-hidden="true">
                          <div style={{ width: pct + "%" }} />
                        </div>
                        <span className="ms-prog-txt">
                          {m.progress}/{m.target}
                        </span>
                      </div>
                    </div>
                    <div className="ms-side">
                      <span className="ms-reward">
                        <PixelShardIcon size={13} /> +{m.reward_shards}
                      </span>
                      <button
                        className={"ms-claim-btn" + (canClaim ? " btn-gold" : "")}
                        disabled={!canClaim}
                        onClick={() => send({ ClaimMilestone: m.id })}
                      >
                        {m.claimed
                          ? t("Claimed")
                          : canClaim
                            ? t("Claim")
                            : t("In Progress")}
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </>
  );
}

function CurrentBuildView() {
  const safeRelIdx = hud.relics.length ? Math.min(selRelic, hud.relics.length - 1) : -1;
  const activeRelId = safeRelIdx >= 0 ? hud.relics[safeRelIdx] : -1;
  const activeRel = activeRelId >= 0 ? db.relics[activeRelId] : null;
  return (
    <div className="build-view">
      <div className="build-sec">
        <small className="build-hdr">{t("Active skills")} ({hud.active_skills.length}/6)</small>
        <div className="build-skill-grid">
          {Array.from({ length: 6 }, (_, i) => {
            const slot = hud.active_skills[i];
            if (!slot) return <div key={"ba" + i} className="bslot empty">—</div>;
            const def = db.active_skills[slot.id];
            const evo = slot.level >= 6;
            const pairOwned = hud.passive_skills.some((p) => p.id === def.pair_passive);
            return (
              <div
                key={"ba" + i}
                className={"bslot" + (evo ? " evo" : pairOwned ? " paired" : "")}
                style={{ "--element": palette[def.kind] } as React.CSSProperties}
              >
                <PixelElementIcon kind={def.kind} size={18} />
                <div className="bslot-txt">
                  <strong>{t(evo ? def.evolved_name : def.name)}</strong>
                  <small>{evo ? "★MAX" : `Lv.${slot.level}`}{!evo && pairOwned ? " · ✓" : ""}</small>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="build-sec">
        <small className="build-hdr">{t("Passive skills")} ({hud.passive_skills.length}/6)</small>
        <div className="build-skill-grid">
          {Array.from({ length: 6 }, (_, i) => {
            const slot = hud.passive_skills[i];
            if (!slot) return <div key={"bp" + i} className="bslot empty">—</div>;
            const def = db.passive_skills[slot.id];
            return (
              <div key={"bp" + i} className="bslot pas">
                <PixelStatIcon stat={def.stat} size={18} />
                <div className="bslot-txt">
                  <strong>{t(def.name)}</strong>
                  <small>Lv.{slot.level}</small>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="build-sec">
        <small className="build-hdr">{t("Set Bonus")}</small>
        <div className="set-prog-grid">
          {db.relic_sets.map((rs) => {
            const cnt = hud.relic_tag_counts[rs.id] ?? 0;
            const tier = cnt >= 4 ? 4 : cnt >= 2 ? 2 : 0;
            return (
              <div
                key={"rs" + rs.id}
                className={"set-chip" + (tier ? ` on t${tier}` : "")}
                style={{ "--element": palette[rs.kind] } as React.CSSProperties}
              >
                <PixelSetIcon tag={rs.id} size={13} />
                <strong>{t(rs.name)}</strong>
                <span className="set-cnt">{cnt}/4</span>
                {tier > 0 && (
                  <small>{t(tier >= 4 ? rs.bonus4 : rs.bonus2)}</small>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="build-sec">
        <small className="build-hdr">
          {t("Relics")} ({hud.relics.length}) · {t("Tap relic to inspect")}
        </small>
        {hud.relics.length > 0 ? (
          <>
            <div className="build-relic-grid">
              {hud.relics.map((rid, idx) => {
                const r = db.relics[rid];
                if (!r) return null;
                return (
                  <button
                    key={"br" + rid + "_" + idx}
                    className={`br-tile rarity-${r.rarity}` + (safeRelIdx === idx ? " selected" : "")}
                    style={{ "--element": palette[r.kind] } as React.CSSProperties}
                    onClick={() => {
                      selRelic = idx;
                      sfx.playUi("relic");
                      render();
                    }}
                  >
                    <PixelElementIcon kind={r.kind} size={18} />
                    {r.rarity === "cursed" && <span className="curse-dot">!</span>}
                  </button>
                );
              })}
            </div>
            {activeRel && (
              <div className={`relic-detail rarity-${activeRel.rarity}`}>
                <div className="rd-top">
                  <strong>{t(activeRel.name)}</strong>
                  <span className={`rarity-pill r-${activeRel.rarity}`}>{t(activeRel.rarity)}</span>
                  <span className="set-mini">
                    <PixelSetIcon tag={activeRel.tag} size={12} /> {t(db.relic_sets[activeRel.tag]?.name || "")}
                  </span>
                </div>
                <p>{t(activeRel.desc)}</p>
                {activeRel.curse && <small className="curse-line">⚠ {t("Curse")}: {t(activeRel.curse)}</small>}
              </div>
            )}
          </>
        ) : (
          <small className="muted">{t("No relics yet")}</small>
        )}
      </div>
    </div>
  );
}

function panelContent() {
  if (panel === "Sanctuary") return <SanctuaryContent />;
  if (panel === "Menu") {
    const inWild = hud.map >= 2;
    const lead = hud.team[hud.active] ?? hud.team[0];
    const leadSp = lead ? db.species[lead.id] : null;
    const eggsSum = totalEggs(hud.meta);
    const unlockedCnt = hud.meta.roster.filter((r) => r.unlocked).length;
    return (
      <div className="menu-shell">
        {inWild && (
          <div className="tabs jrpg-tabs two-tabs">
            <button
              className={menuTab === "actions" ? "active" : ""}
              onClick={() => {
                menuTab = "actions";
                render();
              }}
            >
              <PixelUiIcon name="pause" size={14} /> {t("Pause")}
            </button>
            <button
              className={menuTab === "build" ? "active" : ""}
              onClick={() => {
                menuTab = "build";
                render();
              }}
            >
              <PixelUiIcon name="build" size={14} /> {t("Current Build")}
            </button>
          </div>
        )}
        {inWild && menuTab === "build" ? (
          <CurrentBuildView />
        ) : (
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
                    <PixelUiIcon name="compass" size={26} />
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
                  <PixelUiIcon name="egg" size={13} /> {eggsSum}
                </span>
                <span className="pill">
                  <PixelUiIcon name="crown" size={13} /> {hud.meta.best_wave}
                </span>
                <span className="pill">
                  <PixelUiIcon name="book" size={13} /> {unlockedCnt}/{db.species.length}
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
                {inWild && (
                  <button className="btn-gold" onClick={() => open("")}>
                    <PixelUiIcon name="play" size={14} />
                    {t("Resume")}
                  </button>
                )}
                {inWild && (
                  <button onClick={() => send("ReturnVillage")}>
                    <PixelUiIcon name="home" size={14} />
                    {t("Return to Village")}
                  </button>
                )}
                {!inWild && hud.team.length > 0 && (
                  <button className="btn-gold" onClick={() => send("EnterWild")}>
                    <PixelUiIcon name="sword" size={14} />
                    {t("Enter Wild Battle")}
                  </button>
                )}
              </div>
              <CrestDivider className="tight" />
              <div className="grid">
                {(
                  [
                    ["Sanctuary", "sparkles"],
                    ["Party", "users"],
                    ["Field guide", "book"],
                    ["Journal", "flag"],
                    ["Save & load", "save"],
                    ["Settings", "settings"],
                  ] as const
                ).map(([s, icon]) => (
                  <button
                    key={s}
                    onClick={() => (s === "Sanctuary" ? openSanctuary("incubator") : open(s))}
                  >
                    <PixelUiIcon name={icon} size={15} />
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
                <PixelUiIcon name="compass" size={14} /> {t("Title Screen")}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }
  if (panel === "Journal") {
    const completed = [
      hud.map === 1 || hud.team.length > 0, hud.team.length > 0,
      hud.eggs_hatched > 0 || totalEggs(hud.meta) > 0, hud.eggs_hatched > 0,
      hud.meta.roster.some(r => r.evo > 0) || hud.meta.upgrades.some(Boolean),
      hud.won, hud.done, hud.meta.threat_unlocked >= 2, false,
    ];
    return db.quests.map((s, i) => (
      <p key={s} className={i === hud.quest ? "gold" : ""}>
        {i === hud.quest ? "◆ " : completed[i] ? "✓ " : "◇ "}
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
  if (panel === "Move guide") return <MoveGuide />;
  if (panel === "Settings") {
    return (
      <>
        <div className="row">
          <button onClick={() => { reviewTips(); toast(tr("已重新开启教学", "Tutorial tips enabled")); }}>
            {tr("重新查看教学", "Replay tutorial tips")}
          </button>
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
          <span className="setting-label">{t("Auto Burst & Assist")}</span>
          <button
            className={hud.auto_cast ? "active" : ""}
            onClick={() => toggleAutoCast(true)}
          >
            {t("On")}
          </button>
          <button
            className={!hud.auto_cast ? "active" : ""}
            onClick={() => toggleAutoCast(false)}
          >
            {t("Off")}
          </button>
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
        <h3 className="gold">{t("Combat effects")}</h3>
        <CombatEffects />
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
  const entries = (choose ? db.species.slice(0, 3) : [...db.species, ...db.foes]).map((s, i) => (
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
  if (choose) return entries;
  const popcnt = (n: number) => {
    let x = n;
    let c = 0;
    while (x) {
      c += x & 1;
      x = Math.floor(x / 2);
    }
    return c;
  };
  const discAwk = popcnt(hud.meta.discovered_awakenings ?? 0);
  const discKs = popcnt(hud.meta.discovered_keystones ?? 0);
  return (
    <>
      <div className="guide-tabs">
        <button
          className={guideTab === "spirits" ? "active" : ""}
          onClick={() => {
            guideTab = "spirits";
            render();
          }}
        >
          {t("Spirits")}
        </button>
        <button
          className={guideTab === "codex" ? "active" : ""}
          onClick={() => {
            guideTab = "codex";
            render();
          }}
        >
          {t("Awakenings & Keystones")} ({discAwk}/{db.awakenings.length} · {discKs}/6)
        </button>
      </div>
      {guideTab === "spirits" ? (
        <>
          <button className="btn-gold move-guide-entry" onClick={() => open("Move guide")}>
            <PixelUiIcon name="sword" size={16} /> {t("Move guide")}
          </button>
          {entries}
        </>
      ) : (
        <div className="codex-section">
          <h3>
            {t("Build Keystones")} ({discKs}/{db.keystones.length})
          </h3>
          {db.keystones.map((ks) => {
            const seen = ((hud.meta.discovered_keystones ?? 0) & (1 << ks.id)) !== 0;
            return (
              <div
                key={"cks" + ks.id}
                className={"codex-card" + (seen ? "" : " locked")}
                style={{ "--element": palette[ks.kind] || "#ffda86" } as React.CSSProperties}
              >
                <div className="codex-head">
                  {elemIcon(ks.kind, 16)}
                  <strong>{seen ? t(ks.name) : "???"}</strong>
                </div>
                {seen ? (
                  <>
                    <p className="keystone-bonus">+ {t(ks.bonus)}</p>
                    <p className="curse-line">⚠ {t(ks.cost)}</p>
                    <p className="keystone-overload">★ {t("Overload")}: {t(ks.overload)}</p>
                  </>
                ) : (
                  <p>{t("Forge in Wild at Wave 5+")}</p>
                )}
              </div>
            );
          })}
          <h3>
            {t("Spirit Awakenings")} ({discAwk}/{db.awakenings.length})
          </h3>
          {db.awakenings.map((aw) => {
            const seen = Math.floor((hud.meta.discovered_awakenings ?? 0) / 2 ** aw.id) % 2 === 1;
            const sp = db.species[aw.species];
            return (
              <div
                key={"caw" + aw.id}
                className={"codex-card" + (seen ? "" : " locked")}
                style={{ "--element": sp?.color || "#ffda86" } as React.CSSProperties}
              >
                <div className="codex-head">
                  <img
                    className={seen ? "" : "silhouette"}
                    src={portrait(aw.species, 0)}
                    alt=""
                  />
                  <strong>
                    {sp ? t(sp.name) : `#${aw.species}`} · {seen ? t(aw.name) : "???"}
                  </strong>
                </div>
                {seen ? (
                  <>
                    <p><b>T1:</b> {t(aw.t1_desc)}</p>
                    <p className="keystone-overload"><b>T2:</b> {t(aw.t2_desc)}</p>
                  </>
                ) : (
                  <p>{t("Awaken in Wild at Wave 2+")}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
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
  if (hud.report) return panel ? null : (
    <Expedition h={hud} portrait={portrait} time={formatTime(hud.elapsed)}
      act={cmd => { if (hud.report) send(cmd); }}
      preview={() => openSanctuary()}
      train={id => {
        if (!hud.report) return;
        const tab = id < 0 ? "incubator" : "squad";
        if (id >= 0) selSpecies = id;
        send("ReturnVillage");
        openSanctuary(tab);
      }} />
  );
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
      <canvas className="wild-radar" width={(db.maps[hud.map]?.rows[0].length ?? 108)*2} height={(db.maps[hud.map]?.rows.length ?? 72)*2} aria-label={language==="zh-CN"?"野外地图":"Wild map"}/>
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
          <span className="pill">
            {language === "zh-CN" ? `第${(hud.act ?? 0) + 1}幕` : `Act ${(hud.act ?? 0) + 1}`} · {t(db.maps[hud.map]?.name ?? "Breeze Trail")}
          </span>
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
            <PixelUiIcon name="egg" size={12} /> +{hud.collected_eggs_total}
          </span>
          <span className="pill shard-pill">
            <PixelShardIcon size={13} /> +{hud.earned_shards}
          </span>
          {hud.shield_hp > 0.5 && (
            <span className="pill shield-pill">
              <PixelStatIcon stat="shield" size={12} /> {Math.round(hud.shield_hp)}
            </span>
          )}
          {hud.endless && (
            <span className="pill endless-pill">
              <PixelUiIcon name="crown" size={12} /> {t("Endless")} ×{hud.enemy_scale.toFixed(1)}
            </span>
          )}
          {hud.endless && (() => {
            const multTxt = (hud.extraction_mult || 1.25).toFixed(2).replace(/\.?0+$/, "");
            const ext = hud.extraction;
            return (
              <span className={"pill extract-pill" + (ext ? " active" : "")}>
                <PixelUiIcon name="compass" size={12} />{" "}
                {t("Extraction")} {multTxt}x
                {ext
                  ? ext.progress > 0.01
                    ? ` · ${Math.round(ext.progress * 100)}%`
                    : ` · ${Math.ceil(ext.timer)}s`
                  : hud.extraction_next_cd > 0
                    ? ` · ${Math.ceil(hud.extraction_next_cd)}s`
                    : ""}
              </span>
            );
          })()}
          {hud.phenomenon > 0 && (
            <span className={"pill phen-pill phen-" + hud.phenomenon}>
              <PixelUiIcon name="sparkles" size={12} />{" "}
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
          {hud.terrain_buff?.shore && (
            <span className="pill terrain-pill t-shore">
              <PixelElementIcon kind={1} size={11} /> {t("Shore Mist")}
            </span>
          )}
          {hud.terrain_buff?.ambush_t > 0.05 && (
            <span className="pill terrain-pill t-ambush">
              <PixelElementIcon kind={2} size={11} /> {t("Grass Ambush")}{" "}
              {Math.ceil(hud.terrain_buff.ambush_t)}s
            </span>
          )}
          {hud.terrain_buff?.lantern && (
            <span className="pill terrain-pill t-lantern">
              <PixelElementIcon kind={7} size={11} /> {t("Lantern Ward")}
            </span>
          )}
          {hud.keystone !== null && hud.keystone !== undefined && db.keystones[hud.keystone] && (() => {
            const ks = db.keystones[hud.keystone];
            return (
              <span
                className={"pill build-pill" + (hud.keystone_overloaded ? " overloaded" : "")}
                title={`${t(ks.name)}: ${t(ks.bonus)} / ${t(ks.cost)}`}
              >
                {hud.keystone_overloaded ? "★ " : "◆ "}
                {t(ks.name)}
              </span>
            );
          })()}
          {(() => {
            const act = hud.team[hud.active];
            if (!act) return null;
            const br = hud.awakenings?.[act.id] ?? 0;
            const tr = hud.awaken_tiers?.[act.id] ?? 0;
            if (!br || !tr) return null;
            const aw = db.awakenings[act.id * 2 + (br - 1)];
            if (!aw) return null;
            return (
              <span
                className="pill build-pill awaken"
                title={t(tr >= 2 ? aw.t2_desc : aw.t1_desc)}
              >
                ✦ {t(aw.name)} T{tr}
              </span>
            );
          })()}
          {hud.frenzy_trial_t > 0 && (
            <span className="pill build-pill frenzy">
              ⚠ {t("Frenzy Trial")} {Math.ceil(hud.frenzy_trial_t)}s
            </span>
          )}
        </div>
        {!bossBannerName && <Timeline h={hud} format={formatTime} />}
        {(hud.synergies.length > 0 || hud.relics.length > 0) && (
          <button
            className="build-strip"
            aria-label={t("Current Build")}
            onClick={() => {
              menuTab = "build";
              open("Menu");
            }}
          >
            {hud.synergies.map((sid) => {
              const s = db.synergies[sid];
              if (!s) return null;
              return (
                <span
                  key={"syn" + sid}
                  className="syn-chip"
                  style={{ "--element": palette[s.kind] } as React.CSSProperties}
                >
                  <PixelElementIcon kind={s.kind} size={11} />
                  {t(s.name)}
                </span>
              );
            })}
            {db.relic_sets.map((rs) => {
              const cnt = hud.relic_tag_counts?.[rs.id] ?? 0;
              if (cnt < 2) return null;
              return (
                <span
                  key={"rset" + rs.id}
                  className={"syn-chip set-active" + (cnt >= 4 ? " t4" : "")}
                  style={{ "--element": palette[rs.kind] } as React.CSSProperties}
                >
                  <PixelSetIcon tag={rs.id} size={11} />
                  {t(rs.name)} {cnt}
                </span>
              );
            })}
            {hud.relics.slice(0, 6).map((rid, idx) => {
              const r = db.relics[rid];
              if (!r) return null;
              return (
                <span
                  key={"rel" + rid + "_" + idx}
                  className={`rel-chip rarity-${r.rarity}`}
                  style={{ "--element": palette[r.kind] } as React.CSSProperties}
                >
                  <PixelElementIcon kind={r.kind} size={11} />
                </span>
              );
            })}
            {hud.relics.length > 6 && (
              <span className="rel-more">+{hud.relics.length - 6}</span>
            )}
          </button>
        )}
        {hud.boss && (() => {
          const apexDef = hud.boss.apex_lord != null ? ((db as any).apex_lords ?? [])[hud.boss.apex_lord] : null;
          return (
          <div
            className={
              "boss-bar ornate" +
              (hud.boss.enraged ? " enraged" : "") +
              (hud.boss.broken ? " broken" : "")
            }
          >
            <CornerFiligree />
            <strong>
              <PixelUiIcon name="crown" size={14} />{" "}
              {apexDef
                ? `${t(apexDef.name)} · ${hud.boss.apex_p2 ? "P2" : "P1"}`
                : `${hud.boss.mini_boss ? t("MINI-BOSS") : t("Boss")} · ${t(db.species[hud.boss.species].name)}`}
              {hud.boss.molten_armor && (
                <span className="boss-status-tag molten">{t("Molten Armor")}</span>
              )}
              {(hud.boss.vuln_t ?? 0) > 0 && (
                <span className="boss-status-tag vuln">{t("Vulnerable")} +35%</span>
              )}
              {hud.boss.enraged && !apexDef ? ` · ${t("Enraged")}` : ""}
              {hud.boss.broken && (
                <span className="boss-broken-tag">{t("BROKEN +75% DMG")}</span>
              )}
            </strong>
            {(hud.boss.channel_t ?? 0) > 0 && apexDef && (
              <div className="boss-counter-cue">⚠ {apexDef.counter_hint}</div>
            )}
            <div className="boss-break-row">
              {!hud.boss.broken && hud.boss.shield_max > 0 && (
                <span className="boss-shield-badge">
                  <PixelStatIcon stat="shield" size={12} /> {hud.boss.shield}/{hud.boss.shield_max}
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
          );
        })()}
      </div>

      <nav className="wild-nav">
        <button
          className={"auto-btn" + (hud.auto_cast ? " on" : "")}
          aria-label={t("Auto Burst & Assist")}
          aria-pressed={hud.auto_cast}
          title={t("Auto Burst & Assist")}
          onClick={() => toggleAutoCast()}
        >
          <PixelUiIcon name="sparkles" size={14} />
          <span>{t("AutoCast")}</span>
        </button>
        <button aria-label={t("Sound")} onClick={toggleSound}>
          <PixelUiIcon name={sound ? "sound_on" : "sound_off"} size={17} />
        </button>
        <button
          aria-label={t("Pause")}
          onClick={() => {
            menuTab = "actions";
            open("Menu");
          }}
        >
          <PixelUiIcon name="pause" size={17} />
        </button>
      </nav>

      {/* Spirit Focus Card + Switch Dock */}
      <div className="spirit-dock">
        {hud.team[hud.active]?.id === EEVEE && <ShiftDock h={hud} send={send} />}
        {hud.team[hud.active] && (() => {
          const act = hud.team[hud.active];
          const actSp = db.species[act.id];
          const actHpPct = Math.min(100, (100 * act.hp) / Math.max(1, act.max));
          const shieldPct = Math.min(100, (100 * hud.shield_hp) / Math.max(1, act.max));
          return (
            <div
              className="active-hud-card"
              style={{ "--element": palette[act.id === EEVEE ? [7,0,1,2,3,4,5,6,7][hud.shift.form] : actSp.kind] } as React.CSSProperties}
            >
              <img src={portrait(act.id, act.evo, act.shiny)} alt={t(actSp.evolutions[act.evo])} />
              <div className="active-hud-info">
                <div className="active-hud-title">
                  <strong>{t(actSp.evolutions[act.evo])}{act.id === PIKACHU && " · " + looks(PIKACHU)[hud.meta.buddies.outfit]}</strong>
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
              return hud.keystone === 0 && i >= 3 ? (
                <div
                  className="skill-slot empty locked"
                  key={"a" + i}
                  title={t("Locked by Lone Mastery")}
                >
                  <span style={{ fontSize: 14 }}>🔒</span>
                </div>
              ) : (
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
          {(() => {
            const cp = hud.context_prompt ?? { kind: "pulse", ready: false, cd_ratio: 0 };
            const lbl =
              cp.kind === "capture"
                ? language === "zh-CN" ? "收服" : "Capture"
                : cp.kind === "contraption"
                  ? language === "zh-CN" ? "引爆" : "Trigger"
                  : cp.kind === "assist"
                    ? language === "zh-CN" ? "援护" : "Assist"
                    : language === "zh-CN" ? "脉冲" : "Pulse";
            const urgent = cp.kind === "capture" || cp.kind === "contraption";
            return (
              <button
                className={"ult-btn context-btn" + (cp.ready ? " ready" : "") + (urgent ? " urgent" : "")}
                disabled={!cp.ready}
                onClick={() => send("ContextAction" as any)}
                title={lbl}
              >
                <div
                  className="cd-overlay"
                  style={{ height: Math.round((cp.cd_ratio ?? 0) * 100) + "%" }}
                />
                <span>{lbl}</span>
                <kbd>F</kbd>
              </button>
            );
          })()}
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
            {(() => {
              const cp = hud.context_prompt ?? { kind: "pulse", ready: false, cd_ratio: 0 };
              const lbl =
                cp.kind === "capture"
                  ? language === "zh-CN" ? "收服" : "Cap"
                  : cp.kind === "contraption"
                    ? language === "zh-CN" ? "引爆" : "Use"
                    : cp.kind === "assist"
                      ? language === "zh-CN" ? "援护" : "Ast"
                      : language === "zh-CN" ? "脉冲" : "Pls";
              const ringCol = cp.kind === "capture" ? "#ffe552" : cp.kind === "contraption" ? "#6bf5ff" : cp.ready ? "#9dffb0" : "#8098a8";
              return (
                <button
                  className={"action wild-ctx" + (cp.ready ? " ready" : "")}
                  aria-label={lbl}
                  disabled={!cp.ready}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    send("ContextAction" as any);
                  }}
                >
                  <RingSvg ratio={1 - (cp.cd_ratio ?? 0)} color={ringCol} />
                  <span className="act-lbl">{lbl}</span>
                </button>
              );
            })()}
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

      {/* Level Up Draft Modal (Compact HD-2D JRPG Cards) */}
      {hud.status === "LevelUp" && (
        <div className="shade">
          <section className="draft-modal ornate-panel">
            <CornerFiligree />
            <h2>
              <span>
                <PixelUiIcon name="sparkles" size={16} /> {t("Level Up! Choose a Skill")} · Lv.{hud.run_level}
              </span>
              <span className="draft-hdr-btns">
                {hud.banishes_left > 0 && (
                  <span className="banish-count">
                    {t("Banishes left")}: {hud.banishes_left}
                  </span>
                )}
                {hud.rerolls_left > 0 && (
                  <button
                    className="reroll-btn"
                    onClick={() => send("RerollUpgrade")}
                  >
                    <PixelUiIcon name="refresh" size={13} /> {t("Reroll")} ({hud.rerolls_left})
                  </button>
                )}
              </span>
            </h2>
            {showTip("level") && <small className="gold">{tr("选择一项强化，仅本次远征生效", "Pick one upgrade for this run only")}</small>}
            <div className="draft-grid">
              {hud.level_choices.map((ch, idx) => {
                if (ch.kind === "HealBonus") {
                  return (
                    <div key={"h" + idx} className="draft-slot">
                      <button
                        className="draft-card bonus tarot"
                        onClick={() => send({ PickUpgrade: idx })}
                      >
                        <div className="draft-emblem">
                          <PixelStatIcon stat="hp" size={24} />
                        </div>
                        <div className="draft-body">
                          <div className="draft-top">
                            <span className="draft-badge">{t("BONUS")}</span>
                          </div>
                          <strong>{t("Restored health · +5% ATK")}</strong>
                          <p>{t("Restore 40% team HP and gain +5% ATK permanently")}</p>
                        </div>
                        <kbd>{idx + 1}</kbd>
                      </button>
                    </div>
                  );
                }
                if (ch.kind === "EvolveActive") {
                  const def = db.active_skills[ch.id];
                  return (
                    <div key={"evo" + ch.id} className="draft-slot">
                      <button
                        className="draft-card evolved tarot"
                        style={{ "--element": palette[def.kind] } as React.CSSProperties}
                        onClick={() => send({ PickUpgrade: idx })}
                      >
                        <div className="draft-emblem">{elemIcon(def.kind, 26)}</div>
                        <div className="draft-body">
                          <div className="draft-top">
                            <span className="draft-badge">★ {t("EVOLVE")}</span>
                            <span className="draft-lv">Lv.5 › ★MAX</span>
                          </div>
                          <strong>{t(def.evolved_name)}</strong>
                          <p>{t(def.evolved_desc)}</p>
                        </div>
                        <kbd>{idx + 1}</kbd>
                      </button>
                    </div>
                  );
                }
                const isAct = ch.kind === "Active";
                const def = isAct
                  ? db.active_skills[ch.id]
                  : db.passive_skills[ch.id];
                const tint = isAct
                  ? palette[db.active_skills[ch.id].kind]
                  : "#ffda86";
                const actDef = isAct ? db.active_skills[ch.id] : null;
                const pairPassive = actDef
                  ? db.passive_skills[actDef.pair_passive]
                  : null;
                const pairOwned =
                  actDef !== null &&
                  hud.passive_skills.some(
                    (p) => p.id === actDef.pair_passive,
                  );
                const bestPairActive = !isAct
                  ? hud.active_skills
                      .filter(
                        (s) =>
                          s.level < 6 &&
                          db.active_skills[s.id]?.pair_passive === ch.id,
                      )
                      .sort((a, b) => b.level - a.level)[0] ?? null
                  : null;
                return (
                  <div key={ch.kind + ch.id} className="draft-slot">
                    <button
                      className={"draft-card tarot " + (isAct ? "is-act" : "is-pas")}
                      style={{ "--element": tint } as React.CSSProperties}
                      onClick={() => send({ PickUpgrade: idx })}
                    >
                      <div className="draft-emblem">
                        {isAct
                          ? elemIcon(db.active_skills[ch.id].kind, 24)
                          : passiveIcon(db.passive_skills[ch.id].stat, 24)}
                      </div>
                      <div className="draft-body">
                        <div className="draft-top">
                          <span className="draft-badge">
                            {t(isAct ? "ACTIVE" : "PASSIVE")}
                          </span>
                          <span className="draft-lv">
                            {ch.next_level === 1
                              ? t("NEW")
                              : `Lv.${ch.next_level - 1}›${ch.next_level}`}
                          </span>
                        </div>
                        <strong>{t(def.name)}</strong>
                        {!isAct && bestPairActive && (
                          <span className="pair-badge ready">
                            {t("Evolves →")}{" "}
                            {t(db.active_skills[bestPairActive.id].evolved_name)}{" "}
                            (Lv.{bestPairActive.level}/5)
                          </span>
                        )}
                        {isAct && actDef && pairOwned && (
                          <span className="pair-badge ready">
                            {t("Paired · Max →")} {t(actDef.evolved_name)}
                          </span>
                        )}
                        <p>{t(def.desc)}</p>
                        {isAct && pairPassive && !pairOwned && (
                          <small className="pair-hint">
                            {t("Pair Passive:")} {t(pairPassive.name)}
                          </small>
                        )}
                      </div>
                      <kbd>{idx + 1}</kbd>
                    </button>
                    {hud.banishes_left > 0 && (
                      <button
                        type="button"
                        className="banish-btn"
                        aria-label={`${t("Banish")} ${t(def.name)}`}
                        onClick={() => send({ BanishUpgrade: idx })}
                      >
                        <PixelUiIcon name="close" size={11} /> {t("Banish")} ({hud.banishes_left})
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Relic Blessing Draft Modal (Compact Rarity + Set + Skip) */}
      {hud.status === "RelicDraft" && (
        <div className="shade">
          <section className="draft-modal relic-modal ornate-panel">
            <CornerFiligree />
            <h2>
              <span>
                <PixelUiIcon name="crown" size={16} /> {t("Relic Blessing")}
              </span>
              <span className="draft-hdr-btns">
                {hud.rerolls_left > 0 && (
                  <button
                    className="reroll-btn"
                    onClick={() => send("RerollUpgrade")}
                  >
                    <PixelUiIcon name="refresh" size={13} /> {t("Reroll")} ({hud.rerolls_left})
                  </button>
                )}
                <button
                  className="skip-btn"
                  onClick={() => send("SkipRelic")}
                >
                  <PixelUiIcon name="skip" size={13} /> {t("Skip (+15% HP · +10 Shards)")}
                </button>
              </span>
            </h2>
            <div className="draft-grid">
              {hud.relic_choices.map((rid, idx) => {
                const rel = db.relics[rid];
                if (!rel) return null;
                const tint = palette[rel.kind] || "#ffda86";
                const rSet = db.relic_sets[rel.tag];
                const curCnt = hud.relic_tag_counts?.[rel.tag] ?? 0;
                const targetCnt = curCnt >= 2 ? 4 : 2;
                const activatesSet = curCnt === 1 || curCnt === 3;
                return (
                  <button
                    key={"rel" + rid + "_" + idx}
                    className={`draft-card relic tarot rarity-${rel.rarity}`}
                    style={{ "--element": tint } as React.CSSProperties}
                    onClick={() => send({ PickUpgrade: idx })}
                  >
                    <div className="draft-emblem">
                      {rel.rarity === "cursed" ? (
                        <PixelUiIcon name="curse" size={26} />
                      ) : (
                        elemIcon(rel.kind, 26)
                      )}
                    </div>
                    <div className="draft-body">
                      <div className="draft-top">
                        <span className={`rarity-pill r-${rel.rarity}`}>
                          {t(rel.rarity)}
                        </span>
                        {rSet && (
                          <span className={"set-mini" + (activatesSet ? " ready" : "")}>
                            <PixelSetIcon tag={rel.tag} size={11} /> {t(rSet.name)} {curCnt}/{targetCnt}
                          </span>
                        )}
                      </div>
                      <strong>{t(rel.name)}</strong>
                      {rSet && curCnt === 1 && (
                        <small className="set-activate-hint">
                          ✦ {t("Activates 2pc Set:")} {t(rSet.name)}
                        </small>
                      )}
                      {rSet && curCnt === 3 && (
                        <small className="set-activate-hint t4">
                          ★ {t("Activates 4pc Set:")} {t(rSet.name)}
                        </small>
                      )}
                      <p>{t(rel.desc)}</p>
                      {rel.curse && (
                        <small className="curse-line">⚠ {t(rel.curse)}</small>
                      )}
                    </div>
                    <kbd>{idx + 1}</kbd>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Spirit Awakening / Ascendancy Draft Modal */}
      {hud.status === "AwakenDraft" && (() => {
        const isAscend = hud.awaken_choices.some(
          (c) => c.kind === "awaken_t2" || c.kind === "keystone_overload",
        );
        return (
          <div className="shade">
            <section className="draft-modal awaken-modal ornate-panel">
              <CornerFiligree />
              <h2>
                <span>
                  <PixelUiIcon name="crown" size={16} />{" "}
                  {t(isAscend ? "Ascendancy" : "Spirit Awakening")}
                </span>
              </h2>
              <div className="draft-grid">
                {hud.awaken_choices.map((ch, idx) => {
                  if (ch.kind === "keystone_overload") {
                    const ks = db.keystones[ch.keystone_id];
                    if (!ks) return null;
                    return (
                      <button
                        key={"aw" + idx}
                        className="draft-card relic tarot rarity-legendary"
                        style={{ "--element": palette[ks.kind] || "#ffda86" } as React.CSSProperties}
                        onClick={() => send({ PickUpgrade: idx })}
                      >
                        <div className="draft-emblem">
                          <PixelUiIcon name="crown" size={26} />
                        </div>
                        <div className="draft-body">
                          <div className="draft-top">
                            <span className="rarity-pill r-legendary">★ {t("Overload")}</span>
                          </div>
                          <strong>{t(ks.name)}</strong>
                          <p className="keystone-overload">{t(ks.overload)}</p>
                        </div>
                        <kbd>{idx + 1}</kbd>
                      </button>
                    );
                  }
                  if (ch.kind === "bonus_stats") {
                    return (
                      <button
                        key={"aw" + idx}
                        className="draft-card relic tarot rarity-rare"
                        style={{ "--element": "#ffda86" } as React.CSSProperties}
                        onClick={() => send({ PickUpgrade: idx })}
                      >
                        <div className="draft-emblem">
                          <Sparkles />
                        </div>
                        <div className="draft-body">
                          <div className="draft-top">
                            <span className="rarity-pill r-rare">{t("Pact Power")}</span>
                          </div>
                          <strong>{t("Empower Squad")}</strong>
                          <p className="keystone-bonus">{t("+25% DMG · +20 Shield")}</p>
                        </div>
                        <kbd>{idx + 1}</kbd>
                      </button>
                    );
                  }
                  const sp = db.species[ch.species];
                  const aw = db.awakenings[ch.species * 2 + Math.max(0, ch.branch - 1)];
                  if (!sp || !aw) return null;
                  const desc = ch.tier >= 2 ? aw.t2_desc : aw.t1_desc;
                  return (
                    <button
                      key={"aw" + idx}
                      className={`draft-card relic tarot ${ch.tier >= 2 ? "rarity-legendary" : "rarity-rare"}`}
                      style={{ "--element": sp.color || "#ffda86" } as React.CSSProperties}
                      onClick={() => send({ PickUpgrade: idx })}
                    >
                      <div className="draft-emblem">
                        <img
                          src={portrait(ch.species, hud.meta.roster[ch.species]?.evo || 0)}
                          alt={t(sp.name)}
                          style={{ width: 34, height: 34, imageRendering: "pixelated" }}
                        />
                      </div>
                      <div className="draft-body">
                        <div className="draft-top">
                          <span className={`rarity-pill ${ch.tier >= 2 ? "r-legendary" : "r-rare"}`}>
                            {ch.tier >= 2 ? "T2 ★" : "T1"}
                          </span>
                          <span className="set-mini">{t(sp.name)}</span>
                        </div>
                        <strong>{t(aw.name)}</strong>
                        <p>{t(desc)}</p>
                      </div>
                      <kbd>{idx + 1}</kbd>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        );
      })()}

      {/* Build Keystone Draft Modal */}
      {hud.status === "KeystoneDraft" && (
        <div className="shade">
          <section className="draft-modal keystone-modal ornate-panel">
            <CornerFiligree />
            <h2>
              <span>
                <PixelUiIcon name="crown" size={16} /> {t("Build Keystone")}
              </span>
              <span className="draft-hdr-btns">
                {hud.rerolls_left > 0 && (
                  <button
                    className="reroll-btn"
                    onClick={() => send("RerollUpgrade")}
                  >
                    <PixelUiIcon name="refresh" size={13} /> {t("Reroll")} ({hud.rerolls_left})
                  </button>
                )}
                <button
                  className="skip-btn"
                  onClick={() => send("SkipRelic")}
                >
                  <PixelUiIcon name="skip" size={13} /> {t("Decline (+25% HP · +15 Shards)")}
                </button>
              </span>
            </h2>
            <div className="draft-grid">
              {hud.keystone_choices.map((kid, idx) => {
                const ks = db.keystones[kid];
                if (!ks) return null;
                return (
                  <button
                    key={"ks" + kid + "_" + idx}
                    className="draft-card relic tarot rarity-cursed"
                    style={{ "--element": palette[ks.kind] || "#ffda86" } as React.CSSProperties}
                    onClick={() => send({ PickUpgrade: idx })}
                  >
                    <div className="draft-emblem">{elemIcon(ks.kind, 26)}</div>
                    <div className="draft-body">
                      <div className="draft-top">
                        <span className="rarity-pill r-legendary">{t("Keystone")}</span>
                      </div>
                      <strong>{t(ks.name)}</strong>
                      <p className="keystone-bonus">+ {t(ks.bonus)}</p>
                      <small className="curse-line">⚠ {t(ks.cost)}</small>
                      <small className="keystone-overload">
                        ★ {t("Overload")}: {t(ks.overload)}
                      </small>
                    </div>
                    <kbd>{idx + 1}</kbd>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Pact Shrine Bargain Modal */}
      {hud.status === "RouteDraft" && (
        <div className="modal-backdrop">
          <div className="modal ornate-panel route-draft-modal" role="dialog" aria-label={language === "zh-CN" ? "幕间整备与路线抉择" : "Camp & Route Choice"}>
            <CornerFiligree />
            <h3>{language === "zh-CN" ? `幕间整备 · 选择第 ${(hud.act ?? 0) + 2} 幕生态` : `Camp Prep · Choose Act ${(hud.act ?? 0) + 2} Biome`}</h3>
            <p className="sub">
              {language === "zh-CN" ? "全队已回复 25% 生命 · 点击伙伴可调整首发" : "Squad healed 25% HP · Tap a spirit to swap lead"}
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", marginBottom: 10 }}>
              {hud.team.map((m, i) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={m.hp <= 0 || i === hud.active}
                  className={"btn small" + (i === hud.active ? " active" : "")}
                  onClick={() => send({ CampSwapLead: i } as any)}
                >
                  {i === hud.active ? "★ " : ""}{t(db.species[m.id]?.name ?? "")} ({m.hp}/{m.max})
                </button>
              ))}
            </div>
            {(hud.camp_offers ?? []).length > 0 && (
              <div className="camp-shop-box">
                <div className="camp-shop-hdr">
                  <small>
                    {language === "zh-CN"
                      ? `营地补给 · 本局晶尘预算: ${hud.camp_budget ?? 0} · 剩余购买: ${hud.camp_buys_left ?? 0}`
                      : `Camp Shop · Run Shards: ${hud.camp_budget ?? 0} · Buys Left: ${hud.camp_buys_left ?? 0}`}
                  </small>
                </div>
                <div className="camp-shop-row">
                  {(hud.camp_offers ?? []).map((offer, idx) => {
                    const cantAfford = offer.purchased || (hud.camp_buys_left ?? 0) <= 0 || (hud.camp_budget ?? 0) < offer.cost;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={cantAfford}
                        className={"camp-stall-card ornate-card" + (offer.purchased ? " bought" : "")}
                        onClick={() => send({ CampBuy: idx })}
                      >
                        <strong>{t(offer.label)}</strong>
                        <small>{offer.desc}</small>
                        <span className="camp-price">{offer.purchased ? "✓" : `${offer.cost} ✦`}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="draft-grid">
              {(hud.route_choices ?? []).map((offer, idx) => {
                const biomeName = db.maps[offer.map_id]?.name ?? `Biome ${offer.map_id}`;
                const mod = ((db as any).route_modifiers ?? [])[offer.modifier_id] as { name: string; risk: string; reward: string } | undefined;
                const apexDef = offer.is_apex ? ((db as any).apex_lords ?? []).find((l: any) => l.biome_map === offer.map_id) : null;
                const bossName = apexDef ? apexDef.name : (db.species[offer.next_boss_species]?.name ?? "");
                const weaks = db.types.filter((_: string, ti: number) => (offer.next_boss_weak_mask & (1 << ti)) !== 0);
                return (
                  <button
                    key={idx}
                    type="button"
                    className="draft-card ornate-card"
                    onClick={() => send({ PickRoute: idx } as any)}
                  >
                    <small>{offer.stay_current ? (language === "zh-CN" ? "留在当前生态" : "Stay in Biome") : (language === "zh-CN" ? "传送门" : "Portal")} #{idx + 1}</small>
                    <strong>{t(biomeName)}</strong>
                    {mod && (
                      <>
                        <div style={{ color: "#ffd875", fontSize: 12, marginTop: 4 }}>{t(mod.name)}</div>
                        <small style={{ color: "#ff9b8f" }}>⚠ {mod.risk}</small>
                        <small style={{ color: "#9bf2b2" }}>✦ {mod.reward}</small>
                      </>
                    )}
                    <small style={{ marginTop: 6, opacity: 0.95, color: offer.is_apex ? "#ffe066" : undefined }}>
                      {offer.is_apex ? "👑 " : ""}{language === "zh-CN" ? (offer.is_apex ? "生态领主" : "下幕首领") : (offer.is_apex ? "Apex Lord" : "Next Boss")}: {t(bossName)} ({weaks.map((w) => t(w)).join(" / ")})
                    </small>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {hud.status === "ShrineDraft" && (
        <div className="shade">
          <section className="draft-modal shrine-modal ornate-panel">
            <CornerFiligree />
            <h2>
              <span>
                <PixelUiIcon name="curse" size={16} /> {t("Pact Shrine")}
              </span>
              <span className="draft-hdr-btns">
                <button
                  className="skip-btn"
                  onClick={() => send("SkipRelic")}
                >
                  <PixelUiIcon name="skip" size={13} /> {t("Walk Away")}
                </button>
              </span>
            </h2>
            <div className="draft-grid">
              {hud.shrine_choices.map((ch, idx) => {
                if (ch.kind === "blood_awaken") {
                  const sp = db.species[ch.species];
                  const aw = db.awakenings[ch.species * 2 + Math.max(0, ch.branch - 1)];
                  return (
                    <button
                      key={"sh" + idx}
                      className="draft-card relic tarot rarity-cursed"
                      style={{ "--element": "#e84a76" } as React.CSSProperties}
                      onClick={() => send({ PickUpgrade: idx })}
                    >
                      <div className="draft-emblem">
                        <PixelUiIcon name="curse" size={26} />
                      </div>
                      <div className="draft-body">
                        <div className="draft-top">
                          <span className="rarity-pill r-cursed">{t("Blood Pact")}</span>
                        </div>
                        <strong>
                          {sp && aw ? `${t(sp.name)} · ${t(aw.name)}` : t("Awaken Spirit")}
                        </strong>
                        <p className="keystone-bonus">
                          + {t("Awaken or upgrade to")} T{ch.tier}
                        </p>
                        <small className="curse-line">⚠ {t("Sacrifice 25% current HP")}</small>
                      </div>
                      <kbd>{idx + 1}</kbd>
                    </button>
                  );
                }
                if (ch.kind === "transmute_relic") {
                  const sac =
                    ch.sacrifice_relic !== null ? db.relics[ch.sacrifice_relic] : null;
                  return (
                    <button
                      key={"sh" + idx}
                      className="draft-card relic tarot rarity-rare"
                      style={{ "--element": "#ffbe55" } as React.CSSProperties}
                      onClick={() => send({ PickUpgrade: idx })}
                    >
                      <div className="draft-emblem">
                        <PixelUiIcon name="crown" size={26} />
                      </div>
                      <div className="draft-body">
                        <div className="draft-top">
                          <span className="rarity-pill r-rare">{t("Transmute")}</span>
                        </div>
                        <strong>
                          {hud.keystone !== null && !hud.keystone_overloaded
                            ? t("Overload Keystone")
                            : t("Forge Legendary Relic")}
                        </strong>
                        <p className="keystone-bonus">
                          +{" "}
                          {hud.keystone !== null && !hud.keystone_overloaded
                            ? t("Unlock your Keystone Overload immediately")
                            : t("+20% DMG & Legendary Relic draft")}
                        </p>
                        <small className="curse-line">
                          ⚠{" "}
                          {sac
                            ? `${t("Sacrifice relic")}: ${t(sac.name)}`
                            : t("Spend 30 Shards")}
                        </small>
                      </div>
                      <kbd>{idx + 1}</kbd>
                    </button>
                  );
                }
                return (
                  <button
                    key={"sh" + idx}
                    className="draft-card relic tarot rarity-legendary"
                    style={{ "--element": "#ff6b4a" } as React.CSSProperties}
                    onClick={() => send({ PickUpgrade: idx })}
                  >
                    <div className="draft-emblem">
                      <Sparkles />
                    </div>
                    <div className="draft-body">
                      <div className="draft-top">
                        <span className="rarity-pill r-legendary">{t("Trial")}</span>
                      </div>
                      <strong>{t("Frenzy Trial (25s)")}</strong>
                      <p className="keystone-bonus">
                        + {t("Survive for Awakening + 25 Shards + Legendary Relic")}
                      </p>
                      <small className="curse-line">⚠ {t("Enemies move 25% faster")}</small>
                    </div>
                    <kbd>{idx + 1}</kbd>
                  </button>
                );
              })}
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
          <PixelUiIcon name={sound ? "sound_on" : "sound_off"} size={15} />
        </button>
      </div>
      <div className="title-hero">
        <TitleCrest />
        <small className="title-kicker">{t("FIRST LIGHT")}</small>
        <h1 className="title-main">{t("LUMEN VALE")}</h1>
        <p className="title-sub">{t("Lumen Vale • First Light")}</p>
        <CrestDivider />
        <button className="title-cta" onClick={enterGame}>
          <PixelUiIcon name="play" size={16} />
          <span>{t(canContinue ? "Continue Journey" : "Begin Journey")}</span>
        </button>
        <div className="title-secondary">
          {hasSave && (
            <button onClick={() => open("Save & load")}>
              <PixelUiIcon name="save" size={14} /> {t("Load Save")}
            </button>
          )}
          <button onClick={() => open("Settings")}>
            <PixelUiIcon name="settings" size={14} /> {t("Settings")}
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
  const inWild = hud.map >= 2;
  const eggTotal = totalEggs(hud.meta);
  const ready = inWild ? [] : readySpirits(hud.meta);
  const claimableMs = inWild
    ? 0
    : (hud.meta.milestones ?? []).filter((m) => m.done && !m.claimed).length;
  const sanctAlert =
    !inWild &&
    (eggTotal > 0 ||
      ready.length > 0 ||
      claimableMs > 0 ||
      db.meta_upgrades.some(
        (u) =>
          hud.meta.upgrades[u.id] < u.max_lv &&
          hud.meta.shards >= upgradeCost(u.id, hud.meta.upgrades[u.id]),
      ));
  const visit = () => {
    if (ready.length) selSpecies = ready[0].id;
    openSanctuary(
      eggTotal && !ready.length
        ? "incubator"
        : !ready.length && claimableMs > 0
          ? "milestones"
          : "squad",
    );
  };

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
                  <PixelUiIcon name="egg" size={14} /> {eggTotal}
                </button>
              </div>
            )}
          </header>
          <nav>
            <button
              title={t("Sanctuary")}
              aria-label={t("Sanctuary")}
              className={sanctAlert ? "has-badge" : ""}
              onClick={visit}
            >
              <PixelUiIcon name="sparkles" size={17} />
            </button>
            <button
              title={t("Field guide")}
              aria-label={t("Field guide")}
              onClick={() => open("Field guide")}
            >
              <PixelUiIcon name="book" size={17} />
            </button>
            <button aria-label={t("Sound")} onClick={toggleSound}>
              <PixelUiIcon name={sound ? "sound_on" : "sound_off"} size={17} />
            </button>
            <button aria-label={t("Menu")} onClick={back}>
              <PixelUiIcon name="menu" size={17} />
            </button>
          </nav>
          <footer>
            <div className="footer-left">
              <button className={hud.quest === 6 ? "quest lab-target" : "quest"} onClick={() => open("Journal")}>
                <div className="diamond">
                  <Sparkles />
                </div>
                <div>
                  <small>{hud.quest === 6 ? (hud.map === 1 ? tr("靠近博士互动", "Talk to Aster") : tr("↑ 北面红顶研究所", "↑ Red lab to the north")) : t("FIRST LIGHT")}</small>
                  <div>{t(db.quests[hud.quest])}</div>
                </div>
              </button>
              {hud.team.length > 0 && (
                <>
                  <button
                    className={"sanct-cta" + (sanctAlert ? " has-badge" : "")}
                    onClick={visit}
                  >
                    <PixelUiIcon name="egg" size={15} />
                    {t("Sanctuary")}
                    {ready.length > 0 && ` ↑${ready.length}`}
                    {eggTotal > 0 && ` · ${tr("蛋","Eggs")} ${eggTotal}`}
                  </button>
                  <Threat h={hud} format={formatTime} choose={id => send({ SetThreat: id })} />
                  <button
                    className="wild-cta"
                    onClick={() => send("EnterWild")}
                  >
                    <PixelUiIcon name="sword" size={15} />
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

      {!onTitle && !panel && (!inWild || (hud.status === "Fighting" && !bossBannerName)) &&
        <Hint h={hud} refresh={render} />}
      {panel && (
        <div className="shade" onClick={back}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label={t(panel)}
            className={
              "ornate-panel" +
              (panel === "Move guide"
                ? " move-modal"
                : panel === "Sanctuary"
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
                <PixelUiIcon name="close" size={15} />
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
  // Let native sliders, selects and buttons handle keyboard navigation.
  if ((panel || (!onTitle && hud.report)) && k !== "escape") {
    const dialog = document.querySelector(".shade > section[aria-modal]");
    if (e.repeat && (k === "enter" || k === " ")) {
      e.preventDefault();
      return;
    }
    if (dialog && !dialog.contains(e.target as Node)) {
      e.preventDefault();
      (dialog.querySelector<HTMLButtonElement>(".run-actions .btn-gold") || dialog.querySelector("button"))?.focus();
    } else if (dialog && k === "tab") {
      const inputs = Array.from(dialog.querySelectorAll<HTMLElement>(
        "button:enabled, input:enabled, select, summary",
      )).filter(el => el.getClientRects().length);
      if (document.activeElement === (e.shiftKey ? inputs.at(0) : inputs.at(-1))) {
        e.preventDefault();
        (e.shiftKey ? inputs.at(-1) : inputs.at(0))?.focus();
      }
    }
    return;
  }
  if (!onTitle && hud.map < 2 && k === "tab") return;
  if (!onTitle && hud.map < 2 && (k === "enter" || k === " ") && e.target instanceof HTMLButtonElement) return;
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
  if (isDraftStatus(hud.status)) {
    if (
      hud.status === "LevelUp" &&
      e.shiftKey &&
      ["Digit1", "Digit2", "Digit3"].includes(e.code)
    ) {
      send({ BanishUpgrade: Number(e.code[5]) - 1 });
      return;
    }
    if (["1", "2", "3"].includes(k)) {
      send({ PickUpgrade: Number(k) - 1 });
    } else if (k === "r") {
      send("RerollUpgrade");
    }
    return;
  }
  if (hud.map >= 2 && !panel && hud.status === "Fighting") {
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
    if (k === "f") {
      send("ContextAction" as any);
      return;
    }
    if (["1", "2", "3", "4", "5", "6"].includes(k)) {
      const idx = Number(k) - 1;
      if (idx < hud.team.length) send({ Switch: idx });
      return;
    }
  }
  if (!panel && hud.map < 2 && (k === "e" || k === "enter")) {
    send("Talk");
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

window.addEventListener("contextmenu", (e) => {
  if (!onTitle && !panel && hud.map >= 2 && hud.status === "Fighting" && e.target instanceof HTMLCanvasElement) {
    e.preventDefault();
    send("ContextAction" as any);
  }
});

let padBtns = "";
setInterval(() => {
  if (document.hidden) return;
  const pad = navigator.getGamepads?.()[0];
  if (!pad) return;
  const modal = !!panel || !!hud.report || isDraftStatus(hud.status);
  const cur = modal && (pad.buttons[12]?.pressed || pad.buttons[14]?.pressed) ? "prev"
    : modal && (pad.buttons[13]?.pressed || pad.buttons[15]?.pressed) ? "next"
    : pad.buttons[2]?.pressed ? "x" : pad.buttons[0]?.pressed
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
    if (cur) padInput();
    if (modal && ["prev", "next", "a"].includes(cur) && (!onTitle || panel)) {
      const items = Array.from(document.querySelectorAll<HTMLElement>(
        ".shade section button:enabled, .shade section summary, .shade section input:enabled"
      )).filter(el => el.getClientRects().length);
      const current = items.indexOf(document.activeElement as HTMLElement);
      const first = items.find(el => el.matches(".run-actions .btn-gold, .draft-card")) || items[0];
      if (cur === "a") (items[current] || first)?.click();
      else if (current < 0) first?.focus();
      else items[(current + (cur === "prev" ? -1 : 1) + items.length) % items.length]?.focus();
      return;
    }
    if (onTitle && !panel) {
      if (cur === "a") enterGame();
      return;
    }
    if (!modal && hud.map < 2 && hud.team.length) {
      if (cur === "x") return send("EnterWild");
      if (cur === "y") return document.querySelector<HTMLButtonElement>(".sanct-cta")?.click();
      if (cur === "q") return send({ SetThreat: (hud.meta.selected_threat + 1) % (hud.meta.threat_unlocked + 1) });
    }
    if (cur === "a") {
      if (hud.map >= 2 && !panel && hud.status === "Fighting") {
        dashQueued = true;
      } else if (!panel && hud.map < 2) {
        send("Talk");
      }
    } else if (cur === "b") {
      back();
    } else if (cur === "q" && hud.status === "Fighting" && !panel) {
      send("CycleSpirit");
    } else if (cur === "x" && hud.map >= 2 && hud.status === "Fighting" && !panel) {
      send("ContextAction" as any);
    } else if (cur === "y" && hud.status === "Fighting" && !panel) {
      send("Ultimate");
    }
  }
}, 40);

setInterval(() => {
  const s = document.getElementById("stats");
  if (s) s.textContent = t(view.stats());
}, 600);

pal.lifecycle(
  () => save(),
  back,
  () => sound,
);
sfx.setEnabled(sound);
for (const ev of ["pointerdown", "pointerup", "keydown"] as const) {
  window.addEventListener(ev, () => sfx.unlock(), { passive: true });
}
document.addEventListener("visibilitychange", () => {
  sfx.setSuspended(document.hidden);
});
window.addEventListener("pagehide", () => {
  sfx.setSuspended(true);
});
window.addEventListener("pageshow", () => {
  sfx.setSuspended(document.hidden);
});

try {
  const s = await pal.read(0);
  if (s && core.load(s)) {
    syncAutoCastPref();
    hud = readHud();
    hasSave = true;
  } else {
    syncAutoCastPref();
  }
} catch {
  toast("Storage unavailable");
}
resumeTips(hud);
setInterval(() => {
  if (!document.hidden && panel !== "Move guide") save();
}, 15000);

render();
syncMusicIntensity();
