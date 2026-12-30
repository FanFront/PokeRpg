import { tr } from "./growth";
import "./assist-tactics.css";

const names = ["Breakout", "Escort", "Breach", "Relief"] as const;
type Name = (typeof names)[number];
export interface TacticsHud {
  tactic: null | { tactic: Name; reason: string; amount: number };
  tactics: { counts: number[]; gains: number[]; cooldown: number };
}
const title = (n: Name) =>
  tr(
    { Breakout: "突围", Escort: "护送", Breach: "破阵", Relief: "回援" }[n],
    n,
  );
const value = (n: Name, amount: number) => {
  const a = Number(amount.toFixed(2));
  return {
    Breakout: tr("强化 " + a + " 次命中", a + " boosted hits"),
    Escort: tr("+" + a + " 护盾", "+" + a + " shield"),
    Breach: tr("额外削盾 " + a, "+" + a + " shield damage"),
    Relief: tr("回复 " + a + " 生命", "+" + a + " HP"),
  }[n];
};
export function TacticInfo({ kind, solo }: { kind: number; solo: boolean }) {
  const n = ([0, 1, 3, 2, 2, 0, 1, 3] as const)[kind];
  const detail = [
    tr(
      "范围内至少 5 敌，援护对普通怪伤害 +40%",
      "5+ foes in range give +40% assist damage to common foes",
    ),
    tr(
      "每清除 1 枚敌弹获得 2 护盾，最多 10",
      "Gain 2 shield per hostile shot cleared, up to 10",
    ),
    tr(
      "最近的 3 盾以上首领额外削盾 1",
      "Deal 1 extra shield damage to the nearest boss with 3+ shield",
    ),
    tr("生命 ≤50% 时自身回复最大生命的 8%", "At ≤50% HP, recover 8% max HP"),
  ][n];
  return (
    <div className="tactic-info">
      <b>{title(names[n])}</b> ·{" "}
      {tr("满充能换下时，", "Swap to a charged ally · ")}
      {detail}
      {solo && (
        <div>
          {tr(
            "孵蛋并编入第二只伙伴，开启接力。",
            "Hatch an egg and deploy a second spirit to relay.",
          )}
        </div>
      )}
    </div>
  );
}
export function TacticStatus({
  h,
}: {
  h: TacticsHud & { switch_cd_ratio: number };
}) {
  const p = h.tactic;
  if (!p) return null;
  const { reason, amount, tactic } = p;
  const line: Record<string, string> = {
    waiting: tr("等待援护", "Charging assist"),
    cooldown:
      tr("战术冷却 ", "Tactic CD ") + amount.toFixed(1) + tr(" 秒", "s"),
    crowd: amount + "/5",
    ordinary: tr("靠近普通怪", "Find common foes"),
    full: tr("护盾已满", "Shield full"),
    shots: tr("等待敌弹", "Wait for shots"),
    boss: tr("靠近 3 盾以上首领", "Near boss with 3+ shield"),
    health: tr("生命降至 50%", "At ≤50% HP"),
    ready:
      h.switch_cd_ratio > 0
        ? tr("换人冷却", "Swap on cooldown")
        : value(tactic, amount),
  };
  return (
    <div
      className="tactic-status"
      data-ready={reason === "ready" && h.switch_cd_ratio <= 0}
    >
      <b>{title(tactic)}</b> · {line[reason]}
    </div>
  );
}
export function TacticReport({ h }: { h: TacticsHud }) {
  return (
    <>
      {names.map(
        (n, i) =>
          h.tactics.counts[i] > 0 && (
            <div key={n} className="tactic-result">
              <b>
                {title(n)} ×{h.tactics.counts[i]}
              </b>{" "}
              · {value(n, h.tactics.gains[i])}
            </div>
          ),
      )}
    </>
  );
}
