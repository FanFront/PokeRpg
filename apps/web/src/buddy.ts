import { tr } from "./growth";

export const PIKACHU = 18,
  EEVEE = 19;
export const isBuddy = (id: number) => id === PIKACHU || id === EEVEE;
export const looks = (id: number) =>
  id === PIKACHU
    ? [
        tr("原装", "Classic"),
        tr("烈焰斗士", "Fighter"),
        tr("远洋水手", "Sailor"),
        tr("星术师", "Mage"),
        tr("林间游侠", "Ranger"),
        tr("矿洞探险家", "Miner"),
        tr("飞行员", "Pilot"),
        tr("雪原旅人", "Snow trekker"),
        tr("星辉王子", "Prince"),
      ]
    : [
        tr("原形", "Base"),
        tr("焰火", "Flame"),
        tr("潮汐", "Tide"),
        tr("新叶", "Leaf"),
        tr("雷闪", "Volt"),
        tr("岩心", "Stone"),
        tr("疾风", "Wind"),
        tr("霜雪", "Frost"),
        tr("辉光", "Light"),
      ];
export const abilities = (id: number) =>
  id === PIKACHU
    ? [
        tr("电击穿透", "Piercing sparks"),
        tr("快速灼烧", "Rapid burn"),
        tr("击退，第三击护盾 +3", "Push, +3 shield on third"),
        tr("三向追踪", "Homing trio"),
        tr("双箭中毒", "Twin poison"),
        tr("范围爆破", "Blast"),
        tr("回旋电刃", "Returning bolt"),
        tr("寒冷电击", "Chill"),
        tr("追踪，第三击共鸣 +3", "Seek, +3 resonance on third"),
      ]
    : [
        tr("星弹追踪", "Homing stars"),
        tr("爆裂灼烧", "Burning blast"),
        tr("三向穿透", "Piercing fan"),
        tr("双叶追踪中毒", "Twin poison leaves"),
        tr("高速连射", "Rapid bolts"),
        tr("重击穿透", "Heavy pierce"),
        tr("双回旋刃", "Twin blades"),
        tr("范围冰冻", "Chilling burst"),
        tr("追踪，第三击共鸣 +3", "Seek, +3 resonance on third"),
      ];
