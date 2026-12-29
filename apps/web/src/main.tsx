import React from "react";
import { createRoot } from "react-dom/client";
import {
  Compass,
  BookOpen,
  Backpack,
  Users,
  Menu,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Save,
  Settings,
  Maximize,
  Sparkles,
  Flag,
  Swords,
  Footprints,
} from "lucide-react";
import init, {
  Engine,
  type Game,
  type Command,
  type Mon,
} from "./pkg/game_wasm";
import db from "../../../content/data/vale.json";
import { world } from "./world";
import { spirit } from "./art";
import * as pal from "./platform";
import "./style.css";
const wasm = await init();
const core = new Engine(Math.floor(Math.random() * 4294967296));
const state = (): Game => JSON.parse(JSON.parse(core.save()).payload);
let g = state(),
  panel = "",
  note = "",
  busy = false,
  speed = 1,
  sound = true,
  quality = 1,
  held = -1,
  timer = 0,
  last = 0,
  boost = false;
const root = createRoot(document.getElementById("root")!);
const view = world(
  document.querySelector("canvas")!,
  () => g,
  () => {
    let ptr = core.frame();
    return new Float32Array(wasm.memory.buffer, ptr, 4);
  },
);
quality = view.initial;
const portraits = db.species.map((_, i) => spirit(i).toDataURL());
const title = (m: Mon) => (m.shiny ? "✦ " : "") + db.species[m.id].name;

