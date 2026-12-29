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
} from "lucide-react";
import init, { Engine, type Command } from "./pkg/game_wasm";
import db from "../../../content/data/vale.json";
import { world, type FrameBuffers } from "./world";
import type { DamagePopup } from "./effects";
import { spirit } from "./art";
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
  kind: "Active" | "Passive" | "HealBonus";
  id: number;
  next_level: number;
}

interface BossView {
  species: number;
  hp: number;
  max_hp: number;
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
  status: "Exploring" | "Fighting" | "LevelUp" | "Victory" | "Defeat";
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
  boss: BossView | null;
}

const wasm = await init();
const core = new Engine(Math.floor(Math.random() * 4294967296));
const readHud = (): HudSnapshot => JSON.parse(core.hud());

let hud = readHud();
let panel = "";
let note = "";
let sound = true;
let quality = 1;
let toastTimer = 0;
let lastHudPush = 0;
let dashQueued = false;
const heldKeys = new Set<string>();
let joyX = 0;
let joyY = 0;
let joyPointer: number | null = null;
let joyOriginX = 0;
let joyOriginY = 0;

// Imperative DOM damage popup pool (zero React re-renders per hit)
const popupLayer = document.createElement("div");
popupLayer.className = "popup-layer";
document.body.appendChild(popupLayer);
const POPUP_POOL = 24;
const popups = Array.from({ length: POPUP_POOL }, () => {
  const el = document.createElement("span");
  el.className = "dmg-pop";
  el.style.display = "none";
  popupLayer.appendChild(el);
  return { el, life: 0, maxLife: 0.65, x: 0, y: 0, vy: -52 };
});
let popupCursor = 0;

