import db from "../../../content/data/vale.json";
import { looks } from "./buddy";
import { t } from "./i18n";

export type PreviewMove = {
  id: number;
  level: number;
  enemy: boolean;
  flags: number;
};
export const categories = [
  "Active skills",
  "Spirits",
  "Enemies",
  "Elites",
  "MINI-BOSS",
  "Boss",
  "Triggers",
] as const;
type Category = (typeof categories)[number];

// IDs match the simulation's move stream. Regular and elite opponents share attacks.
const attackNames = [
  "Contact",
  "Flame charge",
  "Ember trail",
  "Fire mortar",
  "Tide ring",
  "Vine slam",
  "Spore fan",
  "Lightning laser",
  "Lightning fan",
  "Rock slam",
  "Gale fan",
  "Frost mine",
  "Frost ring",
  "Star cross",
  "Starburst",
  "Burrow slam",
  "Reflected shot",
  "Rally",
  "Slime pounce",
  "Bat dive",
  "Laser grid",
  "Mortar fragments",
  "IV · Spiral",
  "I · Charge",
  "I · Charge volley",
  "II · Twin rings",
  "III · Cross laser",
  "III · Mortar",
  "III · Shrapnel",
  "Elemental reaction",
  "Relic counter",
];

// Enemy and trigger IDs occupy 66 through 96.
export function spiritOffset(id: number) {
  return id >= 97 ? id - 97 + 48 : id - 18;
}

export function movesFor(category: Category): PreviewMove[] {
  const range = (start: number, length: number) =>
    Array.from({ length }, (_, i) => start + i);
  const ids: Record<Category, number[]> = {
    "Active skills": db.active_skills.map((s) => s.id),
    Spirits: range(18, db.species.length * 3).map(id => id >= 66 ? id + 31 : id),
    Enemies: range(66, 22),
    Elites: [...range(66, 15), 87],
    "MINI-BOSS": [66, 75, 77, 78, 87],
    Boss: [66, 89, 90, 91, 92, 93, 94, 88],
    Triggers: [95, 96],
  };
  const flags = { Elites: 1, "MINI-BOSS": 5, Boss: 3 };
  return ids[category].map((id) => ({
    id,
    level: 1,
    enemy: id >= 66 && id <= 94,
    flags:
      category === "Boss" || category === "MINI-BOSS" || category === "Elites"
        ? flags[category]
        : 0,
  }));
}

export function moveName({ id, level }: PreviewMove) {
  if (id < 18) {
    const skill = db.active_skills[id];
    return t(level === 6 ? skill.evolved_name : skill.name);
  }
  if (id < 66 || id >= 97) {
    const spirit = db.species[Math.floor(spiritOffset(id) / 3)];
    const attack = [id >= 97 ? spirit.trait : "Basic attack", "Third strike", spirit.ult_name][spiritOffset(id) % 3];
    if (id >= 103) return t(spirit.name) + " · " + looks(id < 106 ? 18 : 19)[level - 1] + " · " + t(attack);
    return t(spirit.evolutions[Math.min(2, level - 1)]) + " · " + t(attack);
  }
  const prefix = id >= 81 && id <= 86 ? t(db.foes[id - 81].name) + " · " : "";
  return prefix + t(attackNames[id - 66]);
}

export const crossfire: PreviewMove[] = [
  { id: 18, enemy: false, level: 1, flags: 0 },
  { id: 18, enemy: true, level: 1, flags: 0 },
];
export const stressTest: PreviewMove[] = [
  ...[0, 1, 3, 6, 8, 14].map((id) => ({
    id,
    enemy: false,
    level: 6,
    flags: 0,
  })),
  { id: 92, enemy: true, level: 1, flags: 11 },
];
