import { TacticReport } from "./AssistTactics";
import { useState } from "react";
import type { HudSnapshot } from "./main";
import db from "../../../content/data/vale.json";
import { t } from "./i18n";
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
    pending = h.won && !h.done;
  const ready = readySpirits(h.meta),
    eggs = h.meta.eggs.some(Boolean);
  const primary = win
    ? r.first_crest && pending
      ? "lab"
      : "continue"
    : ready.length || eggs
      ? "train"
      : "retry";
  const go = (id: number) => (win ? setTarget(id) : train(id));
  const coreCount = r.cores.reduce((a, b) => a + b, 0);
  const ids = new Set([
    ...h.team.map((m) => m.id),
    ...r.cores.flatMap((n, i) => (n || r.practice?.[i] ? [i] : [])),
  ]);
  const title = win
    ? tr("远征胜利", "Victory")
    : h.endless
      ? tr("无尽结束", "Endless complete")
      : tr("远征战败", "Defeat");
  const action = (id: string) => (primary === id ? "btn-gold" : "");
  return (
    <div className="shade">
      <section
        className="ornate-panel expedition"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <CornerFiligree />
        <h2>
          <span>
            <PixelUiIcon name={win ? "crown" : "home"} size={22} />
            {title}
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
              <div className="run-facts">
                {time}　{t("Wave")} {h.wave}　{t("Kills")} {h.kills}
                {"　"}
                {tr("擦弹", "Graze")} {h.graze_count}
              </div>
              <div className="kept">
                {tr("收益已保留", "Rewards kept")}
                {h.endless && tr(" · 含通关阶段", " · includes main run")}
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
              <details>
                <summary>{tr("战斗详情", "Battle details")}</summary>
                <TacticReport h={h} />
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
              {win && (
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
