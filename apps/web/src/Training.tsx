import { useLayoutEffect } from "react";
import { growth, tr } from "./growth";
import { t } from "./i18n";
import db from "../../../content/data/vale.json";
import type { HudSnapshot } from "./main";
import type { Command } from "./pkg/game_wasm";

const pathName = (i: number) =>
  [tr("震爆", "Echo"), tr("御风", "Guard"), tr("接力", "Relay")][i];
type Need = ReturnType<typeof growth>["evolution"];
function gap(n: Need, unit: string) {
  if (!n || n.ready) return "";
  return (
    tr("差 ", "Need ") +
    [
      n.missing && n.missing + " " + unit,
      n.shards && n.shards + " " + t("Shards"),
    ]
      .filter(Boolean)
      .join(" · ")
  );
}

export function Training({
  h,
  id,
  send,
}: {
  h: HudSnapshot;
  id: number;
  send: (cmd: Command) => void;
}) {
  const g = growth(h.meta, id),
    rec = h.meta.roster[id],
    field = h.map >= 2;
  useLayoutEffect(() => {
    const selector = g.evolve ? ".evolve-now" : ".mastery-strip";
    const target = document.querySelector<HTMLElement>(selector);
    target?.scrollIntoView({ block: "nearest" });
    if (target?.matches("button:enabled"))
      target.focus({ preventScroll: true });
  }, [id]);
  const unlockedNatures = ((rec as any).natures_unlocked ?? 0) as number;
  const equippedNature = ((rec as any).equipped_nature ?? null) as number | null;
  const shinyUnlocked = Boolean((rec as any).shiny_unlocked);
  const shinyEquipped = Boolean((rec as any).shiny_equipped);
  const natureNamesZh = ["勇猛", "疾风", "坚毅", "灵巧", "锐眼", "炽烈", "沉稳", "幸运"];
  const natureList = ((db as any).natures ?? []) as { id: number; name: string; bonus: string; cost: string }[];
  return (
    <div className="mastery-strip">
      {g.evolution && !g.evolve && (
        <small>
          {t("Evolve")} · {gap(g.evolution, tr("灵核", "cores"))}
        </small>
      )}
      <div className="nature-shiny-row" style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginBottom: 6 }}>
        <small style={{ opacity: 0.85 }}>
          {tr("性格", "Nature")} ({[0,1,2,3,4,5,6,7].filter((b) => (unlockedNatures & (1 << b)) !== 0).length}/8)
        </small>
        <button
          type="button"
          className={`mini-btn ${equippedNature === null ? "active" : ""}`}
          disabled={field || equippedNature === null}
          onClick={() => send({ EquipNature: { sp: id, nature: null } } as any)}
        >
          {tr("中性", "Neutral")}
        </button>
        {natureList.map((n) => {
          const owned = (unlockedNatures & (1 << n.id)) !== 0;
          if (!owned) return null;
          const active = equippedNature === n.id;
          return (
            <button
              key={n.id}
              type="button"
              title={`${n.bonus} / ${n.cost}`}
              className={`mini-btn ${active ? "active" : ""}`}
              disabled={field}
              onClick={() => send({ EquipNature: { sp: id, nature: active ? null : n.id } } as any)}
            >
              {tr(natureNamesZh[n.id] ?? n.name, n.name)}
            </button>
          );
        })}
        {shinyUnlocked && (
          <button
            type="button"
            className={`mini-btn shiny-btn ${shinyEquipped ? "active" : ""}`}
            disabled={field}
            title={tr("装备闪光外观：晶尘获取 +5%", "Equip Shiny palette: +5% Shards")}
            onClick={() => send({ ToggleShiny: id } as any)}
          >
            ★ {shinyEquipped ? tr("闪光:开 (+5%晶尘)", "Shiny: ON (+5%)") : tr("闪光:关", "Shiny: OFF")}
          </button>
        )}
      </div>
      <strong>
        {tr("专精", "Mastery")} · {rec.practice} {tr("修习点", "PT")}{" "}
        {field && tr(" · 需回村研习或切换", " · Train or equip in town")}
      </strong>
      <div className="mastery-btns">
        {rec.paths.map((rank, path) => {
          const n = g.paths[path],
            active = rank > 0 && rec.equipped === path;
          const lvl = rank + (n ? 1 : 0);
          const tip = [
            tr(
              `每3击范围爆发 ${25 + 15 * lvl}%`,
              `3rd hit ${25 + 15 * lvl}% AoE`,
            ),
            tr(`闪避 +${1 + lvl} 盾 (叠3)`, `Dash +${1 + lvl} shield`),
            tr(`切入 +${3 * lvl} 共鸣`, `Swap +${3 * lvl} res`),
          ][path];
          return (
            <div key={path} className={"m-btn" + (active ? " active" : "")}>
              <strong>
                {pathName(path)} Lv.{rank}
              </strong>
              <small>{tip}</small>
              {n ? (
                <>
                  <small>
                    {rec.practice}/{n.cost[0]} PT
                    <br />
                    {h.meta.shards}/{n.cost[1]} {t("Shards")}
                  </small>
                  <button
                    disabled={field || !n.ready}
                    onClick={() => send({ Train: { sp: id, path } })}
                  >
                    {n.ready ? tr("研习并启用", "Train & use") : gap(n, "PT")}
                  </button>
                </>
              ) : (
                <small>MAX</small>
              )}
              {active ? (
                <small>{tr("已启用", "Active")}</small>
              ) : (
                rank > 0 && (
                  <button
                    disabled={field}
                    onClick={() => send({ EquipPath: { sp: id, path } })}
                  >
                    {tr("免费启用", "Equip free")}
                  </button>
                )
              )}
            </div>
          );
        })}
      </div>
      <details>
        <summary>
          {tr(
            "资源来源 · 晶尘由全队共享",
            "Resource guide · Shards are shared",
          )}
        </summary>
        {tr(
          "完成一波获得修习点，前 12 波有效。击杀敌人可获得晶尘，累计击杀、击败首领或孵出重复伙伴可获得灵核。",
          "Earn PT for each of the first 12 waves. Kills grant Shards. Earn cores from kill milestones, bosses and duplicate eggs.",
        )}
      </details>
    </div>
  );
}

