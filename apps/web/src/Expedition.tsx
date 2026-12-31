import { useState } from "react";
import type { HudSnapshot } from "./main";
import db from "../../../content/data/vale.json";
import { palette, t } from "./i18n";
import { tr, growth, readySpirits } from "./growth";
import {
  CornerFiligree,
  PixelCoreIcon,
  PixelShardIcon,
  PixelUiIcon,
} from "./uiArt";
import "./expedition.css";

export function Expedition({
  h,
  portrait,
  time,
  act,
  preview,
  train,
}: {
  h: HudSnapshot;
  portrait: (id: number, evo: number) => string;
  time: string;
  act: (cmd: "RestartRun" | "ReturnVillage" | "ContinueEndless") => void;
  preview: () => void;
  train: (id: number) => void;
}) {
  const [target, setTarget] = useState<number | null>(null);
  const r = h.report!,
    win = h.status === "Victory",
    extracted = win && !!r.extracted,
    pending = h.won && !h.done;
  const ready = readySpirits(h.meta),
    eggs = h.meta.eggs.some(Boolean);
  const primary = win
    ? r.first_crest && pending
      ? "lab"
      : extracted
        ? ready.length || eggs
          ? "train"
          : "lab"
        : "continue"
    : ready.length || eggs
      ? "train"
      : "retry";
  const go = (id: number) => (win && !extracted ? setTarget(id) : train(id));
  const coreCount = r.cores.reduce((a, b) => a + b, 0);
  const ids = new Set([
    ...h.team.map((m) => m.id),
    ...r.cores.flatMap((n, i) => (n || r.practice?.[i] ? [i] : [])),
  ]);
  const title = extracted
    ? tr("安全撤离", "Safe Extraction")
    : win
      ? tr("远征胜利", "Victory")
      : h.endless
        ? tr("无尽结束", "Endless complete")
        : tr("远征战败", "Defeat");
  const extractMult = (r.extraction_mult || 1).toFixed(2).replace(/\.?0+$/, "");
  const action = (id: string) => (primary === id ? "btn-gold" : "");
  return (
    <div className="shade">
      <section
        className={"ornate-panel expedition" + (extracted ? " extracted" : "")}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <CornerFiligree />
        <h2>
          <span>
            <PixelUiIcon name={win ? "crown" : "home"} size={22} />
            {title}
            {extracted && <em className="extract-badge">×{extractMult}</em>}
          </span>
          <small>
            {t(db.threat_tiers[h.threat_tier].name)} ·{" "}
            {["I", "II", "III"][h.threat_tier]}
          </small>
        </h2>
        {target !== null ? (
          <div className="leave-run">
            <p>
              {tr(
                "回村培养将结束本局，无法再继续无尽。",
                "Returning to train ends this run and closes Endless.",
              )}
            </p>
            <button autoFocus onClick={() => setTarget(null)}>
              {tr("取消", "Cancel")}
            </button>
            <button className="btn-gold" onClick={() => train(target)}>
              {tr("确认回村", "End run")}
            </button>
          </div>
        ) : (
          <>
            <div className="ledger">
              {extracted && (
                <div className="extract-summary">
                  <strong>
                    {tr("撤离倍率", "Extraction Multiplier")} ×{extractMult}
                  </strong>
                  <span>
                    {tr("额外晶尘", "Bonus Shards")} +{r.extraction_bonus_shards}
                    {" · "}
                    {tr("出战小队", "Squad")} +1 {tr("灵核", "Core")}
                  </span>
                </div>
              )}
              {(r.first_crest || r.unlocked !== null) && (
                <div className="honor">
                  {win ? "✦ " : tr("已达成 · ", "Achieved · ")}
                  {[
                    r.first_crest && tr("风之徽章", "Wind Crest"),
                    r.unlocked !== null &&
                      tr("解锁 ", "Unlocked ") +
                        t(db.threat_tiers[r.unlocked].name),
                  ]
                    .filter(Boolean)
                    .join("  /  ")}
                </div>
              )}
              {pending && (
                <div className="pending">
                  {tr(
                    "研究所博士处待领取 · 60 晶尘",
                    "Claim 60 Shards from Professor Aster at the lab",
                  )}
                </div>
              )}
              {(h.earned_sigils ?? []).some((n) => n > 0) && (
                <div className="honor">
                  ✦ {(h.earned_sigils ?? [])
                    .map((n, i) =>
                      n > 0 ? `+${n} ${t(((db as any).apex_lords ?? [])[i]?.sigil_name ?? "Sigil")}` : "",
                    )
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              )}
              {(h.meta.dispatches?.length ?? 0) > 0 && (h.elapsed >= 160 || win) && (
                <div className="pending">
                  {tr(
                    `回村自动结算 ${h.meta.dispatches!.length} 队派遣奖励`,
                    `${h.meta.dispatches!.length} Dispatch reward(s) ready upon returning to village`,
                  )}
                </div>
              )}
              <div className="run-facts">
                {time}　{t("Wave")} {h.wave}　{t("Kills")} {h.kills}
                {"　"}
                {tr("擦弹", "Graze")} {h.graze_count}
              </div>
              <div className="kept">
                {tr("收益已保留", "Rewards kept")}
                {h.endless && tr(" · 含通关阶段", " · includes main run")}
                {!win &&
                  h.endless &&
                  tr(" · 未获撤离倍率加成", " · no extraction bonus")}
              </div>
              <div className="loot">
                <b>
                  <PixelShardIcon size={18} />
                  {t("Shards")} +{h.earned_shards}
                </b>
                <b>
                  <PixelUiIcon name="egg" size={18} />
                  {t("Eggs")} +{h.collected_eggs_total}
                </b>
                <b>
                  <PixelCoreIcon size={18} />
                  {tr("灵核", "Cores")} +{coreCount}
                </b>
              </div>
              <div className="kept">
                {tr("本局成长", "Spirit growth")}{" "}
                {!r.practice && tr(" · 本局记录不完整", " · Incomplete record")}
              </div>
              {Array.from(ids, (id) => {
                const rec = h.meta.roster[id],
                  g = growth(h.meta, id);
                return (
                  <button
                    key={id}
                    className="run-spirit"
                    onClick={() => go(id)}
                  >
                    <img src={portrait(id, rec.evo)} alt="" />
                    <strong>{t(db.species[id].evolutions[rec.evo])}</strong>
                    <span>
                      {r.practice &&
                        tr("修习", "PT") + " +" + r.practice[id] + " · "}
                      {tr("灵核", "Core")} +{r.cores[id]}
                    </span>
                    <em>{g.label || tr("查看", "View")} ›</em>
                  </button>
                );
              })}
              {!win && h.wave === 1 && (
                <div className="pending">
                  {tr(
                    "坚持 40 秒，每位出战伙伴获得 1 修习点",
                    "Survive 40s for 1 PT per deployed spirit",
                  )}
                </div>
              )}
              {((r.keystone !== null && r.keystone !== undefined) || (r.awakenings && r.awakenings.length > 0)) && (
                <div className="run-build-summary">
                  {r.keystone && db.keystones[r.keystone[0]] && (
                    <span className={"build-chip ks" + (r.keystone[1] ? " overloaded" : "")}>
                      {r.keystone[1] ? "★ " : "◆ "}
                      {t(db.keystones[r.keystone[0]].name)}
                    </span>
                  )}
                  {(r.awakenings ?? []).map(([sp, br, tr]) => {
                    const spDef = db.species[sp];
                    const aw = db.awakenings[sp * 2 + Math.max(0, br - 1)];
                    if (!spDef || !aw) return null;
                    return (
                      <span key={`rbs_${sp}`} className="build-chip aw">
                        ✦ {t(spDef.name)} · {t(aw.name)} T{tr}
                      </span>
                    );
                  })}
                </div>
              )}
              {r.recap &&
                (r.recap.entries.length > 0 ||
                  r.recap.breaks > 0 ||
                  r.recap.reactions > 0) && (() => {
                  const recap = r.recap;
                  const topEntries = recap.entries.slice(0, 5);
                  const topDmg = Math.max(1, topEntries[0]?.damage ?? 1);
                  const totalDmg = Math.max(1, recap.total);
                  const fmtDmg = (n: number) =>
                    n >= 1_000_000
                      ? (n / 1_000_000).toFixed(2) + "M"
                      : n >= 10_000
                        ? (n / 1000).toFixed(1) + "k"
                        : n >= 1000
                          ? (n / 1000).toFixed(2) + "k"
                          : String(n);
                  const sourceName = (e: {
                    kind: string;
                    id: number;
                  }): string => {
                    if (e.kind === "spirit") {
                      const sp = db.species[e.id];
                      const evo = h.meta.roster[e.id]?.evo ?? 0;
                      return sp ? t(sp.evolutions[evo] || sp.name) : `#${e.id}`;
                    }
                    if (e.kind === "skill") {
                      const sk = db.active_skills[e.id];
                      const owned = h.active_skills.find((x) => x.id === e.id);
                      if (!sk) return `#${e.id}`;
                      return owned && owned.level >= 6
                        ? t(sk.evolved_name)
                        : t(sk.name);
                    }
                    if (e.kind === "awakening") return t("Spirit Awakening");
                    if (e.kind === "keystone") {
                      const ks = db.keystones[e.id];
                      return ks ? t(ks.name) : t("Build Keystone");
                    }
                    if (e.kind === "reaction") return t("Elemental reaction");
                    return t("Relics & DoT");
                  };
                  return (
                    <div className="damage-recap">
                      <div className="recap-head">
                        <span>{t("Damage Breakdown")}</span>
                        <small>
                          {t("Breaks")} {recap.breaks} · {t("Reactions")}{" "}
                          {recap.reactions}
                        </small>
                      </div>
                      <div className="recap-bars">
                        {topEntries.map((e, i) => {
                          const share = (e.damage / totalDmg) * 100;
                          const pctLabel =
                            share > 0 && share < 1
                              ? "<1%"
                              : `${Math.round(share)}%`;
                          const width = Math.max(4, (e.damage / topDmg) * 100);
                          return (
                            <div
                              key={`${e.kind}_${e.id}_${i}`}
                              className="recap-row"
                              style={
                                {
                                  "--bar-color": palette[e.elem] || "#ffe275",
                                } as React.CSSProperties
                              }
                            >
                              <span className="recap-name">
                                <i className="recap-dot" />
                                {sourceName(e)}
                              </span>
                              <span className="recap-track">
                                <span
                                  className="recap-fill"
                                  style={{ width: `${width}%` }}
                                />
                              </span>
                              <span className="recap-val">
                                {fmtDmg(e.damage)} <em>{pctLabel}</em>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              <details>
                <summary>{tr("战斗详情", "Battle details")}</summary>
                <p>
                  {t("Boss")} ×{h.boss_kills} ·{" "}
                  {[
                    ...h.active_skills.map(
                      (x) => t(db.active_skills[x.id].name) + " Lv." + x.level,
                    ),
                    ...h.passive_skills.map(
                      (x) => t(db.passive_skills[x.id].name) + " Lv." + x.level,
                    ),
                    ...h.relics.map((i) => t(db.relics[i].name)),
                    ...h.synergies.map((i) => t(db.synergies[i].name)),
                  ].join(" · ")}
                </p>
              </details>
            </div>
            <div className="run-actions">
              <button
                className={action("lab")}
                onClick={() => act("ReturnVillage")}
              >
                {pending
                  ? tr("回村找博士", "Visit lab")
                  : tr("回村", "Village")}
              </button>
              {win && !extracted && (
                <button
                  className={action("continue")}
                  onClick={() => act("ContinueEndless")}
                >
                  {tr("继续无尽", "Endless")}
                </button>
              )}
              <button
                className={action("train")}
                onClick={() => go(ready[0]?.id ?? (eggs ? -1 : h.team[0].id))}
              >
                {!ready.length && eggs
                  ? tr("回村孵化", "Hatch in town")
                  : tr("回村培养", "Train in town")}
              </button>
              <button onClick={preview}>{tr("查看工坊", "Sanctuary")}</button>
              <button
                className={action("retry")}
                onClick={() => act("RestartRun")}
              >
                {tr("再来一局", "Retry")}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
