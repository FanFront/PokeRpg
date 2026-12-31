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
  "Move guide": "招式图鉴",
  "Combat effects": "战斗特效",
  "Simple": "简洁",
  "Balanced": "均衡",
  "Vivid": "华丽",
  "Custom": "自定义",
  "Ally opacity": "我方技能不透明度",
  "Enemy opacity": "敌方技能不透明度",
  "Particle density": "粒子密度",
  "Bloom intensity": "泛光强度",
  "Trail intensity": "拖尾强度",
  "Screen shake": "屏幕震动",
  "Ultimate cinematics": "大招演出",
  "Damage numbers": "伤害数字",
  "Adaptive performance": "动态性能调节",
  "Adaptive performance reduces only particles and trails. Danger outlines remain visible.": "动态调节只减少装饰粒子和拖尾。危险轮廓始终可见。",
  "Restore defaults": "恢复默认",
  "Spirits": "精灵",
  "Enemies": "普通敌人",
  "Elites": "精英",
  "Triggers": "触发效果",
  "Basic attack": "普攻",
  "Third strike": "第三击终结技",
  "Contact": "接触伤害",
  "Flame charge": "烈焰冲锋",
  "Ember trail": "尾焰弹",
  "Fire mortar": "火焰迫击",
  "Tide ring": "水环弹",
  "Vine slam": "藤蔓重击",
  "Spore fan": "孢子扇射",
  "Lightning laser": "雷电光束",
  "Lightning fan": "雷光扇射",
  "Rock slam": "碎岩重击",
  "Gale fan": "疾风扇射",
  "Frost mine": "寒霜地雷",
  "Frost ring": "冰环弹",
  "Star cross": "星光十字射线",
  "Starburst": "星芒弹",
  "Burrow slam": "破土重击",
  "Reflected shot": "镜面反弹",
  "Rally": "鼓舞",
  "Slime pounce": "跳扑",
  "Bat dive": "俯冲",
  "Laser grid": "交叉激光",
  "Mortar fragments": "迫击碎片弹",
  "IV · Spiral": "第四阶段 · 螺旋弹幕",
  "I · Charge": "第一阶段 · 冲锋",
  "I · Charge volley": "第一阶段 · 冲锋弹",
  "II · Twin rings": "第二阶段 · 双环弹",
  "III · Cross laser": "第三阶段 · 交叉激光",
  "III · Mortar": "第三阶段 · 迫击",
  "III · Shrapnel": "第三阶段 · 碎片弹",
  "Elemental reaction": "元素反应",
  "Relic counter": "遗物反击",
  "Move preview": "招式预览",
  "Playback position": "播放进度",
  "Play": "播放",
  "Replay": "重播",
  "Loop": "循环",
  "Impact": "命中",
  "Category": "分类",
  "Attack": "招式",
  "Enemy": "敌方",
  "Ally": "我方",
  "Layer move": "叠加招式",
  "Clear layers": "清空叠加",
  "Same-element duel": "同属性对射",
  "6 skills + Boss": "六技与首领预警",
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
  ["初光村", "余烬研究所", "微风小径", "炽岩熔谷", "霜晶冻原", "雷鸣星墟"],
);
register(db.quests, [
  "前往北边的余烬研究所",
  "选择初始伙伴",
  "前往微风小径收集精灵蛋与晶尘",
  "在「微光工坊」孵育箱孵化一枚蛋",
  "进化一只精灵或升级永久强化",
  "击败山脊守卫首领",
  "回研究所找博士领取 60 晶尘",
  "挑战暮光裂隙",
  "挑战星陨深渊或继续无尽",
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
  "Bagon": "宝贝龙",
  "Shelgon": "甲壳龙",
  "Salamence": "暴飞龙",
  "It dreams of flying as it tests its hard head against the cliffs.": "它一心想飞，常在峭壁边用坚硬的脑袋撞击岩石。",
  "Fault Lance": "裂岩枪",
  "Piercing shards hit more foes after evolution. Every third volley strips an extra shield point per hit.": "进化可增加岩枪穿透数。每第三轮射出重枪，每次命中额外削减一点破盾槽。",
  "Caldera Crown": "环山冠冕",
  "Fire twelve piercing shards in a ring and gain 14 shield.": "向四周发射十二枚穿透岩锥，获得 14 点护盾。",
  "Goomy": "黏黏宝",
  "Sliggoo": "黏美儿",
  "Goodra": "黏美龙",
  "After rain, its tiny tracks glisten among the reeds.": "雨后，芦苇丛里能看到它留下的闪亮黏液。",
  "Resin Bloom": "凝露弹",
  "Homing drops slow foes in a splash for 1.2s. Every third volley adds two drops.": "追踪黏液弹溅射并减速范围内敌人 1.2 秒。每第三轮额外发射两枚。",
  "Lagoon Burst": "碧潭潮涌",
  "Launch eight large slowing splashes in a ring.": "向八方发射大范围减速黏液弹。",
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
  db.active_skills.slice(0, 12).map((s) => s.name),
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
  db.active_skills.slice(0, 12).map((s) => s.desc),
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
  db.active_skills.slice(0, 12).map((s) => s.evolved_name),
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
  db.active_skills.slice(0, 12).map((s) => s.evolved_desc),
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
  db.passive_skills.slice(0, 8).map((s) => s.name),
  ["余烬之心", "疾风脚步", "雷光脉动", "露水生机", "星辰磁铁", "棱彩分裂", "锐利之眼", "孵化祝福"],
);
register(
  db.passive_skills.slice(0, 8).map((s) => s.desc),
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
  db.meta_upgrades.slice(0, 8).map((u) => u.name),
  ["微光生机", "余烬精通", "疾风步法", "聚星磁核", "寻宝罗盘", "编队战旗", "命运之骰", "圣盾复生"],
);
register(
  db.meta_upgrades.slice(0, 8).map((u) => u.desc),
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
  db.relics.slice(0, 14).map((r) => r.name),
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
  db.relics.slice(0, 14).map((r) => r.desc),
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
  // New active skills (12..17)
  "Tidal Geyser": "潮汐喷泉",
  "Delayed water geysers erupt beneath foes, applying Wet and knockup": "在敌足下延迟喷涌水柱，击飞并施加潮湿",
  "Abyssal Deluge": "沧海怒涛",
  "Chained triple geysers erupt with crushing tidal waves": "三连喷涌巨浪水柱，席卷并击退敌群",
  "Bramble Bloom": "棘灵花苞",
  "Summons thorny flower familiars that lash nearby foes with poison vines": "召唤藤蔓花灵，发射剧毒鞭刺攻击近敌",
  "Worldtree Canopy": "世界树冠",
  "Twin guardians fire piercing razor vines and restore 1 HP on cast": "双生守卫发射穿透刃藤，施放时回复1生命",
  "Crystal Aegis": "晶岩护盾",
  "Grants shield and orbits 2 stone prisms that block bullets and counterattack": "获得护盾并环绕2枚岩晶挡弹并反击",
  "Bastion Monolith": "永固磐石",
  "4 fortified prisms smash bullets and burst into piercing crystal shards": "4枚晶棱碎弹并迸射穿透晶刺",
  "Glacial Prism": "冰棱折射",
  "Plants a frost crystal that refracts chilling ice beams between nearby foes": "布置霜晶在近敌间折射寒冰射线",
  "Absolute Domain": "绝对零域",
  "Twin prisms freeze clusters solid and shred Break shields": "双生冰棱冻结敌群并削减破防盾层",
  "Magma Mines": "熔岩地雷",
  "Drops volcanic mines that arm and detonate in burning blasts": "布设熔岩雷，触碰或定时引燃爆破",
  "Caldera Core": "火山熔核",
  "Volatile mine clusters trigger Overload shockwaves and scorch rings": "连环熔雷引发过载冲击波与灼烧火环",
  "Astral Ward": "星辉圣域",
  "Consecrates a rune circle that damages, shreds Break shields, and clears bullets": "展开圣辉符阵，伤敌、破盾并周期净弹",
  "Sanctum Nova": "圣辉天穹",
  "Rapid radiant domain firing sky beams and charging Resonance": "高频光辉圣域，加速破盾并充能共鸣",
  // New passive skills (8..11)
  "Reaction Catalyst": "反应触媒",
  "+18% elemental reaction damage and +12% reaction radius per level": "每级元素反应伤害 +18%、范围 +12%",
  "Breaker's Edge": "破韧锋芒",
  "+16% damage vs Broken & Boss foes and faster Break shred per level": "每级破防与首领伤害 +16%，加速削韧",
  "Aegis Weave": "灵盾编织",
  "Gain +8 shield every 14s and +10% ATK while shielded per level": "每14秒获得8×等级护盾，持盾攻击每级+10%",
  "Zephyr Impulse": "疾风残影",
  "-10% dash cooldown, +18% graze Resonance, and dash wind pulse per level": "每级闪避冷却-10%、擦弹共鸣+18%并释放风环",
  // New meta upgrades (8..9)
  "Treasure Compass": "秘宝罗盘",
  "+15% Rare and Legendary relic odds per rank": "每级稀有与传说遗物出现权重 +15%",
  "Astral Reforge": "星辉重铸",
  "+1 reroll per run and +10% starting Resonance per rank": "每级每局重随 +1、开局共鸣 +10%",
  // Relic sets (0..5)
  "Flux Covenant": "反应协约",
  "+25% elemental reaction damage and +20% reaction radius": "元素反应伤害 +25%、范围 +20%",
  "Elemental reactions trigger a secondary blast and restore 8% Resonance": "元素反应触发二次爆破并恢复 8% 共鸣",
  "Shatter Oath": "破防誓言",
  "+30% damage to Broken foes and crits strip +1 Break shield (1.5s ICD)": "破防伤害 +30%，暴击额外削 1 盾（1.5秒冷却）",
  "Breaking a foe cuts active skill cooldowns by 35% and heals 10% team HP": "击破时主动冷却缩减 35% 并恢复全队 10% 生命",
  "Iron Bastion": "铁壁圣盾",
  "+25 max shield capacity and -12% damage taken while shielded": "护盾上限 +25，持盾减伤 12%",
  "Losing shield unleashes a bullet-clearing stone shockwave": "护盾破裂时释放清弹岩波",
  "Zephyr Tempo": "疾风律动",
  "+12% move speed and Perfect Dash grants +25% crit rate for 3s": "移速 +12%，完美闪避获 +25% 暴击 3 秒",
  "Every 3rd Graze or Dash fires 3 piercing wind blades at nearby foes": "每第 3 次擦弹/闪避发射 3 道穿透风刃",
  "Starlight Relay": "星辉接力",
  "+30% Assist and Resonance charge speed": "连携与共鸣充能速度 +30%",
  "Assist Burst grants +20% ATK for 4s and fires a mini elemental nova": "连携爆发获 +20% 攻击 4 秒并触发元素新星",
  "Arcane Domain": "奥术领域",
  "+22% skill area and +25% hazard/summon duration": "技能范围 +22%，领域与召唤持续 +25%",
  "Hazards and summons tick 25% faster and boost skill damage +15%": "领域与召唤频率 +25%，全技能伤害 +15%",
  // New relics (14..33) & curses
  "Tideglass Vial": "潮璃瓶",
  "+22% elemental reaction damage and wider wet splash": "元素反应伤害 +22%，潮湿溅射更广",
  "Chisel Spike": "凿岩尖锥",
  "+25% damage to Broken foes and +15% knockback": "破防敌人伤害 +25%，击退力度 +15%",
  "Moss Buckler": "苔纹圆盾",
  "Start runs and each wave with +16 shield": "开局与每波开始获得 16 点护盾",
  "Feather Anklet": "羽翼脚环",
  "+10% move speed and +25% graze radius": "移速 +10%，擦弹判定范围 +25%",
  "Echo Bell": "回响星铃",
  "Switching spirits restores 12% Resonance and grants +15% speed": "切换精灵恢复 12% 共鸣并提升 15% 移速",
  "Voltaic Coil": "伏特线圈",
  "Reactions zap nearby foes with shock lightning (+30% reaction DMG)": "元素反应额外连锁雷击近敌（反应伤害 +30%）",
  "Executioner's Crest": "处决之纹",
  "+40% damage vs foes below 35% HP and +15% crit damage": "对低血量（<35%）敌人增伤 40%，暴伤 +15%",
  "Mirror Carapace": "镜霜甲壳",
  "Taking damage while shielded fires 6 piercing ice counter-shards": "持盾受击时迸射 6 枚穿透冰晶反击",
  "Phantom Boots": "幻影疾靴",
  "-20% dash cooldown; dashing releases a damaging wind ring": "闪避冷却 -20%，闪避时释放风环伤敌",
  "Twin Lantern": "双生提灯",
  "Bench spirits recover 60% faster and gain +35% Assist charge": "后排精灵回复加速 60%，连携充能 +35%",
  "Totem Heart": "图腾之心",
  "+28% hazard and summon duration and +18% skill area": "领域/召唤持续 +28%，技能范围 +18%",
  "Prism Singularity": "棱镜奇点",
  "+55% reaction damage and reactions strip +1 Break shield in AoE": "反应伤害 +55%，范围额外削减 1 点护盾",
  "Titan's Gavel": "泰坦巨锤",
  "Weakness hits shred +1 extra Break shield; +50% DMG vs Broken foes": "弱点命中额外削 1 盾，破防伤害 +50%",
  "Aegis Sovereign": "苍穹圣盾",
  "+35 shield every 10s; -22% damage taken while shielded": "每10秒获 35 护盾，持盾减伤 22%",
  "Chrono Astrolabe": "时计星盘",
  "-18% all skill cooldowns and +30% hazard/summon tick speed": "全技能冷却 -18%，领域/召唤频率 +30%",
  "Bloodfire Pact": "血焰契约",
  "+50% ATK and elemental reaction damage": "攻击与元素反应伤害 +50%",
  "-20% max HP": "最大生命 -20%",
  "Obsidian Shackles": "黑曜镣铐",
  "+65% damage against Elites, Bosses, and Broken foes": "对精英、首领与破防敌人伤害 +65%",
  "-12% move speed": "移速 -12%",
  "Hollow Carapace": "空壳圣骸",
  "Gain 35 shield every 10s and +30% ATK": "每10秒获 35 护盾并提升 30% 攻击",
  "Healing and HP regen halved": "所有治疗与回血效果减半",
  "Gale Reckoning": "狂风裁决",
  "+35% crit rate, +25% move speed, and -25% dash CD": "暴击率 +35%，移速 +25%，闪避冷却 -25%",
  "Take +20% damage when hit": "受到伤害增加 20%",
  "Frenzy Grimoire": "狂乱魔导书",
  "-28% skill cooldowns and +40% Resonance gain": "技能冷却 -28%，共鸣获取 +40%",
  "Enemy projectile speed +15%": "敌方弹幕速度 +15%",
  // Rarities & UI labels
  common: "普通",
  rare: "稀有",
  legendary: "传说",
  cursed: "诅咒",
  "Current Build": "当前构筑",
  Pause: "暂停",
  Skip: "跳过",
  "Skipped Relic · +15% HP · +10 Shards": "跳过遗物 · 恢复15%生命 +10晶尘",
  "Set Bonus": "套装加成",
  Curse: "诅咒代价",
  "2-Piece": "2件套",
  "4-Piece": "4件套",
  "Tap relic to inspect": "点击遗物查看词条",
  "No relics yet": "暂未获得遗物",
  "Skip (+15% HP · +10 Shards)": "跳过（+15%血 · +10尘）",
  "Tap to inspect": "点击查看详情",
  Victory: "胜利",
  Endless: "无尽",
  "Unlocked Threat Tier": "解锁新险度",
  On: "开启",
  AutoCast: "自动",
  "Auto Burst & Assist": "自动爆发与连携",
  "Auto Burst & Assist ON": "已开启自动爆发与连携",
  "Auto Burst & Assist OFF": "已关闭自动爆发与连携",
  // Terrain synergies & POIs
  "Shore Mist": "水岸潮湿",
  "Grass Ambush": "草丛伏击",
  "Lantern Ward": "路灯庇护",
  "Shard Cluster": "晶矿簇",
  "Shard Cluster!": "晶矿簇出现！",
  "Cursed Obelisk": "诅咒祭碑",
  "Cursed Obelisk!": "诅咒祭碑降临！",
  "Cursed Obelisk awakened!": "诅咒祭碑已唤醒！狂潮来袭！",
  "Bounty": "悬赏",
  "Bounty Target": "悬赏精英",
  "Bounty Target escaped!": "悬赏目标已逃脱",
  // Build guidance & Banish
  "Banish": "排除",
  "Banishes left": "剩余排除",
  "Evolves →": "可进化 →",
  "Paired · Max →": "已配对 · 满级进化",
  "Pair Passive:": "配对被动：",
  "Activates 2pc Set:": "拿取即激活 2件套：",
  "Activates 4pc Set:": "拿取即激活 4件套：",
  // Damage Recap
  "Damage Breakdown": "伤害构成",
  "Breaks": "破盾",
  "Reactions": "元素反应",
  "Relics & DoT": "遗物与持续伤害",
  // Endless Extraction Beacon
  Extraction: "撤离",
  "Extraction Beacon": "撤离信标",
  "Extraction Beacon deployed!": "撤离信标已降临！",
  "Safe Extraction": "安全撤离",
  "Next Beacon": "信标",
  "Charging": "充能",
  // Long-term Milestones
  Milestones: "里程碑",
  Claim: "领取",
  Claimed: "已领取",
  "Claim All": "全部领取",
  "In Progress": "进行中",
  "Best Extraction": "最高撤离倍率",
  collection: "图鉴",
  growth: "养成",
  combat: "构筑",
  threat: "险度",
  "Spirit Seeker": "微光初探",
  "Unlock 4 spirits in the Sanctuary": "在微光工坊解锁 4 只伙伴",
  "Vale Collector": "山谷收集家",
  "Unlock 8 spirits in the Sanctuary": "在微光工坊解锁 8 只伙伴",
  "Keeper of Forms": "万象守望者",
  "Unlock 12 spirits in the Sanctuary": "在微光工坊解锁 12 只伙伴",
  "Complete Bestiary": "全图鉴大师",
  "Unlock all 18 spirits in the Sanctuary": "在微光工坊解锁全部 18 只伙伴",
  "Apex Awakening": "三阶觉醒",
  "Evolve any spirit to Stage 2": "任意伙伴完成三阶进化",
  "Grandmaster Path": "专精宗师",
  "Train any spirit mastery path to Lv.5": "任意伙伴单系专精达到 5 级",
  "Five-Star Bond": "五星羁绊",
  "Raise any spirit to 5 stars": "任意伙伴提升至 5 星",
  "Super Evolution": "超武铸成",
  "Forge any Lv.6 evolved active skill": "累计合成过任意 Lv.6 超武",
  "Relic Resonance": "遗物共鸣",
  "Activate any 2-piece Relic Set in a run": "单局激活任意 2 件套遗物",
  "Safe Return": "满载而归",
  "Complete an Endless Extraction via beacon": "在无尽模式完成首次安全撤离",
  "Rift Conqueror": "裂隙征服者",
  "Clear Twilight Rift": "通关暮光裂隙",
  "Abyss Sovereign": "深渊主宰",
  "Clear Starfall Abyss": "通关星陨深渊",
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
  const cleared = s.match(/^(.+) cleared!$/);
  if (cleared) return `${zh[cleared[1]] || cleared[1]}通关！`;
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
  const shardHit = s.match(/^Shard Cluster shattered! \+(\d+) Shards$/);
  if (shardHit) return `晶矿簇已击碎！+${shardHit[1]} 晶尘`;
  const bountySpawn = s.match(/^Bounty Target: (.+)!$/);
  if (bountySpawn) return `悬赏精英：${zh[bountySpawn[1]] || bountySpawn[1]}！`;
  const bountyClaim = s.match(/^Bounty Claimed: (.+)! \+1 Egg · \+1 Core$/);
  if (bountyClaim) return `悬赏达成：${zh[bountyClaim[1]] || bountyClaim[1]}！+1 精灵蛋 · +1 灵核`;
  const banished = s.match(/^Banished (.+)!$/);
  if (banished) return `已排除：${zh[banished[1]] || banished[1]}`;
  const extracted = s.match(/^Safe Extraction! ×([0-9.]+) \(\+(\d+) Shards\)$/);
  if (extracted) return `安全撤离！倍率 ×${extracted[1]}（+${extracted[2]} 晶尘）`;
  const beaconClosed = s.match(/^Beacon closed · Extraction ×([0-9.]+)$/);
  if (beaconClosed) return `撤离窗口已关闭 · 当前撤离倍率 ×${beaconClosed[1]}`;
  const msOne = s.match(/^Milestone claimed: (.+) \(\+(\d+) Shards\)$/);
  if (msOne) return `里程碑已领取：${zh[msOne[1]] || msOne[1]}（+${msOne[2]} 晶尘）`;
  const msAll = s.match(/^Claimed (\d+) milestones \(\+(\d+) Shards\)$/);
  if (msAll) return `已领取 ${msAll[1]} 项里程碑（+${msAll[2]} 晶尘）`;
  const batch = s.match(/^Hatched (\d+) new · (\d+) bonus \(\+(\d+) Shards\)$/);
  if (batch) return `全部孵化完成：新解锁 ${batch[1]} 只，重复转化 ${batch[2]} 枚（+${batch[3]} 晶尘）`;
  const refund = s.match(/^Refunded (\d+) Shards$/);
  if (refund) return `已重置强化，返还 ${refund[1]} 微光晶尘`;
  const boss = s.match(/^Boss (.+) appeared!$/);
  if (boss) return `首领${zh[boss[1]] || boss[1]}出现了！`;
  const egg = s.match(/^Collected (.+) Egg! Stored in Incubator$/);
  if (egg) return `拾取了${zh[egg[1]] || egg[1]}的蛋！已存入孵育箱`;
  const awk = s.match(/^Awakened: (.+) \(T(\d)\)$/);
  if (awk) return `精灵觉醒：${zh[awk[1]] || awk[1]} (T${awk[2]})`;
  const ksf = s.match(/^Keystone Forged: (.+)!$/);
  if (ksf) return `构筑基石已铸就：${zh[ksf[1]] || ksf[1]}！`;
  const kso = s.match(/^Keystone Overloaded: (.+)!$/);
  if (kso) return `基石超载：${zh[kso[1]] || kso[1]}！`;
  const bp = s.match(/^Blood Pact · (.+) \(T(\d)\)$/);
  if (bp) return `血之契约 · ${zh[bp[1]] || bp[1]} (T${bp[2]})`;
  return s
    .replace(/^Slot (\d) saved$/, "已保存到存档位 $1")
    .replace("draws", "次绘制")
    .replace("textures", "张贴图");
}

Object.assign(zh, {
  "Spirit Awakening": "精灵觉醒",
  "Ascendancy": "终极升华",
  "Build Keystone": "构筑基石",
  "Keystone": "基石",
  "Overload": "超载",
  "Overload Keystone": "超载当前基石",
  "Unlock your Keystone Overload immediately": "立刻解锁当前构筑基石的超载效果",
  "Pact Power": "契约之力",
  "Empower Squad": "小队增幅",
  "+25% DMG · +20 Shield": "+25% 伤害 · +20 护盾",
  "Decline (+25% HP · +15 Shards)": "拒签 (+25% 生命 · +15 晶尘)",
  "Pact Shrine": "契约圣坛",
  "Walk Away": "转身离开",
  "Blood Pact": "血之契约",
  "Transmute": "圣物熔炼",
  "Trial": "狂暴试炼",
  "Frenzy Trial": "狂暴试炼",
  "Frenzy Trial (25s)": "狂暴试炼 (25秒)",
  "Awaken Spirit": "觉醒精灵",
  "Awaken or upgrade to": "觉醒或升阶至",
  "Sacrifice 25% current HP": "献祭 25% 当前生命",
  "Forge Legendary Relic": "锻造传说圣物",
  "+20% DMG & Legendary Relic draft": "+20% 伤害并开启传说圣物选择",
  "Sacrifice relic": "献祭圣物",
  "Spend 30 Shards": "消耗 30 晶尘",
  "Survive for Awakening + 25 Shards + Legendary Relic": "存活即获觉醒升级 + 25 晶尘 + 传说圣物",
  "Enemies move 25% faster": "敌人移速提高 25%",
  "Locked by Lone Mastery": "已被「孤狼精研」锁定",
  "Spirits": "精灵",
  "Awakenings & Keystones": "觉醒与基石",
  "Build Keystones": "构筑基石",
  "Spirit Awakenings": "精灵觉醒",
  "Forge in Wild at Wave 5+": "野外第 5 波末可铸就",
  "Awaken in Wild at Wave 2+": "野外第 2 波末可觉醒",
  "Pact Shrine!": "契约圣坛出现了！",
  "Pact Shrine awakened!": "契约圣坛已激活！",
  "Pact Shrine faded.": "契约圣坛消散了。",
  "Walked away from Pact Shrine.": "转身离开了契约圣坛。",
  "Frenzy Trial begun · Survive 25s!": "狂暴试炼开始 · 坚持 25 秒！",
  "Frenzy Trial Complete! +25 Shards & Legendary Relic!": "狂暴试炼完成！+25 晶尘与传说圣物！",
  "Declined Keystone · +25% HP · +15 Shards": "已拒签基石 · 回复 25% 生命 · +15 晶尘",
  "Relic Transmuted · Keystone Overloaded!": "熔炼完成 · 构筑基石已超载！",
  "Relic Transmuted · +20% DMG & Legendary Draft!": "熔炼完成 · +20% 伤害并开启传说圣物！",
  "Blood Pact · +25% DMG": "血之契约 · +25% 伤害",
  "Pact Power · +25% DMG · +20 Shield": "契约之力 · +25% 伤害 · +20 护盾",
  "Spirit Awakened": "初醒之灵",
  "Awaken any spirit during a run": "在单局内觉醒任意一只精灵",
  "Pathfinder": "歧路行者",
  "Discover 6 distinct Spirit Awakenings": "图鉴收录 6 种不同的精灵觉醒",
  "Keystone Architect": "基石构筑师",
  "Forge 3 distinct Build Keystones": "铸就 3 种不同的构筑基石",
  "Pact Bearer": "契约背负者",
  "Complete a Pact Shrine bargain or trial": "完成一次契约圣坛交易或试炼",
});

register(
  db.keystones.map((k) => k.name),
  ["孤狼精研", "过载反应", "疾风接力", "以盾代命", "领域洪流", "破盾处决"],
);
register(
  db.keystones.map((k) => k.bonus),
  [
    "主动技能双倍施放（0.28秒回响）且冷却 -20%",
    "每 1% 暴击率转化为 +2.2% 反应伤害与 +1% 连锁爆裂率",
    "换人立即缩减主动冷却 45% 并留下 3 秒残影协战",
    "护盾上限翻倍、每秒回复 4 护盾，有盾时技能附带震荡波",
    "召唤物与领域上限及持续翻倍，可暴击并触发元素反应",
    "破盾速度 +60%，击破精英/首领引爆全场风暴并回 35% 共鸣",
  ],
);
register(
  db.keystones.map((k) => k.cost),
  [
    "主动槽锁死最多 3 个（超出自动保留最高级并强化最低级 +1）",
    "直接攻击不再触发暴击伤害倍率",
    "同一精灵连续站场超过 8 秒伤害衰减最多 -30%",
    "最大生命上限减半",
    "精灵普攻伤害 -35%",
    "对无护盾普通怪伤害 -18%",
  ],
);
register(
  db.keystones.map((k) => k.overload),
  [
    "集满 3 槽后全主动技能伤害 +45%",
    "连锁爆裂引发更大范围元素新星并恢复 8% 共鸣",
    "残影触发完整元素反应且换人冷却减半",
    "破盾瞬间清弹并恢复 50% 护盾（10秒冷却）",
    "领域/召唤物跳伤速度 +35% 并牵引附近敌人",
    "对破盾目标伤害 +65% 且击破掉落增益球",
  ],
);

register(
  db.awakenings.map((a) => a.name),
  [
    "爆燃余烬", "日冕追猎", "激流穿刺", "潮汐庇护",
    "剧毒蔓生", "生命洪流", "高压链电", "极速擦弹",
    "崩山震击", "不动堡垒", "断空暴风", "聚风旋涡",
    "碎冰处决", "极寒领域", "星瀑齐射", "辉光领航",
    "熔岩撞角", "炙热冲锋", "蓄压反击", "铁钳潮壁",
    "菌群扩编", "共鸣菇阵", "雷斩连突", "磁暴过载",
    "晶刺狂潮", "永恒壁垒", "双旋回刃", "风影穿梭",
    "冰墙爆破", "冰川堡垒", "星标连爆", "协奏接力",
    "曜石锋刃", "疾火石", "浓露", "骤雨律动",
  ],
);
register(
  db.awakenings.map((a) => a.t1_desc),
  [
    "第三击火爆扩大并留下灼烧地火",
    "元素反应恢复共鸣并发射追踪火星",
    "水弹穿透并引发高压溅射",
    "溢出治疗转为护盾并周期性清弹",
    "中毒敌人死亡炸出毒孢云",
    "每 4 杀回复生命并释放叶环",
    "闪电额外弹跳 2 个目标并感电",
    "擦弹半径扩大、双倍电击并缩短闪避冷却",
    "攻击附带更宽震波与 +1 破盾",
    "额外减伤并反弹岩刺",
    "暴击额外发射穿透风刃",
    "每 3 击卷起旋风聚怪",
    "命中冻结/寒冷目标触发碎冰爆发",
    "常驻减速霜环且冻结时间翻倍",
    "共鸣返还 20% 充能并追加星光射线",
    "拾取经验为全队充能 Assist 与共鸣",
    "闪避火径伤害翻倍并击飞破盾",
    "缩短闪避冷却并获得护盾",
    "蓄能上限翻倍并发射穿透水炮",
    "周期性自动释放击退潮浪",
    "菌兽上限翻倍且射速提升",
    "菌兽周期性脉冲治疗毒雾",
    "第三斩扩大、击杀刷新闪避并叠电伤",
    "贴身电弧持续削减敌方护盾",
    "碎盾喷射双倍穿透晶刺",
    "护盾上限与获取翻倍，有盾增伤",
    "回旋刃数量 +1 且返程伤害翻倍",
    "牵引回旋刃留下加速风轨",
    "冰墙挡弹后自爆范围与伤害提升",
    "冰墙持续翻倍并生成时获得护盾",
    "光弹标记多目标，切人追击引发范围爆炸",
    "缩短切人冷却，后台自动标记敌人",
    "普攻伤害提高 15%", "普攻冷却缩短 10%", "普攻伤害提高 15%", "普攻冷却缩短 10%",
  ],
);
register(
  db.awakenings.map((a) => a.t2_desc),
  [
    "灼烧命中引爆连锁火环",
    "释放共鸣后普攻齐射微型流星",
    "命中潮湿目标触发二次水柱爆裂",
    "有盾时主动技能冷却加速",
    "毒伤可暴击并削减护盾",
    "治疗瞬间向四周发射穿透荆棘",
    "暴击沿着闪电链召唤落雷",
    "闪避留下电弧残影",
    "破盾触发全场落石",
    "缓步或静止时自动叠高额护盾",
    "暴击叠加移速与攻速风暴",
    "旋风扩散元素反应并增伤",
    "碎冰向外飞溅寒冰碎片",
    "霜环持续削减敌方破盾值",
    "释放共鸣后 5 秒技能冷却大幅缩短",
    "升级瞬间降下清屏圣光柱",
    "闪避结束触发火山喷发",
    "护盾存在时周身脉冲火浪",
    "蓄压齐射必暴并清除弹幕",
    "潮壁触发时刷新全队 Assist 充能",
    "菌兽继承暴击与元素反应",
    "释放共鸣引爆菌兽并立刻重生",
    "延迟残影追加双倍斩击",
    "破盾后免费释放雷霆剪爆发",
    "每次普攻收尾自动喷射微型晶刺",
    "换人时共享全额护盾并追加护盾",
    "接住返程刃立即缩短技能冷却",
    "风轨沿途触发暴击风切",
    "多面冰墙会共鸣连锁爆破",
    "碎墙释放清弹寒潮",
    "追击爆炸额外削减 2 点护盾",
    "任意换人均触发星光协击齐射",
    "普攻伤害提高 30%", "普攻冷却缩短 20%", "普攻伤害提高 30%", "普攻冷却缩短 20%",
  ],
);

register(
  ["Ember Caldera", "Frostspire Tundra", "Stormvault Ruins", "Shiny Habitat", "Relic Vault", "Rival Trial", "Shard Vein", "Contraption Resonance", "Bounty Surge", "Brave", "Timid", "Bold", "Hasty", "Keen", "Fierce", "Calm", "Lucky"],
  ["炽岩熔谷", "霜晶冻原", "雷鸣星墟", "异色栖息地", "圣物密室", "宿敌试炼", "晶尘富矿", "机关共振", "狂潮赏金", "勇猛", "疾风", "坚毅", "灵巧", "锐眼", "炽烈", "沉稳", "幸运"],
);

register(
  [
    "Sky Sovereign", "Magma Behemoth", "Permafrost Leviathan", "Thunder Blademaster",
    "Breeze Sigil", "Ember Sigil", "Frost Sigil", "Storm Sigil",
    "Gale Crest", "Caldera Crest", "Glacier Crest", "Stormvault Crest",
    "Camp Waystation", "Bounty Tavern", "Spirit Pasture", "Apex Monument",
    "Bounties", "Dispatch", "Village",
    "Field Engineer", "Razor Reflex", "Bond Keeper", "Shieldbreaker",
    "Apex Hunter", "Trailblazer", "Tide Sweeper", "Tactical Rupture",
    "Full Camp Rest", "Spirit Temper",
    "Molten Armor", "Vulnerable", "Claim", "Recall", "Reroll", "Equipped", "Equip", "Forge", "Upgrade", "MAX"
  ],
  [
    "苍穹风王", "熔核巨犀", "永冻巨鲸", "雷霆剑圣",
    "微风印记", "炽岩印记", "霜晶印记", "雷鸣印记",
    "微风徽记", "炽岩徽记", "霜晶徽记", "雷鸣徽记",
    "营地驿站", "悬赏酒馆", "精灵牧场", "领主纪念坛",
    "悬赏", "派遣", "村镇",
    "机关技师", "极影反制", "羁绊捕手", "破盾先锋",
    "领主猎手", "破雾行者", "怪潮清道夫", "战术破甲",
    "营地深度休整", "锻炉淬灵",
    "熔岩减伤甲", "易伤", "领取", "召回", "刷新", "已装备", "装备", "锻造", "升级", "已满级"
  ],
);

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
