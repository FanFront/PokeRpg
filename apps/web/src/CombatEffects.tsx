import React, { useLayoutEffect, useRef, useState } from "react";
import {
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Crosshair,
  Plus,
  X,
} from "lucide-react";
import db from "../../../content/data/vale.json";
import { t } from "./i18n";
import {
  changeEffects,
  currentPreset,
  vfxSettings,
  type Preset,
  type EffectsPreferences,
} from "./vfxSettings";
import {
  categories,
  crossfire,
  spiritOffset,
  stressTest,
  moveName,
  movesFor,
  type PreviewMove,
} from "./moveCatalog";
import { looks } from "./buddy";
import { createPreview } from "./vfxPreview";

const sliders = {
  ally: "Ally opacity",
  enemy: "Enemy opacity",
  particles: "Particle density",
  bloom: "Bloom intensity",
  trails: "Trail intensity",
  shake: "Screen shake",
} as const;
const switches = {
  ultimate: "Ultimate cinematics",
  numbers: "Damage numbers",
  adaptive: "Adaptive performance",
} as const;

export function CombatEffects() {
  const [prefs, setPrefs] = useState({ ...vfxSettings });
  const [stored, setStored] = useState(true);
  function update(change: Preset | Partial<EffectsPreferences>, reset = false) {
    setStored(changeEffects(change, reset));
    setPrefs({ ...vfxSettings });
  }
  return (
    <div className="vfx-controls">
      <div className="vfx-row">
        {(["Simple", "Balanced", "Vivid", "Custom"] as const).map((p) => (
          <button
            key={p}
            aria-pressed={currentPreset() === p}
            onClick={() => update(p)}
          >
            {t(p)}
          </button>
        ))}
      </div>
      {(Object.keys(sliders) as (keyof typeof sliders)[]).map((k) => (
        <label className="vfx-option" key={k}>
          {t(sliders[k])}
          <input
            aria-label={t(sliders[k])}
            type="range"
            min="0"
            max="100"
            value={Math.round(prefs[k] * 100)}
            onChange={(e) =>
              update({ [k]: e.currentTarget.valueAsNumber / 100 })
            }
          />
          <output>{Math.round(prefs[k] * 100)}%</output>
        </label>
      ))}
      {(Object.keys(switches) as (keyof typeof switches)[]).map((k) => (
        <label key={k} className="vfx-option">
          {t(switches[k])}
          <input
            type="checkbox"
            checked={prefs[k]}
            onChange={(e) => update({ [k]: e.currentTarget.checked })}
          />
        </label>
      ))}
      <p className="muted">
        {t(
          "Adaptive performance reduces only particles and trails. Danger outlines remain visible.",
        )}
      </p>
      <button onClick={() => update("Balanced", true)}>
        <RotateCcw size={14} />
        {t("Restore defaults")}
      </button>
      {!stored && <p role="alert">{t("Storage unavailable")}</p>}
    </div>
  );
}

