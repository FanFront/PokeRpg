import { useState } from "react";
import db from "../../../content/data/vale.json";
import type { HudSnapshot } from "./main";
import { t } from "./i18n";
import { tr } from "./growth";
import "./journey.css";

const key = "vale.tutorial.v1";
let relayTip = false;
let movedAt = -Infinity;
let seen = new Set<string>();
try {
  seen = new Set(JSON.parse(localStorage.getItem(key) || "[]"));
} catch {}
function mark(...ids: string[]) {
  if (ids.every((id) => seen.has(id))) return;
  ids.forEach((id) => seen.add(id));
  try {
    localStorage.setItem(key, JSON.stringify([...seen]));
  } catch {}
}
export function resumeTips(h: HudSnapshot) {
  if (h.team.length && !seen.has("started"))
    mark("lab", "move", "level", "switch", "burst", "shield", "egg", "depart");
  if (h.team.length) mark("started");
}
export const reviewTips = () => {
  relayTip = false;
  seen.clear();
  mark("started");
};
export const showTip = (id: string) => !seen.has("skip") && !seen.has(id);
export function observe(b: HudSnapshot, h: HudSnapshot, moving = false, events: string[] = []) {
  if (!h.team.length) return;
  mark("started", "lab");
  if (h.map === 2) mark("depart");
  if (h.eggs_hatched > b.eggs_hatched) mark("egg");
  if (b.map !== 2 || h.map !== 2) return;
  if (moving && showTip("move")) {
    movedAt = performance.now();
    mark("move");
  }
  if (b.status === "LevelUp" && h.status !== "LevelUp") mark("level");
  // Automatic assistance can consume a full charge between HUD samples.
  if (h.tactic && (h.tactic.reason !== "waiting" || events.some(e => e.startsWith("Assist Burst · "))))
    relayTip = true;
  if (b.active !== h.active) mark("switch");
  if (b.resonance >= 100 && h.resonance < 100) mark("burst");
  if (b.boss?.shield && (!h.boss || h.boss.broken || !h.boss.shield))
    mark("shield");
}

let device = matchMedia("(pointer:coarse)").matches ? "touch" : "keys";
window.addEventListener(
  "pointerdown",
  (e) => (device = e.pointerType === "touch" ? "touch" : "keys"),
);
window.addEventListener("keydown", () => (device = "keys"));
export function padInput() {
  device = "pad";
}
const control = (keys: string, touch: string, pad: string) =>
  device === "pad" ? pad : device === "touch" ? touch : keys;
export function Hint({ h, refresh }: { h: HudSnapshot; refresh: () => void }) {
  const wild = h.map === 2;
  const interact = control("E", "A", "A");
  const dash = control("Space", t("Dash"), "A");
  const move = control("WASD", tr("摇杆", "Stick"), tr("左摇杆", "Left stick"));
  const swap = control("Q", t("Swap"), "LB/RB");
  const burst = control("E", t("Resonance Burst"), "Y");
  const hints: [string, boolean, string][] = wild
    ? [
        [
          "relay",
          !!h.tactic && (relayTip || h.tactic.reason !== "waiting"),
          h.auto_cast
            ? tr("自动换入满充能伙伴时，换下的伙伴决定战术", "Auto swaps to charged allies use the outgoing spirit’s tactic")
            : tr("点选满充能队友换人，换下的伙伴决定战术", "Select a charged ally to use the outgoing spirit’s tactic"),
        ],
        [
          "shield",
          !!h.boss?.shield && !h.boss.broken,
          tr(
            "用弱点属性破盾，再集中攻击",
            "Match the weakness to break the shield, then focus fire",
          ),
        ],
        [
          "move",
          true,
          tr(
            `自动攻击 · ${move} 移动避敌 · ${dash} 闪避`,
            `Auto attack · ${move} to move · ${dash} to dash`,
          ),
        ],
        [
          "burst",
          h.resonance >= 100,
          h.auto_cast
            ? tr(
                "共鸣已满，敌人靠近时自动释放",
                "Full resonance fires automatically near enemies",
              )
            : tr(
                `共鸣已满 · ${burst} 释放`,
                `Full resonance · ${burst} to fire`,
              ),
        ],
        [
          "switch",
          h.switch_cd_ratio <= 0 &&
            h.team.some((m, i) => i !== h.active && m.hp > 0),
          h.auto_cast
            ? tr(
                "自动换人已启用，优先应对弱点与低血量",
                "Auto swap considers weaknesses and low HP",
              )
            : tr(`${swap} 切换出战伙伴`, `${swap} to swap spirits`),
        ],
      ]
    : [
        [
          "lab",
          !h.team.length,
          h.map === 0
            ? tr(
                "向北进入红顶研究所，找博士领取伙伴",
                "Head north to the red-roof lab for a partner",
              )
            : tr(
                `靠近博士 · ${interact} 互动`,
                `Approach Aster · ${interact} to talk`,
              ),
        ],
        [
          "egg",
          h.meta.eggs.some(Boolean) && !(h.won && !h.done),
          tr(
            "工坊孵化精灵蛋，重复伙伴可得灵核和晶尘",
            "Hatch eggs at the Sanctuary. Duplicates give cores and Shards.",
          ),
        ],
      ];
  const fading = wild && performance.now() - movedAt < 450;
  const next = hints.find(
    ([id, valid]) => valid && (showTip(id) || (id === "move" && fading)),
  );
  if (!next) return null;
  const [id, message] = [next[0], next[2]];
  return (
    <div
      className={
        "journey-hint " +
        (wild ? (id === "move" && fading ? "field fading" : "field") : "")
      }
      key={id}
      data-tip={id}
    >
      <span>✦ {message}</span>
      <button
        onClick={() => {
          mark("skip");
          refresh();
        }}
      >
        {tr("跳过教学", "Skip tips")}
      </button>
      <button
        aria-label={t("Close")}
        onClick={() => {
          mark(id);
          refresh();
        }}
      >
        ×
      </button>
    </div>
  );
}

