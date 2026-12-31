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
                {form !== spriteForm(id, form) && (
                  <small>{tr("暂用原形", "Base art")}</small>
                )}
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
  return (
    <div className="shift-dock">
      {cooldown > 0 ? (
        <span>
          {form ? looks(EEVEE)[form] : tr("进化石充能", "Recharging")} ·{" "}
          {Math.ceil(remaining || cooldown)}s
        </span>
      ) : (
        h.meta.buddies.stones
          .map((rank, index) => (rank ? index + 1 : 0))
          .filter(Boolean)
          .map((i) => (
            <button
              key={i}
              disabled={h.status !== "Fighting"}
              title={abilities(EEVEE)[i]}
              onClick={() => send({ Transform: i })}
            >
              <img src={`/sprites/s19_e${spriteForm(EEVEE, i)}.png`} alt="" />
              {looks(EEVEE)[i]}
            </button>
          ))
      )}
    </div>
  );
}
