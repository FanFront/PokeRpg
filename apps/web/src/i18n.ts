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
  "Move with WASD, arrows or joystick. Space to dash. E/R for Resonance Burst. 1–6 or Q to switch spirits. Esc opens the menu.":
    "使用 WASD、方向键或虚拟摇杆移动，Space 闪避，E/R 释放共鸣爆发，1–6 或 Q 切换精灵，Esc 打开菜单。",
  Storage: "精灵箱",
  Lead: "出战中",
  Switch: "切换",
  "Visit Professor Aster in Ember Lab.": "去余烬研究所拜访星野博士吧。",
  XP: "经验",
  Lv: "等级",
  "Enter Wild": "进入野外",
  "Enter Wild Battle": "进入野外战斗",
  Resume: "继续游戏",
  Wave: "波次",
  Kills: "击败",
  Survived: "存活",
  "Best time": "最佳存活",
  Eggs: "精灵蛋",
  Shards: "微光晶尘",
  Cores: "灵核",
  "Active skills": "主动技能",
  "Passive skills": "被动技能",
  ACTIVE: "主动技能",
  PASSIVE: "被动技能",
  EVOLVE: "超武进化",
  BONUS: "恢复强化",
  NEW: "新技能",
  "Level Up! Choose a Skill": "升级！选择一项技能",
  "Restored health · +5% ATK": "恢复 40% 生命 · 永久 +5% 攻击",
  "Restore 40% team HP and gain +5% ATK permanently": "全队恢复 40% 生命并永久提升 5% 攻击力",
  Dash: "闪避",
  Boss: "首领",
  Enraged: "狂暴",
  Sanctuary: "微光工坊",
  Incubator: "孵育箱",
  "Squad & Evolution": "编队与进化",
  "Permanent Upgrades": "永久强化",
  Hatch: "孵化",
  "Hatch All": "全部孵化",
  "No eggs stored yet. Collect eggs dropped in Breeze Trail!":
    "暂无待孵化精灵蛋。前往微风小径击败野生精灵收集蛋吧！",
  "Eggs collected in wild battles hatch here to unlock new spirits, stars, and evolution cores.":
    "在野外收集的精灵蛋会保存在这里，孵化可解锁新精灵、提升星级并获得进化灵核。",
  Evolve: "进化",
  "Max Evo": "已究极",
  Deploy: "出战",
  Bench: "移出",
  "Set Lead": "设为首发",
  "Locked · Collect egg": "未解锁 · 收集蛋孵化",
  "Stage 0": "幼体",
  "Stage 1": "一阶",
  "Stage 2": "究极",
  Squad: "出战编队",
  Upgrade: "升级",
  Maxed: "已满级",
  "Refund All": "重置返还",
  Reroll: "重随",
  "Choices rerolled!": "已重新随机技能！",
  "Resonance Burst": "共鸣爆发",
  "Threat Tier": "荒野险度",
  "First Light complete! +60 Shards · Explore Twilight Rift!":
    "微光初遇完成！获得 60 微光晶尘，快去挑战暮光裂隙吧！",
  "Professor Aster · All spirits restored! Visit Sanctuary to hatch & evolve.":
    "星野博士：精灵们已全部恢复！去「微光工坊」孵蛋、进化与强化吧。",
  "Wind crest won! Return to the lab.": "获得风之徽章！回研究所找博士吧。",
  "Boss defeated!": "首领击败！",
  "Endless survival": "无尽生存已开启！",
  "Victory · Wind Crest Won!": "胜利 · 获得风之徽章！",
  "Defeated · All Spirits Fainted": "全员倒下",
  "Continue Endless": "继续无尽模式",
  "Retry Wild": "再次挑战野外",
  "Return to Village": "返回初光村",
  "Pair:": "配对被动：",
  Pause: "暂停",
  "Vaporize!": "蒸发！",
  "Overload!": "超载！",
  "Electro-Charge!": "感电！",
  "Bloom!": "蔓生！",
  "Shatter!": "碎冰！",
  "Graze!": "擦弹！",
  "Perfect Dash!": "极限闪避！",
  "Burst!": "共鸣爆发！",
  "Virtual Controls": "虚拟按键",
  Auto: "自动",
  "Always On": "始终开启",
  Off: "关闭",
  Haste: "疾速",
  Tag: "协战",
  "✓ Evo Ready": "✓ 可进化",
  "Next Evo": "下阶进化",
  "Active Spirit": "当前出战",
  "Best Wave": "最高波次",
  "Menu Overview": "冒险概览",
  "Switch Spirit": "切换精灵",
  "Ready!": "就绪！",
  "Begin Journey": "开始冒险",
  "Continue Journey": "继续旅程",
  "Load Save": "读取存档",
  "Press Enter or click to enter the vale": "点击或按 Enter 踏入微光谷",
  "Boss Approaching": "首领降临",
  "Resonance Ready": "共鸣就绪",
  Burst: "爆发",
  Swap: "切换",
  Actions: "功能菜单",
  "Active Squad": "当前编队",
  Unlocked: "已解锁",
  "Title Screen": "返回标题",
  "Level Up!": "等级提升！",
  "Tap to interact": "点击互动",
  [db.dialogue.M]:
    "米拉：在微风小径收集的精灵蛋，可以在「微光工坊」的孵育箱里孵化解锁新精灵与灵核。",
  [db.dialogue.N]:
    "皮普：试着用不同元素打出蒸发、超载、碎冰等元素反应！擦弹还能迅速充能共鸣爆发。",
  [db.dialogue.R]:
    "罗文：击败山脊守卫可解锁「暮光裂隙」和「星陨深渊」，晶尘与稀有星辉灵掉率大幅提升！",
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
  "前往微风小径收集精灵蛋与晶尘",
  "在「微光工坊」孵育箱孵化一枚蛋",
  "进化一只精灵或升级永久强化",
  "击败山脊守卫首领",
  "挑战更高荒野险度",
]);
register(
  db.species.slice(0, 8).map((s) => s.name),
  ["炭绒狐", "露鳍鱼", "芽团", "闪耳兔", "岩砾仔", "雾羽", "霜晶灵", "星辉灵"],
);
register(
  db.species.slice(0, 8).flatMap((s) => s.evolutions),
  [
    "炭绒狐", "炎尾狐", "日冕狐",
    "露鳍鱼", "沧澜鱼", "深渊蛟",
    "芽团", "绽叶兽", "森灵王",
    "闪耳兔", "雷弧兔", "雷神兔",
    "岩砾仔", "玄武岩灵", "泰坦石神",
    "雾羽", "乘风雀", "苍穹岚凰",
    "霜晶灵", "凛冰鹿", "极霜圣灵",
    "星辉灵", "曜光灵", "星穹圣辉",
  ],
);
register(
  db.species.slice(0, 8).map((s) => s.trait),
  ["余烬涌动", "潮汐涌流", "孢子吸取", "静电步", "岩石庇护", "疾风锐击", "永冻之霜", "光耀共鸣"],
);
register(
  db.species.slice(0, 8).map((s) => s.trait_desc),
  [
    "+10/15/20% 灼烧与元素反应伤害",
    "每秒回复 1/1.5/2 生命并扩大潮湿溅射",
    "击杀特殊敌人或每第 6 次击杀回复 1/1.5/2 生命，并延长中毒",
    "擦弹时自动向最近敌人释放感电闪电",
    "减伤 10/15/20% 并强化击退",
    "+10/15/20% 暴击率并提升移动速度",
    "冰冻叠层更快，+15/22/30% 碎冰伤害",
    "共鸣充能加快 25/38/50% 且经验 +10%",
  ],
);
register(
  db.species.slice(0, 8).map((s) => s.ult_name),
  ["日冕火雨", "海啸脉冲", "青藤盛放", "雷霆牢狱", "群山壁垒", "岚域风暴", "绝对零度", "星辉裁决"],
);
register(
  db.species.slice(0, 8).map((s) => s.ult_desc),
  [
    "向四周释放 12 枚爆裂火球并降下 5 颗流星",
    "释放清弹巨浪海啸并恢复 25% 当前生命",
    "生成 5 个巨型毒沼并恢复全队 15% 生命",
    "召唤 10 道分叉雷霆劈向全场敌人",
    "释放 16 道地震波并获得 25 点护盾",
    "释放 12 道高暴击穿透回旋风刃",
    "冰封大范围内所有敌人 3 秒并造成爆发霜伤",
    "降下 10 道圣光天柱并返还 20% 共鸣值",
  ],
);
register(
  db.species.slice(0, 8).map((s) => s.note),
  [
    "哪怕在寒冬，尾巴里也藏着一颗不灭的火种。",
    "河流最轻的吟唱，也逃不过它的双鳍。",
    "一旦放下戒心，头顶的小芽就会舒展开来。",
    "长耳之间常常跳动着细小的电花。",
    "背上驮着一块来自故乡的山岩。",
    "跟着它落下的银羽，就能找到山脊。",
    "晶莹的须角会在落雪将至时发出清脆鸣响。",
    "诞生于山脊晨光汇聚之处的稀有精灵。",
  ],
);
register(
  db.species.slice(3, 8).map((s) => s.home),
  [
    "微风小径 · 白天",
    "微风小径 · 全天",
    "微风小径 · 夜间或林间空地",
    "微风小径 · 冰霜波次",
    "微风小径 · 精英与首领",
  ],
);
Object.assign(zh, {
  "Cindhorn": "炭角犀",
  "Pyroplate": "焰甲犀",
  "Caldrake": "熔山犀王",
  "Scorch Run": "燃途",
  "Dash leaves a trail of fire. Evolution widens each blast.": "闪避沿途留下火径，进化扩大爆炸范围。",
  "Caldera Rush": "熔岩冲锋",
  "Charge forward and detonate a chain of fire.": "向前冲锋，沿途连续引爆。",
  "It strikes sparks by scraping its horn on stone.": "它用犀角擦亮岩石里的火星。",
  "Breeze Trail · Wave 1+": "微风小径 · 第 1 波起",
  "Pinclet": "泡钳蟹",
  "Tideclaw": "潮钳蟹",
  "Reefguard": "沧礁将军",
  "Riposte": "潮汐反击",
  "Guard part of each hit and store pressure for the next volley.": "双钳减伤蓄压，强化下一轮水弹。",
  "Breaker Shell": "怒潮铁壁",
  "Raise a shield and launch a fan of crushing waves.": "获得护盾并发射扇形巨浪。",
  "One claw measures the tide while the other keeps watch.": "一钳量潮，一钳守夜。",
  "Sporelet": "菇芽鹿",
  "Mycohart": "菌冠鹿",
  "Grovekeeper": "万蕈森王",
  "Fairy Ring": "菌丝共生",
  "Every third shot plants a mushroom familiar that attacks nearby foes.": "每三击种下一只菌兽，协同攻击附近敌人。",
  "Forest Court": "万菌庭院",
  "Summon a triangle of three mushroom familiars.": "在身边三角阵位召唤三只菌兽。",
  "A whole forest sleeps between its antlers.": "一座森林沉睡在它的鹿角之间。",
  "Breeze Trail · Wave 2+": "微风小径 · 第 2 波起",
  "Sparkid": "幼电螳",
  "Arcscythe": "闪刃螳",
  "Voltreaper": "雷霆刃皇",
  "Live Wire": "蓄电追猎",
  "Every third cut discharges. Stage two kills reset dash. Stage three adds a delayed strike.": "第三击放电，二阶击杀刷新闪避，三阶追加延迟斩。",
  "Storm Shears": "雷霆剪影",
  "Cut enemies in a wide arc and call down delayed lightning.": "大范围挥斩后降下延迟雷击。",
  "Static crackles along its folded blades.": "合拢的双刃间噼啪作响。",
  "Pebblin": "砾甲龟",
  "Prismback": "晶背龟",
  "Geotitan": "晶峰巨龟",
  "Shard Mail": "晶棘护甲",
  "Finishers grow a shield. A broken shield sprays crystal spikes.": "第三击生盾，碎盾时向四周射出晶刺。",
  "Citadel": "晶山堡垒",
  "Build a thick shield and fire a ring of piercing gems.": "获得厚盾并射出环形穿透晶刺。",
  "Each year adds another facet to its shell.": "每过一年，龟甲便多出一道晶面。",
  "Breeze Trail · Wave 3+": "微风小径 · 第 3 波起",
  "Wispelt": "绒尾鼬",
  "Galeweft": "回旋鼬",
  "Skyribbon": "风环灵鼬",
  "Tailwind": "回风",
  "Returning blades hit again for bonus damage. Move to steer them.": "回旋刃折返时可再次命中并增伤，走位能改变归途。",
  "Crosswinds": "千回风阵",
  "Cast eight returning blades in a circle.": "向八个方向掷出折返风刃。",
  "It chases its own tail through pockets of wind.": "它借风追逐自己的尾巴。",
  "Floeling": "雪泡鲸",
  "Rimehorn": "霜角鲸",
  "Glaciera": "极洋鲸皇",
  "Floe": "冰垒",
  "Every third shot creates a wall that stops bullets then bursts.": "第三击竖起冰墙，拦截敌弹后炸裂。",
  "Ice Shelf": "极地冰架",
  "Surround yourself with four exploding ice walls.": "四面冰墙环绕自身，碎裂时冰封敌人。",
  "Its song turns mist into tiny floating icebergs.": "歌声把水雾凝成漂浮的小冰山。",
  "Breeze Trail · Wave 4+": "微风小径 · 第 4 波起",
  "Chimlet": "铃光兔",
  "Bellune": "星铃兔",
  "Astrabell": "星轨月兔",
  "Relay": "铃音接力",
  "Light shots mark enemies. Switch spirits to trigger a follow-up.": "光弹命中留下星标，换人触发追击。",
  "Constellation": "群星共鸣",
  "Mark nearby enemies and immediately ready a switch.": "标记附近敌人并立即刷新换人冷却。",
  "Each hop rings a different note of the night sky.": "每次跳跃都会摇响一颗星星。",
  "Burrowmole": "钻地鼹",
  "Leave the circle before it surfaces.": "潜地后扑向预警圈，及时离开。",
  "Mirrorbug": "镜甲虫",
  "Flank the reflective shell during its guard.": "举盾时正面反弹飞弹，绕到背后攻击。",
  "Drumfrog": "鼓鸣蛙",
  "Its drum speeds up nearby foes. Target it first.": "鼓声加速附近敌人，优先击败它。",
  "Splitdrop": "分裂泥团",
  "Breaks into two smaller blobs. Save an area attack.": "分裂成两个小泥团，留好范围攻击。",
  "Veilbat": "虚影蝠",
  "The real bat has a health bar. Dodge its dive.": "带血条的是真身，避开俯冲。",
  "Gridjelly": "磁暴水母",
  "Step between the crossing warning lines.": "电网交叉放电，躲开预警线。"
});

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
    "烈阳射线",
    "新月岚斩",
    "追魂灵火",
    "雷光炮台",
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
    "向敌人最密集方向射出穿透烈阳激光束",
    "挥出宽幅新月风斩，撕裂敌群并斩碎敌方弹幕",
    "释放自动追踪敌人的灵火弹，命中后发生爆裂",
    "部署雷光图腾，持续向周围敌人发射连锁闪电",
  ],
);
register(
  db.active_skills.map((s) => s.evolved_name),
  [
    "日冕火环",
    "沧澜净潮",
    "蚀灵花海",
    "天罚雷暴",
    "泰坦崩裂",
    "苍穹风暴刃",
    "极霜冰暴",
    "穹顶星陨",
    "超棱光束",
    "幻影岚舞",
    "凤羽灵群",
    "特斯拉尖塔",
  ],
);
register(
  db.active_skills.map((s) => s.evolved_desc),
  [
    "8 枚烈日火球高速环绕并周期喷射爆裂火弹",
    "大范围清弹海啸脉冲，每次释放恢复生命",
    "巨型漩涡毒沼强力聚怪并触发元素爆发",
    "高频率连锁天雷风暴轰击全场目标",
    "12 道 360° 穿透地震波并持续补充护盾",
    "5 道巨型穿透飓风回旋刃横扫敌阵",
    "密集极霜冰刃风暴大幅叠层冻结敌人",
    "8 颗高爆星陨倾泻轰击形成金色冲击波",
    "四向交叉超棱激光灼烧全场敌人",
    "双重 360° 金色新月斩横扫敌群并清空弹幕",
    "8 枚穿透凤羽灵火齐发并引发连续爆燃",
    "双座过载尖塔高速释放连锁雷弧与震荡环",
  ],
);
register(
  db.passive_skills.map((s) => s.name),
  ["余烬之心", "疾风脚步", "雷光脉动", "露水生机", "星辰磁铁", "棱彩分裂", "锐利之眼", "孵化祝福"],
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
    "每级相对提升 5% 掉蛋率、7% 减伤与后排回复速度",
  ],
);
register(
  db.meta_upgrades.map((u) => u.name),
  ["微光生机", "余烬精通", "疾风步法", "聚星磁核", "寻宝罗盘", "编队战旗", "命运之骰", "圣盾复生"],
);
register(
  db.meta_upgrades.map((u) => u.desc),
  [
    "每级永久提升 12% 生命上限",
    "每级永久提升 12% 攻击与技能伤害",
    "每级永久提升 6% 移速并缩短 6% 闪避冷却",
    "每级永久扩大 18% 拾取范围并 +10% 经验",
    "每级永久提升 18% 微光晶尘获取，掉蛋率相对提高 4%",
    "每级解锁 +1 野外编队出战位（最多 5 只）",
    "每级每局增加 +1 次升级技能重随次数",
    "每局可满爆清弹复生 1 次，且每级 +8% 减伤",
  ],
);
register(
  db.threat_tiers.map((x) => x.name),
  ["微风草甸", "暮光裂隙", "星陨深渊"],
);
register(
  db.threat_tiers.map((x) => x.desc),
  [
    "标准险度 · 熟悉弹幕节奏并收集初始精灵蛋",
    "更快敌人与更密弹幕 · 晶尘 +55%，掉蛋 +40%",
    "强力精英与冰光集群 · 晶尘 +120%，掉蛋 +80%",
  ],
);
register(
  db.relics.map((r) => r.name),
  [
    "晨曦棱镜",
    "雷鸣怀表",
    "连携徽章",
    "破盾重锤",
    "鎏金圣杯",
    "星光沙漏",
    "野火之种",
    "永冻核心",
    "荆棘王冠",
    "疾风羽翎",
    "丰饶号角",
    "双子之戒",
    "玄武壁垒",
    "猎手契约",
  ],
);
register(
  db.relics.map((r) => r.desc),
  [
    "元素反应范围 +40%，触发反应额外削减 1 层破防盾",
    "极限闪避时，所有主动技能剩余冷却缩短 30%",
    "连携充能速度 +50%；切换精灵获得 +15 护盾",
    "对已破防敌人暴击率 +40%，暴击伤害 +45%",
    "微光晶尘与掉蛋 +35%；拾取掉落物恢复 1 点生命",
    "共鸣充能 +35%；释放爆发技后 4 秒内技能冷却减半",
    "命中灼烧敌人时蔓延灼烧，灼烧伤害 +35%",
    "触发碎冰反应时，发射 6 枚追踪冰晶",
    "受伤时清除周围弹幕并获得 +25% 共鸣充能",
    "持续移动最多叠加 +30% 移动速度与攻击速度",
    "每个新波次恢复全队 15% 生命并磁吸全场经验晶",
    "每第 4 次主动技能施放自动触发双重施法",
    "每 12 秒获得 20 点护盾；持有护盾时攻击力 +25%",
    "对精英、小首领与首领伤害 +35%",
  ],
);
register(
  db.synergies.map((s) => s.name),
  ["元素流转", "烈焰疾风", "雷暴涌动", "苍翠壁垒", "极光圣域", "棱彩谐律"],
);
register(
  db.synergies.map((s) => s.req),
  [
    "3 种及以上不同属性",
    "火 + 风或草",
    "雷 + 水或冰",
    "草 + 水或岩",
    "光 + 冰或火",
    "5 种不同属性",
  ],
);
register(
  db.synergies.map((s) => s.desc),
  [
    "元素反应伤害 +30%，连携充能速度 +25%",
    "暴击率 +25%，灼烧伤害 +25%",
    "普攻与技能冷却 -12%，反应范围 +35%",
    "生命上限 +20%，后排回复速度翻倍",
    "共鸣充能 +30%，开局获得 +20 护盾",
    "全属性 +15%，开局随机获赠 1 件遗物",
  ],
);