export function Threat({
  h,
  choose,
  format,
}: {
  h: HudSnapshot;
  choose: (i: number) => void;
  format: (seconds: number) => string;
}) {
  const [preview, setPreview] = useState<number | null>(null);
  const selected = h.meta.selected_threat;
  const i = preview ?? selected,
    tier = db.threat_tiers[i],
    roman = ["I", "II", "III"];
  const traits = [
    tr("标准怪潮", "Standard waves"),
    tr("更快敌人，更密弹幕", "Faster foes, dense volleys"),
    tr("强力精英，冰光集群", "Elite, frost and light packs"),
  ];
  return (
    <div className="route">
      <div className="threat-picker">
        {db.threat_tiers.map(({ id }) => (
          <button
            key={id}
            aria-pressed={id === selected}
            className={
              id === selected
                ? "active"
                : id > h.meta.threat_unlocked
                  ? "locked"
                  : ""
            }
            onClick={() => {
              if (id > h.meta.threat_unlocked) setPreview(id);
              else {
                setPreview(null);
                choose(id);
              }
            }}
          >
            {roman[id]}
          </button>
        ))}
      </div>
      <div className="tier-info" aria-live="polite">
        <strong>
          {roman[i]} · {t(tier.name)}
        </strong>
        {" · "}
        {traits[i]}
        <br />
        {t("Shards")} ×{tier.shard_mult} · {tr("掉蛋率", "Egg rate")} ×
        {tier.egg_mult} · {format(h.milestones[2])} {t("Boss")}
        {preview !== null && (
          <button onClick={() => setPreview(null)}>
            {tr("通关", "Clear")} {roman[i - 1]} {tr("解锁", "to unlock")} ·{" "}
            {tr("返回", "Back")} {roman[selected]}
          </button>
        )}
      </div>
    </div>
  );
}
export function Timeline({
  h,
  format,
}: {
  h: HudSnapshot;
  format: (s: number) => string;
}) {
  if (!h.next_target || h.boss || h.status !== "Fighting") return null;
  const [kind, at] = h.next_target;
  return (
    <div className="timeline">
      {!h.endless &&
        h.milestones.map((sec, i) => (
          <span
            key={sec}
            className={at === sec ? "next" : sec < at ? "past" : ""}
          >
            {sec < at ? "✓" : i === 2 ? "★" : "◆"} {format(sec)}
          </span>
        ))}
      <b>
        {kind === "mini"
          ? tr("距小首领", "Mini-boss in")
          : tr("距首领", "Boss in")}{" "}
        {format(Math.ceil(at - h.elapsed))}
      </b>
    </div>
  );
}