const duration = 3;
function Playback({ moves }: { moves: PreviewMove[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const timeline = useRef<HTMLInputElement>(null);
  const clock = useRef({ time: 0, playing: true, loop: true });
  const [playing, setPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const current = useRef(moves);
  function seek(time: number, play: boolean) {
    clock.current.time = time;
    clock.current.playing = play;
    setPlaying(play);
  }
  useLayoutEffect(() => {
    current.current = moves;
    seek(0, true);
  }, [moves]);
  useLayoutEffect(() => {
    const preview = createPreview(canvas.current!);
    let frame: number;
    let previous = performance.now();
    const animate = (now: number) => {
      const c = clock.current;
      if (c.playing) {
        c.time += Math.max(0, Math.min(0.1, (now - previous) / 1000));
        if (c.time >= duration) {
          if (c.loop) c.time %= duration;
          else seek(duration, false);
        }
      }
      previous = now;
      timeline.current!.value = String(c.time);
      preview.render(current.current, c.time);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      preview.dispose();
    };
  }, []);
  return (
    <div className="move-stage">
      <canvas
        ref={canvas}
        width="640"
        height="320"
        aria-label={t("Move preview")}
      />
      <input
        aria-label={t("Playback position")}
        ref={timeline}
        type="range"
        min={0}
        max={duration}
        step={0.01}
        defaultValue={0}
        onInput={(e) => seek(e.currentTarget.valueAsNumber, false)}
      />
      <div className="vfx-row">
        <button
          onClick={() =>
            seek(
              clock.current.time >= duration ? 0 : clock.current.time,
              !playing,
            )
          }
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
          {t(playing ? "Pause" : "Play")}
        </button>
        <button onClick={() => seek(0, true)}>
          <RotateCcw size={14} />
          {t("Replay")}
        </button>
        <button
          aria-pressed={loop}
          onClick={() => {
            clock.current.loop = !loop;
            setLoop(!loop);
          }}
        >
          <Repeat size={14} />
          {t("Loop")}
        </button>
        <button onClick={() => seek(2, false)}>
          <Crosshair size={14} />
          {t("Impact")}
        </button>
      </div>
    </div>
  );
}

export function MoveGuide() {
  const [category, setCategory] =
    useState<(typeof categories)[number]>("Active skills");
  const [moves, setMoves] = useState(() =>
    movesFor("Active skills").slice(0, 1),
  );
  const selected = moves[moves.length - 1];
  const options = movesFor(category);
  const skill = db.active_skills[selected.id];
  const spirit =
    category === "Spirits"
      ? db.species[Math.floor(spiritOffset(selected.id) / 3)]
      : undefined;
  const pinned = moves.slice(0, -1);
  const patch = (change: Partial<PreviewMove>) =>
    setMoves([...pinned, { ...selected, ...change }]);
  return (
    <div className="move-guide">
      <Playback moves={moves} />
      <div className="move-options">
        <div className="move-pickers">
          <select
            aria-label={t("Category")}
            value={category}
            onChange={(e) => {
              const next = categories[e.currentTarget.selectedIndex];
              setCategory(next);
              setMoves([...pinned, movesFor(next)[0]]);
            }}
          >
            {categories.map((name) => (
              <option key={name} value={name}>
                {t(name)}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Attack")}
            value={selected.id}
            onChange={(e) => {
              const next = options[e.currentTarget.selectedIndex];
              patch({ id: next.id, level: next.id < 103 && category === "Spirits" ? Math.min(selected.level, 3) : selected.level });
            }}
          >
            {options.map((move) => (
              <option key={move.id} value={move.id}>
                {moveName({ ...move, level: selected.level })}
              </option>
            ))}
          </select>
        </div>
        {skill && (
          <>
            <div className="vfx-row" role="group" aria-label={t("Lv")}>
              {[1, 2, 3, 4, 5, 6].map((level) => (
                <button
                  key={level}
                  aria-pressed={selected.level === level}
                  onClick={() => patch({ level })}
                >
                  {level === 6 ? "★ 6" : level}
                </button>
              ))}
            </div>
            <div className="move-evolution">
              {t(skill.name)} Lv.5 +{" "}
              {t(db.passive_skills[skill.pair_passive].name)} →{" "}
              <strong>{t(skill.evolved_name)}</strong>
            </div>
          </>
        )}
        {spirit && (
          <div className="vfx-row" role="group" aria-label={t("Evolve")}>
            {(selected.id >= 103 ? looks(selected.id < 106 ? 18 : 19) : spirit.evolutions).map((name, i) => (
              <button
                key={name}
                aria-pressed={selected.level === i + 1}
                onClick={() => patch({ level: i + 1 })}
              >
                {t(name)}
              </button>
            ))}
          </div>
        )}
        <div className="vfx-row">
          <button
            className="move-ally"
            aria-pressed={!selected.enemy}
            onClick={() => patch({ enemy: false })}
          >
            {t("Ally")}
          </button>
          <button
            className="move-enemy"
            aria-pressed={selected.enemy}
            onClick={() => patch({ enemy: true })}
          >
            {t("Enemy")}
          </button>
          {category === "Boss" && (
            <button
              aria-pressed={!!(selected.flags & 8)}
              onClick={() => patch({ flags: selected.flags ^ 8 })}
            >
              {t("Enraged")}
            </button>
          )}
          <button
            disabled={pinned.length >= 6}
            onClick={() => setMoves([...moves, { ...selected }])}
          >
            <Plus size={14} />
            {t("Layer move")}
          </button>
        </div>
        {pinned.length > 0 && (
          <div className="move-pins">
            {pinned.map((move, i) => (
              <button
                key={i}
                className={move.enemy ? "move-enemy" : "move-ally"}
                onClick={() => setMoves(moves.filter((_, j) => i !== j))}
              >
                {moveName(move)} {move.id < 18 && "Lv." + move.level}{" "}
                <X size={12} />
              </button>
            ))}
            <button onClick={() => setMoves([selected])}>
              {t("Clear layers")}
            </button>
          </div>
        )}
        <div className="vfx-row">
          <button
            onClick={() => {
              setMoves(crossfire);
              setCategory("Spirits");
            }}
          >
            {t("Same-element duel")}
          </button>
          <button
            onClick={() => {
              setMoves(stressTest);
              setCategory("Boss");
            }}
          >
            {t("6 skills + Boss")}
          </button>
        </div>
        <details>
          <summary>{t("Combat effects")}</summary>
          <CombatEffects />
        </details>
      </div>
    </div>
  );
}