function spawnPopup(sx: number, sy: number, p: DamagePopup) {
  if (sx < -40 || sy < -40 || sx > innerWidth + 40 || sy > innerHeight + 40)
    return;
  const slot = popups[popupCursor++ % POPUP_POOL];
  slot.x = sx + (Math.random() - 0.5) * 18;
  slot.y = sy;
  slot.vy = p.crit ? -68 : -46;
  slot.life = 0.65;
  slot.maxLife = 0.65;
  slot.el.textContent = (p.playerHit ? "-" : "") + String(Math.round(p.value));
  slot.el.className =
    "dmg-pop" +
    (p.playerHit ? " hit" : p.crit ? " crit" : p.superEff ? " super" : "");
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
    s.vy *= Math.exp(-3.5 * dt);
    const k = s.life / s.maxLife;
    s.el.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0) scale(${(0.85 + 0.3 * k).toFixed(2)})`;
    s.el.style.opacity = String(Math.min(1, k * 1.6));
  }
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
const portraits = db.species.map((_, i) => spirit(i).toDataURL());
const title = (m: TeamView) => (m.shiny ? "✦ " : "") + t(db.species[m.id].name);

const formatTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return (
    String(Math.floor(s / 60)).padStart(2, "0") +
    ":" +
    String(s % 60).padStart(2, "0")
  );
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

function back() {
  if (hud.status === "LevelUp") return;
  open(panel ? "" : "Menu");
}

function send(c: Command) {
  const before = hud;
  const events = core.send(c);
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
    before.map !== hud.map ||
    before.team.length !== hud.team.length ||
    before.done !== hud.done ||
    before.won !== hud.won
  ) {
    save();
  }
}

const elemIcon = (kind: number) => {
  switch (kind) {
    case 0:
      return <Flame />;
    case 1:
      return <Droplets />;
    case 2:
      return <Leaf />;
    case 3:
      return <Zap />;
    case 4:
      return <Mountain />;
    case 5:
      return <Wind />;
    case 6:
      return <Snowflake />;
    default:
      return <Star />;
  }
};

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

const view = world(
  document.querySelector("canvas")!,
  (dt) => {
    tickPopups(dt);
    const paused =
      panel !== "" ||
      (hud.map === 2 && hud.status !== "Fighting");
    const [mx, my] = paused ? [0, 0] : readMoveVector();
    const dash = !paused && dashQueued;
    dashQueued = false;

    const beforeMap = hud.map;
    const beforeStatus = hud.status;
    const beforeLen = hud.team.length;
    const beforeWon = hud.won;
    const events = paused ? [] : core.tick(dt, mx, my, dash);
    const bufs = getBuffers();

    const now = performance.now();
    if (events.length || bufs.player[14] > 0.5 || now - lastHudPush > 90) {
      if (bufs.player[14] > 0.7 && hud.map === 2) {
        view?.hit();
        pal.vibrate();
      }
      hud = readHud();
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
        beforeLen !== hud.team.length ||
        beforeWon !== hud.won
      ) {
        save();
      }
    }
    return bufs;
  },
  spawnPopup,
);
quality = view.initial;

const menuItems = [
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
  return (
    <div className="card">
      <img src={portraits[m.id]} alt={t(db.species[m.id].name)} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <strong>{title(m)}</strong> · {t("Lv")} {m.level}{" "}
        <small>{"★".repeat(m.stars)}</small>
        <div className="bar">
          <div
            style={{
              width: (100 * m.hp) / Math.max(1, m.max) + "%",
              background: m.hp < m.max * 0.3 ? "#ff8368" : "",
            }}
          />
        </div>
        {m.hp} / {m.max} HP · {t(db.types[db.species[m.id].kind])}
      </div>
    </div>
  );
}

function panelContent() {
  if (panel === "Menu") {
    return (
      <>
        <div className="grid">
          {hud.map === 2 && (
            <button onClick={() => open("")}>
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
          {menuItems.map(([s, I]) => (
            <button key={s} onClick={() => open(s)}>
              <I />
              {t(s)}
            </button>
          ))}
        </div>
      </>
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
            "Move with WASD, arrows or joystick. Space to dash. 1–6 or Q to switch spirits. Esc opens the menu.",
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
  return db.species.slice(0, choose ? 3 : 6).map((s, i) => (
    <button
      className="wide"
      key={i}
      disabled={!choose}
      onClick={() => send({ Choose: i })}
    >
      <img src={portraits[i]} alt={t(s.name)} />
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

function Joystick() {
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointer = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOriginX = rect.left + rect.width / 2;
    joyOriginY = rect.top + rect.height / 2;
    updateJoy(e.clientX, e.clientY, e.currentTarget);
  };
  const updateJoy = (cx: number, cy: number, el: HTMLDivElement) => {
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
    const knob = el.firstElementChild as HTMLElement | null;
    if (knob) knob.style.transform = `translate(${kx}px, ${ky}px)`;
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
    const knob = e.currentTarget.firstElementChild as HTMLElement | null;
    if (knob) knob.style.transform = "";
  };
  return (
    <div
      className="joystick"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div className="joy-knob" />
    </div>
  );
}

function WildHud() {
  const xpPct = Math.min(100, (100 * hud.run_xp) / Math.max(1, hud.xp_next));
  return (
    <>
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
            {t("Kills")} {hud.kills}
          </span>
          <span className="pill">
            <Egg /> {hud.eggs_hatched}
          </span>
        </div>
        {hud.boss && (
          <div className="boss-bar">
            <strong>
              {t("Boss")} · {t(db.species[hud.boss.species].name)}
            </strong>
            <div className="bar">
              <div
                style={{
                  width: (100 * hud.boss.hp) / Math.max(1, hud.boss.max_hp) + "%",
                  background: "linear-gradient(90deg, #ff3b6b, #ffae52)",
                }}
              />
            </div>
          </div>
        )}
      </div>

      <nav>
        <button aria-label={t("Return to Village")} title={t("Return to Village")} onClick={() => send("ReturnVillage")}>
          <Home />
        </button>
        <button aria-label={t("Sound")} onClick={toggleSound}>
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button aria-label={t("Pause")} onClick={back}>
          <Pause />
        </button>
      </nav>

      {/* Spirit Switch Dock */}
      <div className="spirit-dock">
        {hud.team.map((m, i) => {
          const isAct = i === hud.active;
          const healing = !isAct && m.hp > 0 && m.hp < m.max;
          const hpPct = (100 * m.hp) / Math.max(1, m.max);
          return (
            <button
              key={m.uid}
              className={
                "spirit-slot" +
                (isAct ? " current" : "") +
                (m.hp <= 0 ? " fainted" : "") +
                (healing ? " healing" : "")
              }
              style={{ "--element": palette[db.species[m.id].kind] } as React.CSSProperties}
              disabled={m.hp <= 0}
              onClick={() => send({ Switch: i })}
              title={`${t(db.species[m.id].name)} [${i + 1}]`}
            >
              <span className="slot-key">{i + 1}</span>
              <span className="slot-stars">{"★".repeat(m.stars)}</span>
              <img src={portraits[m.id]} alt={t(db.species[m.id].name)} />
              <div className="mini-bar">
                <div
                  style={{
                    width: hpPct + "%",
                    background: m.hp < m.max * 0.3 ? "#ff6e66" : "#7be5ab",
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Skills + Dash Dock */}
      <div className="skill-dock">
        <div className="skill-row">
          {Array.from({ length: 4 }, (_, i) => {
            const slot = hud.active_skills[i];
            if (!slot)
              return (
                <div className="skill-slot empty" key={"a" + i}>
                  <Shield />
                </div>
              );
            const def = db.active_skills[slot.id];
            return (
              <div
                className="skill-slot active-skill"
                style={{ "--element": palette[def.kind] } as React.CSSProperties}
                key={"a" + i}
                title={`${t(def.name)} Lv.${slot.level}: ${t(def.desc)}`}
              >
                <div
                  className="cd-overlay"
                  style={{ height: Math.round(slot.cd_ratio * 100) + "%" }}
                />
                {elemIcon(def.kind)}
                <small>Lv.{slot.level}</small>
              </div>
            );
          })}
        </div>
        <div className="skill-row">
          {Array.from({ length: 4 }, (_, i) => {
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

      {/* Mobile controls */}
      <Joystick />
      <button
        className="action wild-dash"
        onPointerDown={(e) => {
          e.preventDefault();
          dashQueued = true;
        }}
      >
        <Wind />
      </button>

      {/* Level Up Draft Modal */}
      {hud.status === "LevelUp" && (
        <div className="shade">
          <section className="draft-modal">
            <h2>
              <span>
                <Sparkles /> {t("Level Up! Choose a Skill")} · Lv.{hud.run_level}
              </span>
            </h2>
            <div className="draft-grid">
              {hud.level_choices.map((ch, idx) => {
                if (ch.kind === "HealBonus") {
                  return (
                    <button
                      key={"h" + idx}
                      className="draft-card bonus"
                      onClick={() => send({ PickUpgrade: idx })}
                    >
                      <span className="draft-badge">{t("BONUS")}</span>
                      <Heart />
                      <strong>{t("Restored health · +5% ATK")}</strong>
                      <p>{t("Restore 40% team HP and gain +5% ATK permanently")}</p>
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
                return (
                  <button
                    key={ch.kind + ch.id}
                    className={"draft-card " + (isAct ? "is-act" : "is-pas")}
                    style={{ "--element": tint } as React.CSSProperties}
                    onClick={() => send({ PickUpgrade: idx })}
                  >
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
                    <div className="draft-icon">
                      {isAct
                        ? elemIcon(db.active_skills[ch.id].kind)
                        : passiveIcon(db.passive_skills[ch.id].stat)}
                    </div>
                    <strong>{t(def.name)}</strong>
                    <p>{t(def.desc)}</p>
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
          <section className="summary-modal">
            <h2>
              <span>
                {hud.status === "Victory"
                  ? t("Victory · Wind Crest Won!")
                  : t("Defeated · All Spirits Fainted")}
              </span>
            </h2>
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
                <small>{t("Eggs")}</small>
                <strong>{hud.eggs_hatched}</strong>
              </div>
            </div>
            <div className="row">
              {hud.status === "Victory" && (
                <button
                  className="active"
                  onClick={() => send("ContinueEndless")}
                >
                  <Play /> {t("Continue Endless")}
                </button>
              )}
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

function App() {
  const hour = Math.floor(hud.minutes / 60);
  const inWild = hud.map === 2;
  return (
    <>
      {inWild ? (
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
          </header>
          <nav>
            {menuItems.slice(0, 2).map(([s, I]) => (
              <button
                title={t(s)}
                aria-label={t(s)}
                key={s}
                onClick={() => open(s)}
              >
                <I />
              </button>
            ))}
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
                <button
                  className="wild-cta"
                  onClick={() => send("EnterWild")}
                >
                  <Swords />
                  {t("Enter Wild Battle")}
                </button>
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
          <section onClick={(e) => e.stopPropagation()}>
            <h2>
              {t(panel)}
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
  if (hud.status === "LevelUp" && ["1", "2", "3"].includes(k)) {
    send({ PickUpgrade: Number(k) - 1 });
    return;
  }
  if (hud.map === 2 && !panel && hud.status === "Fighting") {
    if (k === " " || k === "shift") {
      dashQueued = true;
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

// Gamepad face buttons polling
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
  }
} catch {
  toast("Storage unavailable");
}
setInterval(() => {
  if (!document.hidden) save();
}, 15000);

render();
