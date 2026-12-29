import db from "../../../content/data/vale.json";

export type Locale = "zh-CN" | "en";
const key = "vale.locale";
export let language: Locale = "zh-CN";
try {
  if (localStorage.getItem(key) === "en") language = "en";
} catch {}

export function setLocale(next: Locale) {
  language = next;
  if (typeof document !== "undefined") {
    document.documentElement.lang = language;
    document.title = t("Lumen Vale • First Light");
  }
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
  "Move with WASD, arrows or joystick. Space to dash. 1–6 or Q to switch spirits. Esc opens the menu.":
    "使用 WASD、方向键或虚拟摇杆移动，Space 闪避，1–6 或 Q 切换精灵，Esc 打开菜单。",
  Storage: "精灵箱",
  Lead: "出战中",
  Switch: "切换",
  "Visit Professor Aster in Ember Lab.": "去余烬研究所拜访星野博士吧。",
  XP: "经验",
  Lv: "等级",
  "Lv.": "Lv.",
  "Enter Wild": "进入野外",
  "Enter Wild Battle": "进入野外战斗",
  "Resume": "继续游戏",
  Wave: "波次",
  Kills: "击败",
  Survived: "存活",
  "Best time": "最佳存活",
  Eggs: "孵化蛋",
  "Active skills": "主动技能",
  "Passive skills": "被动技能",
  "ACTIVE": "主动技能",
  "PASSIVE": "被动技能",
  "BONUS": "恢复强化",
  "NEW": "新技能",
  "Level Up! Choose a Skill": "升级！选择一项技能",
  "Restored health · +5% ATK": "恢复 40% 生命 · 永久 +5% 攻击",
  "Restore 40% team HP and gain +5% ATK permanently": "全队恢复 40% 生命并永久提升 5% 攻击力",
  Dash: "闪避",
  Boss: "首领",
  "First Light complete! The valley is yours for endless survival.":
    "微光初遇完成！现在可以在微光谷自由挑战无尽生存。",
  "Professor Aster · All spirits restored! Head east whenever you are ready.":
    "星野博士：精灵们已全部恢复！准备好就向东出发吧。",
  "Wind crest won! Return to the lab.": "获得风之徽章！回研究所找博士吧。",
  "Boss defeated!": "首领击败！",
  "Endless survival": "无尽生存已开启！",
  "Victory · Wind Crest Won!": "胜利 · 获得风之徽章！",
  "Defeated · All Spirits Fainted": "全员倒下",
  "Continue Endless": "继续无尽模式",
  "Retry Wild": "再次挑战野外",
  "Return to Village": "返回初光村",
  "Back to Village": "返回村子",
  "Auto-attack active · Eggs hatch allies · Q/1–6 switch":
    "自动攻击 · 拾取蛋孵化切换精灵 · Q/1–6 切换",
  "Press Space to dash": "按 Space 闪避",
  "Pause": "暂停",
  [db.dialogue.M]:
    "米拉：拿到伙伴后就向东去微风小径吧。看到红色预警圈记得用空格闪避！",
  [db.dialogue.N]:
    "皮普：击败野生精灵会概率掉落蛋，拾取后就能孵化新伙伴，按 1–6 或 Q 随时切换！",
  [db.dialogue.R]:
    "罗文：河流上有两座宽木桥，面对山脊守卫的螺旋弹幕时多绕大圈游走！",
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
  "击败野生精灵并拾取孵化蛋",
  "击败山脊守卫首领",
  "回去找星野博士",
  "微光初遇完成 · 无尽生存",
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
register(
  db.active_skills.map((s) => s.name),
  [
    "环绕火球",
    "潮汐新星",
    "毒孢子囊",
    "雷霆召唤",
    "震荡地裂",
    "疾风回旋刃",
    "寒冰裂片",
    "星落流星",
  ],
);
register(
  db.active_skills.map((s) => s.desc),
  [
    "火球围绕自身旋转，灼烧并击退靠近的敌人",
    "扩散水环击退敌人，2 级起可清除敌方弹幕",
    "向敌人投掷孢子，生成持续毒伤与减速沼泽",
    "召唤分叉闪电劈向附近敌人并附带麻痹减速",
    "向四周释放穿透地裂冲击波并强力击退",
    "投出穿透风刃，飞出后自动弧线返回身边",
    "向环形方向发射多枚减速寒冰裂片",
    "召唤星落流星轰击敌群造成大范围爆发",
  ],
);
register(
  db.passive_skills.map((s) => s.name),
  [
    "余烬之心",
    "疾风脚步",
    "雷光脉动",
    "露水生机",
    "星辰磁铁",
    "棱彩分裂",
    "锐利之眼",
    "孵化祝福",
  ],
);
register(
  db.passive_skills.map((s) => s.desc),
  [
    "每级提升 16% 所有普攻与技能伤害",
    "每级提升 10% 移动速度并缩短闪避冷却",
    "每级缩短 9% 自动攻击与主动技能冷却",
    "每级提升 20% 生命上限并每秒恢复 1.5 生命",
    "每级扩大 38% 拾取范围并提升 12% 经验获取",
    "每级扩大 12% 技能范围，1/3/5 级额外+1投射物",
    "每级提升 9% 暴击率与 15% 暴击伤害",
    "每级提升 5% 掉蛋率、7% 减伤与后排回复速度",
  ],
);

for (const { name: n } of db.species) {
  const z = zh[n];
  Object.assign(zh, {
    [n + " joined you! Head east into Breeze Trail."]:
      z + "加入了队伍！向东进入微风小径吧。",
    ["Go, " + n + "!"]: "去吧，" + z + "！",
    ["Egg hatched! " + n + " joined!"]: "孵化成功！" + z + "加入了队伍！",
    ["Boss " + n + " appeared!"]: "首领" + z + "出现了！",
  });
}

export function t(s: string) {
  if (language === "en") return s;
  if (zh[s]) return zh[s];
  const resonated = s.match(/^(.+) egg resonated! ★(\d+)$/);
  if (resonated) {
    const z = zh[resonated[1]] || resonated[1];
    return `${z}的蛋共鸣了！★${resonated[2]}`;
  }
  const wave = s.match(/^Wave (\d+)$/);
  if (wave) return `波次 ${wave[1]}`;
  const hatched = s.match(/^Egg hatched! (.+) joined!$/);
  if (hatched) return `孵化成功！${zh[hatched[1]] || hatched[1]}加入了队伍！`;
  const boss = s.match(/^Boss (.+) appeared!$/);
  if (boss) return `首领${zh[boss[1]] || boss[1]}出现了！`;
  const go = s.match(/^Go, (.+)!$/);
  if (go) return `去吧，${zh[go[1]] || go[1]}！`;
  const lv = s.match(/^(.+) Lv\.(\d+)$/);
  if (lv) return `${zh[lv[1]] || lv[1]} Lv.${lv[2]}`;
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

if (typeof document !== "undefined") setLocale(language);