export function receipt(c: Command, b: HudSnapshot, h: HudSnapshot) {
  const fail = tr("未执行，请检查资源和等级", "Check resources and rank");
  const delta = (n: number) => (n > 0 ? "+" + n : String(n));
  const shards = t("Shards") + " " + delta(h.meta.shards - b.meta.shards);
  const cores = (id: number) =>
    h.meta.roster[id].cores - b.meta.roster[id].cores;
  if (c === "HatchAllEggs" || (typeof c === "object" && "HatchEgg" in c)) {
    const count = h.eggs_hatched - b.eggs_hatched;
    const gain = h.meta.roster.reduce((s, _, id) => s + cores(id), 0);
    return count
      ? `${t("Hatch")} ×${count} · ${tr("新伙伴", "New")} +${count - gain} · ${t("Cores")} +${gain} · ${shards}`
      : fail;
  }
  if (typeof c !== "object") return;
  if ("Train" in c || "EquipPath" in c) {
    const { sp, path } = "Train" in c ? c.Train : c.EquipPath;
    const old = b.meta.roster[sp],
      r = h.meta.roster[sp];
    if (h.map >= 2) return tr("请先回村", "Return to town first");
    if ("EquipPath" in c)
      return r.equipped === path && r.paths[path]
        ? pathName(path) + tr(" · 免费启用", " · Equipped free")
        : fail;
    return r.paths[path] > old.paths[path]
      ? `${pathName(path)} Lv.${old.paths[path]} → Lv.${r.paths[path]} · ${tr("修习点", "PT")} ${delta(r.practice - old.practice)} · ${shards}`
      : fail;
  }
  if ("EvolveSpirit" in c) {
    const id = c.EvolveSpirit,
      names = db.species[id].evolutions;
    return cores(id) < 0
      ? `${t(names[b.meta.roster[id].evo])} → ${t(names[h.meta.roster[id].evo])} · ${t("Cores")} ${cores(id)} · ${shards}`
      : fail;
  }
  if ("BuyMeta" in c) {
    const id = c.BuyMeta,
      lv = h.meta.upgrades[id];
    return lv > b.meta.upgrades[id]
      ? `${t(db.meta_upgrades[id].name)} Lv.${b.meta.upgrades[id]} → Lv.${lv} · ${shards}`
      : fail;
  }
}