function render() {
  root.render(<App />);
}
function toast(s: string) {
  clearTimeout(timer);
  note = s;
  render();
  timer = window.setTimeout(() => {
    note = "";
    render();
  }, 3300);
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
  g = state();
  open("");
  save();
  toast("Journey restored");
}
async function load(i: number) {
  try {
    let s = await pal.read(i);
    if (s) restore(s);
    else toast("Empty slot");
  } catch {
    toast("Could not read save");
  }
}
function open(s: string) {
  held = -1;
  panel = s;
  note = "";
  render();
}
function back() {
  if (!busy) open(panel ? "" : "Menu");
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function send(c: Command) {
  if (busy) return;
  const before = g,
    events = core.send(c);
  g = state();
  if (!events.length) {
    render();
    return;
  }
  held = -1;
  boost = false;
  open("");
  if (events[0] == "Choose") return open("Choose a companion");
  if (before.foe || g.foe) {
    busy = true;
    clearTimeout(timer);
    for (let s of events) {
      note = s;
      if (s.includes("HP") || s.includes("Caught")) {
        view.hit();
        pal.vibrate();
      }
      render();
      await sleep(850 / speed);
    }
    busy = false;
    note = "";
    render();
  } else toast(events.join(" "));
  if (
    (!before.foe && g.foe) ||
    before.foe ||
    before.map !== g.map ||
    g.team.length !== before.team.length ||
    before.done !== g.done
  )
    save();
}
const menu = [
  ["Party", Users],
  ["Bag", Backpack],
  ["Field guide", BookOpen],
  ["Journal", Flag],
  ["Save & load", Save],
  ["Settings", Settings],
] as const;
function card(m: Mon) {
  return (
    <div className="card">
      <img src={portraits[m.id]} />
      <div>
        <strong>{title(m)}</strong> · Lv {m.level} <small>{m.status}</small>
        <div className="bar">
          <div
            style={{
              width: (100 * m.hp) / m.max + "%",
              background: m.hp < m.max * 0.3 ? "#ff8368" : "",
            }}
          />
        </div>
        {m.hp} / {m.max} HP · {db.types[db.species[m.id].kind]}
      </div>
    </div>
  );
}
function toggle() {
  sound = !sound;
  pal.play(sound);
  render();
}
function content() {
  if (panel == "Menu")
    return (
      <div className="grid">
        {menu.map(([s, I]) => (
          <button key={s} onClick={() => open(s)}>
            <I />
            {s}
          </button>
        ))}
      </div>
    );
  if (panel == "Journal")
    return db.quests.map((s, i) => (
      <p key={s} className={i == core.quest() ? "gold" : ""}>
        {i < core.quest() ? "✓ " : i == core.quest() ? "◆ " : "◇ "}
        {s}
      </p>
    ));
  if (panel == "Save & load")
    return (
      <>
        {[1, 2, 3].map((i) => (
          <div className="row" key={i}>
            Slot {i}
            <button onClick={() => save(i)}>Save</button>
            <button onClick={() => load(i)}>Load</button>
          </div>
        ))}
        <div className="row">
          <button onClick={() => pal.download(core.save())}>Export .sav</button>
          <label>
            Import .sav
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
  if (panel == "Settings")
    return (
      <>
        <div className="row">
          {["Low", "Medium", "High"].map((s, i) => (
            <button
              key={s}
              className={i == quality ? "active" : ""}
              onClick={() => {
                view.quality((quality = i));
                render();
              }}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="row">
          <button onClick={toggle}>{sound ? "Mute" : "Play music"}</button>
          <button
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen?.()
            }
          >
            <Maximize /> Fullscreen
          </button>
        </div>
        {!g.foe && (
          <p>
            Time of day{" "}
            <input
              aria-label="Time"
              type="range"
              min="0"
              max="1439"
              value={g.minutes}
              onChange={(e) => send({ Clock: +e.target.value })}
            />
          </p>
        )}
        <p id="stats">{view.stats()}</p>
        <p>
          Move with WASD, arrows or D-pad. E / Enter to interact. Esc opens the
          menu.
        </p>
      </>
    );
  if (panel == "Bag")
    return db.items.map(([s, d], i) => (
      <button
        className="wide"
        disabled={
          !g.bag[i] ||
          !g.team.length ||
          (i < 2 && (!g.foe || g.trainer)) ||
          (i == 5 && !!g.foe)
        }
        key={s}
        onClick={() => send({ Item: i })}
      >
        {s} ×{g.bag[i]} <small>{d}</small>
      </button>
    ));
  if (panel == "Party")
    return g.team.length ? (
      <>
        {g.team.map((m, i) => (
          <React.Fragment key={m.uid}>
            {i == 6 && <h3>Storage</h3>}
            <button
              className="wide"
              disabled={!i || !m.hp || (!!g.foe && i >= 6)}
              onClick={() => send({ Switch: i })}
            >
              {card(m)}
              <small>
                {i ? "Switch" : "Lead"} · {m.xp} XP
              </small>
            </button>
          </React.Fragment>
        ))}
      </>
    ) : (
      <p>Visit Professor Aster in Ember Lab.</p>
    );
  const choose = panel.startsWith("Choose");
  return db.species.slice(0, choose ? 3 : 6).map((s, i) => (
    <button
      className="wide"
      key={i}
      disabled={!choose}
      onClick={() => send({ Choose: i })}
    >
      <img src={portraits[i]} />
      <div>
        <strong style={{ color: s.color }}>
          {choose || g.seen[i] ? s.name : "???"}
        </strong>{" "}
        · {db.types[s.kind]} {g.seen[i] == 2 ? "✓" : ""}
        <br />
        {choose ? s.note : s.home}
      </div>
    </button>
  ));
}
function fight(f: Mon) {
  const a = g.team[0];
  return (
    <>
      <div className="combat">
        {card(a)}
        {card(f)}
      </div>
      <section className="battle">
        <div className="row">
          <button
            onClick={() => {
              speed = 3 - speed;
              render();
            }}
          >
            {speed}×
          </button>
          <button
            disabled={busy || g.resonance < 3}
            className={boost ? "active" : ""}
            onClick={() => {
              boost = !boost;
              render();
            }}
          >
            <Sparkles />
            Resonate {g.resonance}/3
          </button>
          <button disabled={busy} onClick={() => open("Bag")}>
            <Backpack />
            Bag
          </button>
          <button disabled={busy} onClick={() => open("Party")}>
            <Users />
            Party
          </button>
          <button disabled={busy || g.trainer} onClick={() => send("Run")}>
            <Footprints />
            Run
          </button>
        </div>
        <div className="row">
          {a.skills.map((k, i) => {
            let m = db.moves[k];
            return (
              <button
                disabled={busy}
                key={k}
                onClick={() => send(boost ? { Boost: i } : { Move: i })}
              >
                <Swords />
                {m[0]}{" "}
                <small>
                  {a.pp[i]} PP · {db.chart[+m[1]][db.species[f.id].kind]}×
                </small>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}
function App() {
  let hour = Math.floor(g.minutes / 60),
    near = ["P", "R", "M", "N", "W", "L"].some((c) =>
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([a, b]) => db.maps[g.map].rows[g.y + b]?.[g.x + a] == c),
    );
  return (
    <>
      {!g.foe ? (
        <>
          <header>
            <div className="location">
              <Compass />
              <div>
                <small>LUMEN VALE</small>
                <h1>{db.maps[g.map].name}</h1>
              </div>
            </div>
            <div className="clock">
              {hour >= 6 && hour < 18 ? <Sun /> : <Moon />}
              {String(hour).padStart(2, "0")}:
              {String(g.minutes % 60).padStart(2, "0")}
            </div>
          </header>
          <nav>
            {menu.slice(0, 3).map(([s, I]) => (
              <button title={s} aria-label={s} key={s} onClick={() => open(s)}>
                <I />
              </button>
            ))}
            <button aria-label="Sound" onClick={toggle}>
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button aria-label="Menu" onClick={back}>
              <Menu />
            </button>
          </nav>
          <footer>
            <button className="quest" onClick={() => open("Journal")}>
              <div className="diamond">
                <Sparkles />
              </div>
              <div>
                <small>FIRST LIGHT</small>
                <div>{db.quests[core.quest()]}</div>
              </div>
            </button>
            <div className="keys">
              <kbd>WASD</kbd> Move{" "}
              <button onClick={() => send("Talk")}>
                <kbd>E</kbd>Interact
              </button>
              <kbd>Esc</kbd> Menu
            </div>
          </footer>
          {near && !panel && (
            <button className="talk" onClick={() => send("Talk")}>
              E · Interact
            </button>
          )}
          <div className="pad">
            {[ChevronDown, ChevronLeft, ChevronRight, ChevronUp].map((I, i) => (
              <button
                key={i}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  move(i);
                }}
                onLostPointerCapture={() => (held = -1)}
              >
                <I />
              </button>
            ))}
          </div>
          <button className="action" onClick={() => send("Talk")}>
            A
          </button>
        </>
      ) : (
        fight(g.foe)
      )}
      {panel && (
        <div className="shade" onClick={back}>
          <section onClick={(e) => e.stopPropagation()}>
            <h2>
              {panel}
              <button aria-label="Close" onClick={back}>
                <X />
              </button>
            </h2>
            {content()}
          </section>
        </div>
      )}
      {note && <div className="toast">{note}</div>}
    </>
  );
}
function move(i: number) {
  if (panel || busy || g.foe) return;
  held = i;
  last = performance.now();
  send({ Step: i });
}
const keys = [
  "arrowdown",
  "arrowleft",
  "arrowright",
  "arrowup",
  "s",
  "a",
  "d",
  "w",
];
function confirm() {
  if (panel || g.foe) {
    let b = document.querySelectorAll<HTMLButtonElement>(
      "section button:enabled",
    );
    if (document.activeElement?.closest("section"))
      (document.activeElement as HTMLElement).click();
    else b[panel ? 1 : b.length - 1]?.focus();
  } else send("Talk");
}
function navigate(d: number) {
  let b = Array.from(
    document.querySelectorAll<HTMLButtonElement>("section button:enabled"),
  );
  if (b.length)
    b[
      (b.indexOf(document.activeElement as HTMLButtonElement) + d + b.length) %
        b.length
    ]?.focus();
}
window.onkeydown = (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase(),
    i = keys.indexOf(k);
  if (k == "escape") back();
  else if (i >= 0) {
    if (panel || g.foe) navigate([1, -1, 1, -1][i % 4]);
    else move(i % 4);
  } else if (["e", "enter", " "].includes(k)) {
    e.preventDefault();
    confirm();
  }
};
window.onkeyup = (e) => {
  if (keys.indexOf(e.key.toLowerCase()) % 4 == held) held = -1;
};
window.onblur = () => (held = -1);
let was = -1,
  buttons = "";
setInterval(() => {
  if (document.hidden) return;
  const pad = navigator.getGamepads?.()[0];
  if (pad) {
    const d = [13, 14, 15, 12].findIndex(
      (n, i) =>
        pad.buttons[n]?.pressed ||
        [pad.axes[1], -pad.axes[0], pad.axes[0], -pad.axes[1]][i] > 0.6,
    );
    if (d != was) {
      was = d;
      if (d < 0) held = -1;
      else if (panel || g.foe) navigate([1, -1, 1, -1][d]);
      else move(d);
    }
    let key = pad.buttons[0]?.pressed
      ? "a"
      : pad.buttons[1]?.pressed || pad.buttons[9]?.pressed
        ? "b"
        : "";
    if (key != buttons) {
      buttons = key;
      if (key == "a") confirm();
      if (key == "b") back();
    }
  }
  if (held >= 0 && performance.now() - last > 175) move(held);
}, 32);
setInterval(() => {
  let s = document.getElementById("stats");
  if (s) s.textContent = view.stats();
}, 600);
for (let event of ["keydown", "pointerdown"])
  window.addEventListener(event, () => pal.play(sound), { once: true });
pal.lifecycle(
  () => save(),
  back,
  () => sound,
);
try {
  let s = await pal.read(0);
  if (s && core.load(s)) g = state();
} catch {
  toast("Storage unavailable");
}
setInterval(() => {
  if (!document.hidden) save();
}, 15000);
render();
