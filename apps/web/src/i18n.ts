import db from "../../../content/data/vale.json";
import type { Strike } from "./pkg/game_wasm";
export type Locale = "zh-CN" | "en";
const key = "vale.locale";
export let language: Locale = "zh-CN";
try {
  if (localStorage.getItem(key) === "en") language = "en";
} catch {}
export function setLocale(next: Locale) {
  language = next;
  document.documentElement.lang = language;
  document.title = t("Lumen Vale • First Light");
  try {
    localStorage.setItem(key, next);
  } catch {}
}
const zh: Record<string, string> = {
  "Lumen Vale • First Light": "微光谷 · 初遇",
  "LUMEN VALE": "微 光 谷",
  "FIRST LIGHT": "微光初遇",
  Party: "队伍",
  Bag: "背包",
  "Field guide": "精灵图鉴",
  Journal: "任务日志",
  "Save & load": "存档与读档",
  Settings: "设置",
  Menu: "菜单",
  Close: "关闭",
  Sound: "声音",
  Move: "移动",
  Interact: "互动",
  "Choose a companion": "选择初始伙伴",
  Save: "存档",
  Load: "读档",
  Slot: "存档位",
  "Export .sav": "导出存档",
  "Import .sav": "导入存档",
  "Storage unavailable · Export a backup": "存储不可用，请导出存档备份",
  "Invalid or incompatible save": "存档损坏或版本不兼容",
  "Journey restored": "已读取存档",
  "Empty slot": "空存档位",
  "Could not read save": "无法读取存档",
  "Storage unavailable": "存储不可用",
  Low: "流畅",
  Medium: "标准",
  High: "精致",
  Mute: "静音",
  "Play music": "播放音乐",
  Fullscreen: "全屏",
  "Time of day": "游戏时间",
  Time: "时间",
  "Move with WASD, arrows or D-pad. E / Enter to interact. Esc opens the menu.":
    "用 WASD、方向键或十字键移动，按 E 或回车互动，按 Esc 打开菜单。",
  Storage: "精灵箱",
  Lead: "出战中",
  Switch: "换上场",
  "Visit Professor Aster in Ember Lab.": "去余烬研究所拜访星野博士吧。",
  Resonate: "共鸣",
  Run: "逃跑",
  XP: "经验",
  Lv: "等级",
  shock: "麻痹",
  burn: "灼伤",
  poison: "中毒",
  sleep: "睡眠",
  freeze: "冰冻",
  "Visit the lab first.": "先去研究所领取伙伴吧。",
  "Cannot use that now.": "现在无法使用。",
  "First Light complete! You earned a Star scroll. The valley is yours to explore.":
    "微光初遇完成！获得星落卷轴。现在可以自由探索微光谷了。",
  "Professor Aster · Spirits rested, orbs and tonics refilled.":
    "星野博士：精灵恢复了体力和招式次数，晨光珠和伤药也补好了。",
  "Rowan · Catch a wild spirit first, then face me!":
    "罗文：先收服一只野生精灵，再来挑战我！",
  "Restored health.": "恢复了体力。",
  "Condition cured.": "异常状态已解除。",
  "Escaped safely.": "成功逃脱。",
  "It broke free!": "精灵挣脱了！",
  "Out of PP.": "招式次数已用完。",
  "Defeated · Aster brought you back to the lab.":
    "战斗失败，星野博士把你带回了研究所。",
  "Wind crest won! Return to the lab.": "获得风之徽章！回研究所找博士吧。",
  "Victory · +15 XP": "战斗胜利 · 经验 +15",
  [db.dialogue.M]:
    "米拉：广场北边那栋红屋顶的房子就是研究所，博士在那里研究精灵。",
  [db.dialogue.N]: "皮普：先削弱野生精灵，再投珠收服。博士会免费补给哦。",
  [db.dialogue.R]: "罗文：你赢得了风之徽章！快带回去给博士看看。",
};
function register(original: string[], translated: string[]) {
  if (original.length !== translated.length)
    throw Error("Missing Chinese content");
  original.forEach((s, i) => (zh[s] = translated[i]));
}
register(db.types, ["火", "水", "草", "雷", "岩", "风", "冰", "光"]);
register(
  db.maps.map((m) => m.name),
  ["初光村", "余烬研究所", "微风小径"],
);
register(db.quests, [
  "前往北边的余烬研究所",
  "选择初始伙伴",
  "向东前往微风小径",
  "在草丛里收服一只精灵",
  "击败桥对面的罗文",
  "回去找星野博士",
  "微光初遇完成 · 自由探索",
]);
register(
  db.moves.map((m) => String(m[0])),
  [
    "火种",
    "烈焰踢",
    "流火雨",
    "水纹",
    "寒潮",
    "深海漩涡",
    "藤鞭",
    "毒孢子",
    "繁叶之梦",
    "电花",
    "雷脉",
    "落雷",
    "飞石",
    "地裂",
    "雪崩",
    "疾风",
    "摇篮曲",
    "暴风",
    "轻击",
    "星落",
  ],
);
register(db.items.flat(), [
  "晨光珠",
  "收服野生精灵",
  "棱彩珠",
  "提高收服概率",
  "伤药",
  "恢复 25 点体力",
  "解毒剂",
  "解除异常状态",
  "甘露",
  "恢复全部体力",
  "星落卷轴",
  "让出战精灵学会星落",
]);
register(
  db.species.map((s) => s.name),
  ["炭绒狐", "露鳍鱼", "芽团", "闪耳兔", "岩砾仔", "雾羽"],
);
register(
  db.species.map((s) => s.note),
  [
    "哪怕在寒冬，尾巴里也藏着一颗不灭的火种。",
    "河流最轻的吟唱，也逃不过它的双鳍。",
    "一旦放下戒心，头顶的小芽就会舒展开来。",
    "长耳之间常常跳动着细小的电花。",
    "背上驮着一块来自故乡的山岩。",
    "跟着它落下的银羽，就能找到山脊。",
  ],
);
register(
  db.species.slice(3).map((s) => s.home),
  ["微风小径 · 白天", "微风小径 · 全天", "微风小径 · 夜间或林间空地"],
);
for (const { name: n } of db.species) {
  const z = zh[n];
  Object.assign(zh, {
    ["Wild " + n + "!"]: "野生的" + z + "出现了！",
    ["Rowan sent out " + n + "!"]: "罗文派出了" + z + "！",
    [n + " joined you! Leave through the south door."]:
      z + "加入了队伍！从南门出去吧。",
    [n + " leads the party."]: z + "将率先出战。",
    ["Go, " + n + "!"]: "去吧，" + z + "！",
    [n + " missed a turn."]: z + "本回合无法行动。",
    ["Caught " + n + "! Sent to party."]: "收服了" + z + "！已加入队伍。",
    ["Caught " + n + "! Sent to storage."]: "收服了" + z + "！已送入精灵箱。",
  });
}
for (const [name] of db.moves)
  zh["Learned " + name + "!"] = "学会了" + zh[name] + "！";
