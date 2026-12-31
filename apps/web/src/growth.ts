import db from "../../../content/data/vale.json";
import type { MetaSnapshot } from "./main";
import { language } from "./i18n";

export const tr = (zh: string, en: string) => (language === "zh-CN" ? zh : en);
export function growth(meta: MetaSnapshot, id: number) {
  const r = meta.roster[id];
  const check = (cost: number[] | undefined, owned: number) => {
    if (!cost) return null;
    const missing = Math.max(0, cost[0] - owned),
      shards = Math.max(0, cost[1] - meta.shards);
    return { cost, missing, shards, ready: r.unlocked && !missing && !shards };
  };
  const evolution = id === 18 || id === 19 ? null : check(db.progression.evolution[r.evo], r.cores);
  const paths = r.paths.map((rank) =>
    check(db.progression.training[rank], r.practice),
  );
  const train = paths.some((p) => p?.ready);
  const evolve = !!evolution?.ready;
  const label = [
    evolve && tr("可进化", "Evolve"),
    train && tr("可研习", "Train"),
  ]
    .filter(Boolean)
    .join(" · ");
  return { id, evolution, paths, train, evolve, label, ready: evolve || train };
}
export const readySpirits = (m: MetaSnapshot) =>
  m.roster
    .map((_, i) => growth(m, i))
    .filter((x) => x.ready)
    .sort((a, b) => Number(b.evolve) - Number(a.evolve));
