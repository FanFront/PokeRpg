import { useEffect, useRef, useState } from "react";
import { spriteForm } from "./buddyArt";
import { PIKACHU, EEVEE, looks, abilities } from "./buddy";
import { tr } from "./growth";
import type { HudSnapshot } from "./main";
import type { Command } from "./pkg/game_wasm";

type Props = { h: HudSnapshot; send: (c: Command) => void };
export function BuddyPanel({ h, send, id }: Props & { id: number }) {
  const pika = id === PIKACHU,
    { buddies, roster, shards } = h.meta;
  const ranks = pika ? buddies.costumes : buddies.stones;
  const cores = roster[id].cores;
  const field = h.map >= 2;
  return (
    <div className="buddy-panel">
      <strong>
        {pika ? tr("搭档衣柜", "Wardrobe") : tr("进化石", "Evolution stones")} ·{" "}
        {ranks.filter(Boolean).length}/8
      </strong>
      <small>
        {tr("晶尘", "Shards")} {shards} · {tr("灵核", "Cores")} {cores}
      </small>
      <p>
        {pika
          ? tr(
              "解锁即穿戴，回村可自由换装。强化后该套普攻伤害 +20%。",
              "Unlock to wear. Swap in town. Mastery adds 20% attack damage.",
            )
          : tr(
              "战斗中点选属性，临时进化 10 秒，发动后冷却 22 秒。强化后持续 14 秒，普攻伤害 +20%。",
              "Choose a form in battle for 10s, with a 22s cooldown. Mastery extends it to 14s and adds 20% attack damage.",
            )}
      </p>
      <div className="buddy-list">
        {looks(id).map((name, form) => {
          const rank = form ? ranks[form - 1] : 1;
          const price = rank ? 30 : 20 * form;
          const equipped = pika && buddies.outfit === form;
          return (
            <div
              className={"buddy-look" + (equipped ? " worn" : "")}
              key={form}
            >
              <img
                src={`/sprites/s${id}_e${spriteForm(id, form)}.png`}
                alt=""
              />
              <span>
                {name}
                {rank === 2 && " ★"}
                <small>{abilities(id)[form]}</small>
              </span>
              {pika && rank > 0 && (
                <button
                  disabled={field || equipped}
                  onClick={() => send({ Wear: form })}
                >
                  {equipped ? tr("已穿戴", "Worn") : tr("穿戴", "Wear")}
                </button>
              )}
              {form > 0 && rank < 2 && (
                <button
                  disabled={field || shards < price || (rank === 1 && !cores)}
                  onClick={() => send({ Bond: { sp: id, form } })}
                >
                  {rank ? tr("强化", "Master") : tr("解锁", "Unlock")}
                  <small>
                    {price}
                    {tr("晶尘", " shards")}
                    {rank ? tr(" + 1核", " + 1 core") : ""}
                  </small>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ShiftDock({ h, send }: Props) {
  const { form, remaining, cooldown } = h.shift;
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const unlocked = h.meta.buddies.stones
    .map((rank, index) => (rank ? index + 1 : 0))
    .filter(Boolean);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (unlocked.length === 0) return null;
  const cooling = cooldown > 0;
  const activeSpr = spriteForm(EEVEE, form);

  return (
    <div className={"shift-dock" + (open ? " expanded" : "")} ref={rootRef}>
      {open && !cooling && (
        <div className="shift-pop" role="menu" aria-label={tr("选择进化形态", "Choose evolution")}>
          {unlocked.map((i) => (
            <button
              key={i}
              type="button"
              disabled={h.status !== "Fighting"}
              title={abilities(EEVEE)[i]}
              onClick={() => {
                send({ Transform: i });
                setOpen(false);
              }}
            >
              <img src={`/sprites/s19_e${spriteForm(EEVEE, i)}.png`} alt={looks(EEVEE)[i]} />
              <span>{looks(EEVEE)[i]}</span>
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className={"shift-trigger" + (cooling ? " cooling" : "") + (form ? " active" : "")}
        disabled={cooling || h.status !== "Fighting"}
        aria-label={tr("伊布变身", "Eevee Morph")}
        aria-expanded={open && !cooling}
        onClick={() => setOpen((v) => !v)}
      >
        <img src={`/sprites/s19_e${activeSpr}.png`} alt="" />
        <small>
          {cooling
            ? `${Math.ceil(remaining || cooldown)}s`
            : tr("变身", "Shift")}
        </small>
      </button>
    </div>
  );
}