export function t(s: string) {
  if (language === "en") return s;
  if (zh[s]) return zh[s];
  const level = s.match(/^(.+) reached level (\d+)!$/);
  if (level) return zh[level[1]] + "升到了 " + level[2] + " 级！";
  return s
    .replace(/^Slot (\d) saved$/, "已保存到存档位 $1")
    .replace("draws", "次绘制")
    .replace("textures", "张贴图");
}
export const palette = [
  "#ff7845",
  "#47cfff",
  "#95ed66",
  "#ffdc52",
  "#eab37e",
  "#8ef4de",
  "#a6dfff",
  "#ffcf95",
];
export function cast(cue: Strike, actor: number, enemy: boolean) {
  const name = t(db.species[actor].name),
    move = t(String(db.moves[cue.skill][0]));
  return language === "en"
    ? (enemy ? "Foe " : "") +
        name +
        " · " +
        (cue.boosted ? "Resonant " : "") +
        move
    : (enemy ? "对方的" : "") +
        name +
        "使出了" +
        (cue.boosted ? "共鸣·" : "") +
        move +
        "！";
}
export function result(cue: Strike, target: number) {
  const mult = db.chart[+db.moves[cue.skill][1]][db.species[target].kind],
    cn = language === "zh-CN";
  if (cue.missed) return cn ? "没有命中！" : "Missed!";
  if (!mult) return cn ? "对方免疫！" : "Immune!";
  return (
    (cue.critical ? (cn ? "暴击！" : "Critical! ") : "") +
    (mult > 1
      ? cn
        ? "效果拔群！"
        : "Super effective! "
      : mult < 1
        ? cn
          ? "效果不佳…"
          : "Resisted! "
        : "") +
    " −" +
    cue.damage +
    " HP"
  );
}
if (typeof document !== "undefined") setLocale(language);