Object.assign(zh, {
  "BREAK!": "破防！",
  "Assist Burst!": "连携爆发！",
  "Relic Blessing": "遗物赐福",
  "Relic Blessing!": "获得遗物赐福！",
  "Choose 1 Relic Blessing": "选择 1 件遗物祝福",
  "Elemental Shrine": "元素祭坛",
  "Elemental Shrine!": "元素祭坛降临！",
  "Treasure Wisp": "宝藏妖精",
  "Treasure Wisp!": "宝藏妖精现身！",
  "Starfall Storm": "星陨风暴",
  "Starfall Storm!": "星陨风暴降临！",
  "Blood Moon": "血月狂潮",
  "Blood Moon!": "血月狂潮降临！",
  "Tailwind Surge": "疾风赐福",
  "Tailwind Surge!": "疾风赐福降临！",
  Synergies: "羁绊",
  Relics: "遗物",
  Shrine: "祭坛",
  Treasure: "宝藏",
  "Broken!": "已破防！",
  "BROKEN +75% DMG": "已破防 · 伤害 +75%",
  "Assist Ready": "连携就绪",
  "MINI-BOSS": "小首领",
});

for (const s of db.species) {
  const z = zh[s.name];
  Object.assign(zh, {
    [s.name + " joined you! Head east into Breeze Trail."]:
      z + "加入了队伍！向东进入微风小径吧。",
    ["Boss " + s.name + " appeared!"]: "首领" + z + "出现了！",
    ["Collected " + s.name + " Egg! Stored in Incubator"]:
      "拾取了" + z + "的蛋！已存入孵育箱",
    ["Hatched " + s.name + "! New spirit unlocked!"]:
      "孵化成功！解锁新精灵「" + z + "」！",
    [s.name + " egg hatched! +1 Core · +5 Shards"]:
      z + "孵化完成！+1 灵核 · +5 晶尘",
    [s.ult_name + "!"]: zh[s.ult_name] + "！",
  });
}

export function t(s: string) {
  if (language === "en") return s;
  if (zh[s]) return zh[s];
  const assist = s.match(/^Assist Burst · (.+)!$/);
  if (assist) return `连携爆发 · ${zh[assist[1]] || assist[1]}！`;
  const relic = s.match(/^✦ (.+)$/);
  if (relic) return `✦ 获得遗物：${zh[relic[1]] || relic[1]}`;
  const evolved = s.match(/^(.+) evolved into (.+)!$/);
  if (evolved) return `${zh[evolved[1]] || evolved[1]}进化成了${zh[evolved[2]] || evolved[2]}！`;
  const go = s.match(/^Go, (.+)!$/);
  if (go) return `去吧，${zh[go[1]] || go[1]}！`;
  const lv = s.match(/^(.+) Lv\.(\d+)$/);
  if (lv) return `${zh[lv[1]] || lv[1]} Lv.${lv[2]}`;
  const star = s.match(/^★ (.+)!$/);
  if (star) return `★ 超武进化：${zh[star[1]] || star[1]}！`;
  const batch = s.match(/^Hatched (\d+) new · (\d+) bonus \(\+(\d+) Shards\)$/);
  if (batch) return `全部孵化完成：新解锁 ${batch[1]} 只，重复转化 ${batch[2]} 枚（+${batch[3]} 晶尘）`;
  const refund = s.match(/^Refunded (\d+) Shards$/);
  if (refund) return `已重置强化，返还 ${refund[1]} 微光晶尘`;
  const boss = s.match(/^Boss (.+) appeared!$/);
  if (boss) return `首领${zh[boss[1]] || boss[1]}出现了！`;
  const egg = s.match(/^Collected (.+) Egg! Stored in Incubator$/);
  if (egg) return `拾取了${zh[egg[1]] || egg[1]}的蛋！已存入孵育箱`;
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
