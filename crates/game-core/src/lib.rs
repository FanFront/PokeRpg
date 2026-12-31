use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::sync::OnceLock;

pub const WILD_PARTNERS: usize = 18;
pub const PIKACHU: usize = WILD_PARTNERS;
pub const EEVEE: usize = PIKACHU + 1;
pub const PARTNERS: usize = EEVEE + 1;
pub fn is_buddy(id: usize) -> bool { matches!(id, PIKACHU | EEVEE) }
pub const CREATURES: usize = PARTNERS + 6;
pub const META_UPGRADES: usize = 10;
pub const BIOME_COUNT: usize = 4;
pub const FACILITY_COUNT: usize = 4;
pub const BOUNTY_SLOTS: usize = 3;
pub const MAX_DISPATCH_SLOTS: usize = 3;

#[derive(Deserialize)]
pub struct Foe {
    pub kind: usize,
}

pub fn creature_kind(id: usize) -> usize {
    if id < PARTNERS { data().species[id].kind } else { data().foes[id - PARTNERS].kind }
}

#[derive(Deserialize)]
pub struct Species {
    pub name: String,
    pub kind: usize,
    pub stats: [i32; 6],
    pub moves: [usize; 4],
    pub rate: u32,
    pub evolutions: [String; 3],
    #[serde(rename = "trait")]
    pub trait_name: String,
    pub trait_desc: String,
    pub ult_name: String,
    pub ult_desc: String,
}

#[derive(Deserialize)]
pub struct ActiveSkillDef {
    pub id: usize,
    pub name: String,
    pub kind: usize,
    pub cooldown: f32,
    pub power: f32,
    pub desc: String,
    pub pair_passive: usize,
    pub evolved_name: String,
    pub evolved_desc: String,
}

#[derive(Deserialize)]
pub struct PassiveSkillDef {
    pub id: usize,
    pub name: String,
    pub stat: String,
    pub value: f32,
    pub desc: String,
}

#[derive(Deserialize)]
pub struct MetaUpgradeDef {
    pub id: usize,
    pub name: String,
    pub stat: String,
    pub max_lv: u8,
    pub base_cost: u32,
    pub cost_step: u32,
    pub value: f32,
    pub desc: String,
}

#[derive(Deserialize)]
pub struct ThreatTierDef {
    pub id: u8,
    pub name: String,
    pub hp_mult: f32,
    pub spd_mult: f32,
    pub shard_mult: f32,
    pub egg_mult: f32,
    #[serde(default)]
    pub elite_advance: f32,
    #[serde(default)]
    pub event_advance: f32,
    #[serde(default)]
    pub phenomenon_weight: u32,
    #[serde(default)]
    pub extra_surge: bool,
    #[serde(default)]
    pub double_chance: f32,
    #[serde(default)]
    pub relic_bonus: f32,
    #[serde(default)]
    pub starfall_interval: f32,
    pub desc: String,
}

#[derive(Deserialize)]
pub struct RelicDef {
    pub id: usize,
    pub name: String,
    pub kind: usize,
    pub rarity: String,
    pub tag: usize,
    #[serde(default)]
    pub curse: String,
    pub desc: String,
}

#[derive(Deserialize)]
pub struct RelicSetDef {
    pub id: usize,
    pub key: String,
    pub name: String,
    pub kind: usize,
    pub bonus2: String,
    pub bonus4: String,
}

#[derive(Deserialize)]
pub struct SynergyDef {
    pub id: usize,
    pub name: String,
    pub kind: usize,
    pub req: String,
    pub desc: String,
}

#[derive(Deserialize)]
pub struct AwakeningDef {
    pub id: usize,
    pub species: usize,
    pub branch: u8,
    pub name: String,
    pub t1_desc: String,
    pub t2_desc: String,
}

#[derive(Deserialize)]
pub struct KeystoneDef {
    pub id: usize,
    pub key: String,
    pub kind: usize,
    pub name: String,
    pub bonus: String,
    pub cost: String,
    pub overload: String,
}

#[derive(Deserialize)]
pub struct Map {
    pub name: String,
    pub rows: Vec<String>,
    pub ports: Vec<[usize; 5]>,
}

impl Map {
    pub fn width(&self) -> usize {
        self.rows.first().map(|r| r.len()).unwrap_or(0)
    }
    pub fn height(&self) -> usize {
        self.rows.len()
    }
    pub fn tile(&self, x: isize, y: isize) -> char {
        if x < 0 || y < 0 {
            return '#';
        }
        self.rows
            .get(y as usize)
            .and_then(|s| s.as_bytes().get(x as usize))
            .copied()
            .unwrap_or(b'#') as char
    }
}

pub type Skill = (String, usize, i32, u32, i32, i32, String);

#[derive(Deserialize)]
pub struct Progression {
    pub evolution: [(u32, u32); 2],
    pub star_copies: [u32; 4],
    pub training: [(u32, u32); 5],
}

#[derive(Deserialize, Clone, Debug)]
pub struct NatureDef {
    pub id: u8,
    pub name: String,
    pub dmg_mult: f32,
    pub spd_mult: f32,
    pub hp_mult: f32,
    pub assist_mult: f32,
    pub crit_bonus: f32,
    pub area_mult: f32,
    pub elem_mult: f32,
    pub heal_mult: f32,
    pub shield_mult: f32,
    pub aspd_mult: f32,
    pub shard_mult: f32,
    pub xp_mult: f32,
    pub bonus: String,
    pub cost: String,
}

#[derive(Deserialize, Clone, Debug)]
pub struct RouteModifierDef {
    pub id: u8,
    pub name: String,
    pub risk: String,
    pub reward: String,
}

#[derive(Deserialize, Clone, Debug)]
pub struct ApexLordDef {
    pub id: u8,
    pub biome_map: usize,
    pub species: usize,
    pub name: String,
    pub title: String,
    pub sigil_name: String,
    pub crest_name: String,
    pub crest_tiers: [String; 3],
    pub p2_hint: String,
    pub counter_hint: String,
}

#[derive(Deserialize, Clone, Debug)]
pub struct VillageFacilityDef {
    pub id: usize,
    pub name: String,
    pub sigil_biome: usize,
    pub max_lv: u8,
    pub shard_costs: [u32; 3],
    pub sigil_costs: [u32; 3],
    pub descs: [String; 3],
}

#[derive(Deserialize, Clone, Debug)]
pub struct BountyTemplateDef {
    pub id: usize,
    pub kind: String,
    pub title: String,
    pub desc: String,
    pub target: u32,
    pub reward_shards: u32,
    pub reward_egg_biome: Option<u8>,
}

pub const fn is_wild_map(map: usize) -> bool {
    map >= 2
}

#[derive(Deserialize)]
pub struct Registry {
    pub species: Vec<Species>,
    pub foes: Vec<Foe>,
    pub moves: Vec<Skill>,
    pub active_skills: Vec<ActiveSkillDef>,
    pub passive_skills: Vec<PassiveSkillDef>,
    pub meta_upgrades: Vec<MetaUpgradeDef>,
    pub progression: Progression,
    pub threat_tiers: Vec<ThreatTierDef>,
    pub relic_sets: Vec<RelicSetDef>,
    pub relics: Vec<RelicDef>,
    pub synergies: Vec<SynergyDef>,
    pub awakenings: Vec<AwakeningDef>,
    pub keystones: Vec<KeystoneDef>,
    pub natures: Vec<NatureDef>,
    pub route_modifiers: Vec<RouteModifierDef>,
    pub apex_lords: Vec<ApexLordDef>,
    pub village_facilities: Vec<VillageFacilityDef>,
    pub bounty_templates: Vec<BountyTemplateDef>,
    pub maps: Vec<Map>,
    pub chart: Vec<Vec<f32>>,
    pub types: Vec<String>,
    pub dialogue: BTreeMap<char, String>,
    pub quests: Vec<String>,
}

pub fn data() -> &'static Registry {
    static DB: OnceLock<Registry> = OnceLock::new();
    DB.get_or_init(|| {
        serde_json::from_str(include_str!("../../../content/data/vale.json")).unwrap()
    })
}

fn default_one() -> u8 {
    1
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(target_arch = "wasm32", derive(tsify_next::Tsify))]
pub struct Mon {
    pub id: usize,
    pub uid: u32,
    pub level: i32,
    pub xp: i32,
    pub hp: i32,
    pub max: i32,
    #[serde(default)]
    pub skills: Vec<usize>,
    #[serde(default)]
    pub pp: Vec<i32>,
    #[serde(default)]
    pub status: String,
    #[serde(default)]
    pub shiny: bool,
    #[serde(default)]
    pub origin: usize,
    #[serde(default = "default_one")]
    pub stars: u8,
    #[serde(default)]
    pub evo: u8,
}

impl Mon {
    pub fn expected_max(id: usize, level: i32, stars: u8, evo: u8) -> i32 {
        let base = data().species[id].stats[0];
        let mult = 1.0 + 0.15 * (stars.saturating_sub(1)) as f32 + 0.30 * (evo.min(2)) as f32;
        (((base + level * 3) as f32) * mult).round() as i32
    }

    pub fn new(id: usize, level: i32, uid: u32, origin: usize) -> Self {
        let s = &data().species[id];
        let max = Self::expected_max(id, level, 1, 0);
        let skills = s.moves[..Self::count(level)].to_vec();
        let pp = skills.iter().map(|&i| data().moves[i].4).collect();
        Self {
            id,
            uid,
            level,
            xp: 0,
            hp: max,
            max,
            skills,
            pp,
            status: String::new(),
            shiny: uid % 128 == 0,
            origin,
            stars: 1,
            evo: 0,
        }
    }

    fn count(l: i32) -> usize {
        2 + (l >= 4) as usize + (l >= 6) as usize
    }

    pub fn name(&self) -> &'static str {
        &data().species[self.id].name
    }

    pub fn display_name(&self) -> &'static str {
        &data().species[self.id].evolutions[self.evo.min(2) as usize]
    }

    pub fn heal(&mut self) {
        self.max = Self::expected_max(self.id, self.level, self.stars, self.evo);
        self.hp = self.max;
        self.status.clear();
        for (i, &id) in self.skills.iter().enumerate() {
            if let Some(m) = data().moves.get(id) {
                if let Some(p) = self.pp.get_mut(i) {
                    *p = m.4;
                }
            }
        }
    }

    pub fn level_up_to(&mut self, target_level: i32) {
        let clamped = target_level.clamp(1, 99);
        if clamped > self.level {
            let old_max = self.max.max(1);
            self.level = clamped;
            self.max = Self::expected_max(self.id, self.level, self.stars, self.evo);
            let gain = self.max - old_max;
            if self.hp > 0 {
                self.hp = (self.hp + gain).min(self.max);
            }
            if self.skills.len() < 4 {
                while self.skills.len() < Self::count(self.level) {
                    let k = data().species[self.id].moves[self.skills.len()];
                    self.skills.push(k);
                    self.pp.push(data().moves[k].4);
                }
            }
        }
    }
}

pub const DIR: [(isize, isize); 4] = [(0, 1), (-1, 0), (1, 0), (0, -1)];

pub fn roll(seed: &mut u32, n: u32) -> u32 {
    if n == 0 {
        return 0;
    }
    *seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
    (*seed >> 8) % n
}

pub fn randf(seed: &mut u32) -> f32 {
    *seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
    ((*seed >> 8) as f32) / 16_777_216.0
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct Game {
    pub map: usize,
    pub x: f32,
    pub y: f32,
    pub face: usize,
    pub minutes: f32,
    pub seed: u32,
    pub team: Vec<Mon>,
    #[serde(default)]
    pub active: usize,
    pub seen: [u8; CREATURES],
    pub won: bool,
    pub done: bool,
    pub serial: u32,
    #[serde(default)]
    pub best_time: f32,
    #[serde(default)]
    pub total_kills: u32,
    #[serde(default)]
    pub eggs_hatched: u32,
    #[serde(default)]
    pub meta: MetaState,
    #[serde(default)]
    pub run: SurvivorRun,
    #[serde(default)]
    pub auto_cast: bool,
}

#[derive(Serialize, Deserialize, Debug, Copy, Clone)]
#[cfg_attr(
    target_arch = "wasm32",
    derive(tsify_next::Tsify),
    tsify(from_wasm_abi)
)]
pub enum Command {
    Talk,
    Choose(usize),
    Switch(usize),
    CycleSpirit,
    PickUpgrade(usize),
    BanishUpgrade(usize),
    EnterWild,
    ReturnVillage,
    RestartRun,
    ContinueEndless,
    Clock(u32),
    Ultimate,
    RerollUpgrade,
    SkipRelic,
    HatchEgg(usize),
    HatchAllEggs,
    EvolveSpirit(usize),
    BuyMeta(usize),
    Train { sp: usize, path: usize },
    EquipPath { sp: usize, path: usize },
    RefundMeta,
    ToggleSquad(usize),
    SetLead(usize),
    Wear(u8),
    Bond { sp: usize, form: u8 },
    Transform(u8),
    SetThreat(u8),
    SetAutoCast(bool),
    ClaimMilestone(usize),
    ClaimAllMilestones,
    ContextAction,
    PickRoute(usize),
    CampSwapLead(usize),
    EquipNature { sp: usize, nature: Option<u8> },
    ToggleShiny(usize),
    SetStartBiome(usize),
    CampBuy(usize),
    UpgradeFacility(usize),
    ForgeCrest(usize),
    EquipCrest(Option<usize>),
    ClaimBounty(usize),
    RerollBounties,
    AssignDispatch { slot: usize, sp: usize, biome: usize },
    RecallDispatch(usize),
}

impl Default for Game {
    fn default() -> Self {
        let mut g = Self {
            map: 0,
            x: 9.0,
            y: 8.0,
            face: 0,
            minutes: 540.0,
            seed: 77,
            team: vec![],
            active: 0,
            seen: [0; CREATURES],
            won: false,
            done: false,
            serial: 0,
            best_time: 0.0,
            total_kills: 0,
            eggs_hatched: 0,
            meta: MetaState::default(),
            run: SurvivorRun::default(),
            auto_cast: false,
        };
        g.ensure_bounties();
        g
    }
}

impl Game {
    pub fn quest(&self) -> usize {
        if self.team.is_empty() {
            return (self.map == 1) as usize;
        }
        if self.won {
            return if !self.done { 6 } else if self.meta.threat_unlocked >= 2 { 8 } else { 7 };
        }
        let has_evo_or_meta = self.meta.roster.iter().any(|r| r.evo > 0)
            || self.meta.upgrades.iter().any(|&u| u > 0);
        if has_evo_or_meta {
            return 5;
        }
        if self.eggs_hatched > 0 {
            return 4;
        }
        if self.meta.eggs.iter().any(|&e| e > 0) {
            return 3;
        }
        2
    }

    pub fn active_mon(&self) -> Option<&Mon> {
        self.team.get(self.active).or_else(|| self.team.first())
    }

    pub fn near_tile(&self, c: char) -> bool {
        let m = &data().maps[self.map];
        let bx = self.x.round() as isize;
        let by = self.y.round() as isize;
        for dy in -1..=1 {
            for dx in -1..=1 {
                if m.tile(bx + dx, by + dy) == c {
                    let dist = (self.x - (bx + dx) as f32).hypot(self.y - (by + dy) as f32);
                    if dist <= 1.55 {
                        return true;
                    }
                }
            }
        }
        false
    }

    pub fn near_npc(&self) -> Option<char> {
        for c in ['P', 'M', 'N', 'R', 'L'] {
            if self.near_tile(c) {
                return Some(c);
            }
        }
        None
    }

    pub fn rest(&mut self) {
        self.sync_team_from_squad();
        for m in &mut self.team {
            m.heal();
        }
        if let Some(i) = self.team.iter().position(|m| m.hp > 0) {
            self.active = i;
        }
        self.run.dmg_acc = 0.0;
        self.run.bench_regen_acc = [0.0; 6];
    }

    pub fn act(&mut self, c: Command) -> Vec<String> {
        use Command::*;
        let db = data();
        let msg = match c {
            Clock(t) => {
                self.minutes = (t % 1440) as f32;
                return vec![];
            }
            Talk => {
                for t in ['P', 'M', 'N', 'R'] {
                    if self.near_tile(t) {
                        return self.talk(t);
                    }
                }
                if self.near_tile('L') && self.map == 0 {
                    self.map = 1;
                    self.x = 5.0;
                    self.y = 5.8;
                    self.face = 3;
                    return vec![db.maps[1].name.clone()];
                }
                db.quests[self.quest()].clone()
            }
            Choose(i) if i < 3 && self.team.is_empty() => {
                self.meta.roster[i].unlocked = true;
                self.meta.roster[i].stars = 1;
                self.meta.roster[i].evo = 0;
                self.meta.squad = vec![i];
                self.meta.shards += 20;
                self.meta.total_shards_earned += 20;
                self.seen[i] = 2;
                self.unlock_buddies();
                self.sync_team_from_squad();
                format!(
                    "{} joined you! Head east into Breeze Trail.",
                    db.species[i].name
                )
            }
            Switch(i) if i < self.team.len() && self.team[i].hp > 0 => {
                return self.switch_spirit(i);
            }
            CycleSpirit => return self.cycle_spirit(),
            PickUpgrade(i) => return self.pick_upgrade(i),
            BanishUpgrade(i) => return self.banish_upgrade(i),
            Ultimate => return self.trigger_ultimate(),
            RerollUpgrade => return self.reroll_upgrade(),
            SkipRelic => return self.skip_relic(),
            HatchEgg(sp) => return self.hatch_egg(sp),
            HatchAllEggs => return self.hatch_all_eggs(),
            EvolveSpirit(sp) => return self.evolve_spirit(sp),
            Train { sp, path } => return self.specialize(sp, path, true),
            EquipPath { sp, path } => return self.specialize(sp, path, false),
            BuyMeta(id) => return self.buy_meta(id),
            RefundMeta => return self.refund_meta(),
            ToggleSquad(sp) => return self.toggle_squad(sp),
            Wear(form) => return self.wear(form),
            Bond { sp, form } => return self.bond(sp, form),
            Transform(form) => return self.transform(form),
            SetLead(sp) => return self.set_lead(sp),
            SetThreat(tier) => return self.set_threat(tier),
            ClaimMilestone(id) => return self.claim_milestone(id),
            ClaimAllMilestones => return self.claim_all_milestones(),
            ContextAction => return self.context_action(),
            PickRoute(i) => return self.pick_route(i),
            CampSwapLead(i) => return self.camp_swap_lead(i),
            EquipNature { sp, nature } => return self.equip_nature(sp, nature),
            ToggleShiny(sp) => return self.toggle_shiny(sp),
            SetStartBiome(map_id) => return self.set_start_biome(map_id),
            CampBuy(i) => return self.camp_buy(i),
            UpgradeFacility(id) => return self.upgrade_facility(id),
            ForgeCrest(id) => return self.forge_crest(id),
            EquipCrest(opt) => return self.equip_crest(opt),
            ClaimBounty(idx) => return self.claim_bounty(idx),
            RerollBounties => return self.reroll_bounties(),
            AssignDispatch { slot, sp, biome } => return self.assign_dispatch(slot, sp, biome),
            RecallDispatch(slot) => return self.recall_dispatch(slot),
            SetAutoCast(on) => {
                self.auto_cast = on;
                return vec![if on {
                    "Auto Burst & Assist ON".into()
                } else {
                    "Auto Burst & Assist OFF".into()
                }];
            }
            EnterWild => {
                if self.team.is_empty() {
                    return vec!["Choose".into()];
                }
                self.enter_wild();
                return vec![db.maps[self.map].name.clone()];
            }
            ReturnVillage => {
                self.return_village();
                return vec![db.maps[0].name.clone()];
            }
            RestartRun => {
                if self.team.is_empty() {
                    return vec!["Choose".into()];
                }
                self.rest();
                self.enter_wild();
                return vec![db.maps[self.map].name.clone()];
            }
            ContinueEndless => {
                if is_wild_map(self.map) && self.run.status == RunStatus::Victory && !self.run.extracted {
                    self.run.status = RunStatus::Fighting;
                    self.run.endless = true;
                    self.run.invuln = self.run.invuln.max(1.2);
                    self.activate_endless_extraction();
                    return vec!["Endless survival".into()];
                }
                return vec![];
            }
            _ => return vec![],
        };
        vec![msg]
    }

    fn talk(&mut self, t: char) -> Vec<String> {
        let s = match t {
            'P' if self.team.is_empty() => "Choose".into(),
            'P' => {
                self.rest();
                if self.won && !self.done {
                    self.done = true;
                    self.meta.shards += 60;
                    self.meta.total_shards_earned += 60;
                    "First Light complete! +60 Shards · Explore Twilight Rift!".into()
                } else {
                    "Professor Aster · All spirits restored! Visit Sanctuary to hatch & evolve."
                        .into()
                }
            }
            _ => data().dialogue.get(&t).cloned().unwrap_or_default(),
        };
        if s.is_empty() {
            vec![]
        } else {
            vec![s]
        }
    }
}

mod meta;
mod buddy;
pub use buddy::*;
mod village;
pub use village::*;
mod milestones;
mod save;
mod survivor;
pub use meta::*;
pub use milestones::*;
pub use survivor::*;

#[cfg(test)]
mod tests {
    use super::*;
    use Command::*;

    fn start_with_starter(id: usize) -> Game {
        let mut g = Game::default();
        g.map = 1;
        g.x = 5.0;
        g.y = 4.0;
        assert_eq!(g.act(Talk), ["Choose"]);
        g.act(Choose(id));
        assert_eq!(g.team.len(), 1);
        assert_eq!(g.active, 0);
        g
    }

    #[test]
    fn movement_and_wall_sliding() {
        let mut g = Game::default();
        for _ in 0..80 {
            g.tick(0.05, 1.0, 0.0, false);
        }
        assert_eq!(g.map, 0);
        assert!(g.x < 19.6);

        g.act(Choose(0));
        g.x = 9.0;
        g.y = 5.5;
        for _ in 0..40 {
            g.tick(0.05, 0.0, -1.0, false);
            if g.map == 1 {
                break;
            }
        }
        assert_eq!(g.map, 1);
        for _ in 0..40 {
            g.tick(0.05, -1.0, -1.0, false);
        }
        assert!(g.x.is_finite() && g.y.is_finite());
        assert!(g.x >= 0.5 && g.y >= 0.5);
    }

    #[test]
    fn meta_eggs_hatch_unlock_and_duplicate_bonus() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        // Wild egg goes to meta incubator, NOT mid-run team!
        g.spawn_drop(1, 6, g.x, g.y, 0);
        let msgs = g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.team.len(), 1);
        assert_eq!(g.meta.eggs[6], 1);
        assert_eq!(g.run.collected_eggs[6], 1);
        assert!(msgs.iter().any(|m| m.contains("Stored in Incubator")));

        // Return to village and hatch Frostel egg
        g.act(ReturnVillage);
        let h1 = g.act(HatchEgg(6));
        assert!(g.meta.roster[6].unlocked);
        assert_eq!(g.team.len(), 2);
        assert!(h1.iter().any(|m| m.contains("Frostel")));

        // Duplicate egg grants Core + Shards + Star upgrade
        g.meta.eggs[6] = 1;
        let shards_before = g.meta.shards;
        let h2 = g.act(HatchEgg(6));
        assert_eq!(g.meta.roster[6].cores, 1);
        assert_eq!(g.meta.roster[6].stars, 2);
        assert_eq!(g.meta.shards, shards_before + 5);
        assert!(h2.iter().any(|m| m.contains("+1 Core")));
    }

    #[test]
    fn spirit_evolution_and_meta_upgrades_refund() {
        let mut g = start_with_starter(0);
        let base_max = g.team[0].max;
        g.meta.roster[0].cores = 12;
        g.meta.shards = 600;
        let e1 = g.act(EvolveSpirit(0));
        assert_eq!(g.meta.roster[0].evo, 1);
        assert!(g.team[0].max > base_max);
        assert_eq!(g.team[0].display_name(), "Pyrofox");
        assert!(e1.iter().any(|m| m.contains("Pyrofox")));

        let e2 = g.act(EvolveSpirit(0));
        assert_eq!(g.meta.roster[0].evo, 2);
        assert_eq!(g.team[0].display_name(), "Solflare");
        assert!(e2.iter().any(|m| m.contains("Solflare")));

        // Buy Squad Banner and verify 4th slot unlocks + refund works 100%
        let s_before = g.meta.shards;
        g.act(BuyMeta(5));
        assert_eq!(g.max_squad_slots(), 4);
        assert!(g.meta.shards < s_before);
        g.act(RefundMeta);
        assert_eq!(g.max_squad_slots(), 3);
        assert_eq!(g.meta.shards, s_before);
    }

    #[test]
    fn impact_events_distinguish_direct_damage_dots_and_deaths() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        g.run.enemies.clear();
        g.spawn_enemy_at(4, g.x + 2.5, g.y, false, false, false);
        g.run.enemies[0].hp = 400.0;
        g.run.fx.clear();
        g.apply_enemy_damage(0, 10.0, 0, false);
        let hit = g.run.fx.iter().find(|f| f.kind == 0).unwrap();
        let popup = g.run.fx.iter().find(|f| f.kind == 9).unwrap();
        assert_eq!(hit.value, popup.radius);
        assert_eq!((hit.x2, hit.y2), (2.5, 0.0));
        g.run.fx.clear();
        g.apply_enemy_damage(0, 10.0, 0, true);
        assert!(!g.run.fx.iter().any(|f| f.kind == 0));
        g.run.enemies[0].hp = 0.0;
        g.cleanup_dead_enemies(&mut vec![]);
        assert_eq!(g.run.fx.iter().filter(|f| f.kind == 14).count(), 1);
    }

    #[test]
    fn elemental_reactions_graze_perfect_dash_and_ultimate() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        g.run.enemies.clear();

        // Vaporize: Flame + Wet
        g.spawn_enemy_at(4, g.x + 2.5, g.y, false, false, false);
        g.run.enemies[0].hp = 400.0;
        g.run.enemies[0].wet_t = 3.0;
        g.apply_enemy_damage(0, 20.0, 0, false);
        assert!(g.run.fx.iter().any(|f| f.kind == 10 && f.value == 1.0));

        // Overload: Flame + Shock
        g.run.enemies[0].reaction_cd = 0.0;
        g.run.enemies[0].shock_t = 3.0;
        g.apply_enemy_damage(0, 20.0, 0, false);
        assert!(g.run.fx.iter().any(|f| f.kind == 10 && f.value == 2.0));

        // Electro-Charge: Wet + Shock
        g.run.enemies[0].burn_t = 0.0;
        g.run.enemies[0].reaction_cd = 0.0;
        g.run.enemies[0].wet_t = 3.0;
        g.apply_enemy_damage(0, 20.0, 3, false);
        assert!(g.run.fx.iter().any(|f| f.kind == 10 && f.value == 3.0));

        // Bloom: Leaf + Wet
        g.run.enemies[0].burn_t = 0.0;
        g.run.enemies[0].shock_t = 0.0;
        g.run.enemies[0].reaction_cd = 0.0;
        g.run.enemies[0].wet_t = 3.0;
        g.apply_enemy_damage(0, 20.0, 2, false);
        assert!(g.run.fx.iter().any(|f| f.kind == 10 && f.value == 4.0));

        // Shatter: Stone + Freeze
        g.run.enemies[0].burn_t = 0.0;
        g.run.enemies[0].wet_t = 0.0;
        g.run.enemies[0].shock_t = 0.0;
        g.run.enemies[0].reaction_cd = 0.0;
        g.run.enemies[0].freeze_t = 2.0;
        g.apply_enemy_damage(0, 20.0, 4, false);
        assert!(g.run.fx.iter().any(|f| f.kind == 10 && f.value == 5.0));

        // Bullet graze -> Resonance gain
        g.run.bullets.clear();
        g.run.resonance = 0.0;
        g.run.bullets.push(Bullet {
            source: MoveSource::default(),
            uid: 999,
            enemy: true,
            style: 0,
            element: 3,
            x: g.x + 0.65,
            y: g.y,
            vx: 0.0,
            vy: 3.0,
            radius: 0.2,
            damage: 10.0,
            pierce: 1,
            age: 0.0,
            max_age: 2.0,
            boomerang: false,
            hit_uids: vec![],
            chill: false,
            burn: false,
            poison: false,
            knockback: 0.0,
            splash: 0.0,
            grazed: false,
            homing: false,
            accel: 0.0,
            curve: 0.0,
        });
        g.tick(0.05, 0.0, 0.0, false);
        assert!(g.run.graze_count >= 1);
        assert!(g.run.resonance > 0.0);

        // Resonance Ultimate clears enemy bullets
        g.run.resonance = 100.0;
        g.act(Ultimate);
        assert_eq!(g.run.resonance, 0.0);
        assert!(g.run.bullets.iter().all(|b| !b.enemy));
    }

    #[test]
    fn super_skill_evolution_reroll_and_aegis_revival() {
        let mut g = start_with_starter(0);
        g.meta.upgrades[6] = 2; // 2 Fate Dice rerolls
        g.meta.upgrades[7] = 1; // 1 Aegis Revival
        g.act(EnterWild);
        assert_eq!(g.run.rerolls_left, 2);
        assert_eq!(g.run.revives_left, 1);

        // Flame Orbit Lv.5 + Ember Heart Lv.1 -> EvolveActive offer
        g.run.active_skills[0].level = 5;
        g.run.passive_skills.push(PassiveSlot { id: 0, level: 1 });
        g.run.run_xp = g.xp_next();
        g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.run.status, RunStatus::LevelUp);
        let evo_idx = g
            .run
            .level_choices
            .iter()
            .position(|c| c.kind == UpgradeKind::EvolveActive && c.id == 0)
            .expect("Expected Solar Corona super-skill evolution");
        g.act(PickUpgrade(evo_idx));
        assert_eq!(g.run.active_skills[0].level, 6);

        // Reroll consumes Fate Dice
        g.run.run_xp = g.xp_next();
        g.tick(0.05, 0.0, 0.0, false);
        g.act(RerollUpgrade);
        assert_eq!(g.run.rerolls_left, 1);
        assert_eq!(g.run.status, RunStatus::LevelUp);
        g.act(PickUpgrade(0));

        // Aegis Revival triggers on fatal blow
        g.run.invuln = 0.0;
        g.damage_player(9999.0);
        assert_eq!(g.run.status, RunStatus::Fighting);
        assert_eq!(g.run.revives_left, 0);
        assert!(g.team[0].hp > 0);
    }

    #[test]
    fn boss_unlocks_threat_tier_and_defeat_flow() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        g.run.elapsed = 481.0;
        g.tick(0.05, 0.0, 0.0, false);
        let idx = g.run.enemies.iter().position(|e| e.boss).unwrap();
        g.run.enemies[idx].hp = 0.0;
        g.cleanup_dead_enemies(&mut vec![]);
        assert!(g.won);
        assert_eq!(g.meta.threat_unlocked, 1);
        assert_eq!(g.meta.roster[0].cores, 1);
        assert_eq!(g.run.status, RunStatus::Victory);

        g.act(ReturnVillage);
        g.act(SetThreat(1));
        assert_eq!(g.meta.selected_threat, 1);
    }

    #[test]
    fn tier_one_and_two_boss_trigger_victory_and_endless_choice() {
        let mut g = start_with_starter(0);
        // Clear Tier 0 first
        g.act(EnterWild);
        g.run.elapsed = 481.0;
        g.tick(0.05, 0.0, 0.0, false);
        let idx = g.run.enemies.iter().position(|e| e.boss).unwrap();
        g.run.enemies[idx].hp = 0.0;
        g.cleanup_dead_enemies(&mut vec![]);
        assert_eq!(g.run.status, RunStatus::Victory);
        assert_eq!(g.meta.threat_unlocked, 1);

        // Clear Tier 1 -> must trigger Victory and unlock Tier 2
        g.act(ReturnVillage);
        g.act(SetThreat(1));
        g.act(EnterWild);
        g.run.elapsed = 481.0;
        g.tick(0.05, 0.0, 0.0, false);
        let idx = g.run.enemies.iter().position(|e| e.boss).unwrap();
        g.run.enemies[idx].hp = 0.0;
        let mut ev = vec![];
        g.cleanup_dead_enemies(&mut ev);
        assert_eq!(g.run.status, RunStatus::Victory);
        assert_eq!(g.meta.threat_unlocked, 2);
        assert!(ev.iter().any(|m| m == "Twilight Rift cleared!"));

        // ContinueEndless -> subsequent boss kills keep Fighting with tightened timer
        let ev = g.act(ContinueEndless);
        assert_eq!(ev, vec!["Endless survival".to_string()]);
        assert_eq!(g.run.status, RunStatus::Fighting);
        assert!(g.run.endless);

        g.run.elapsed = g.run.next_boss_time + 1.0;
        g.tick(0.05, 0.0, 0.0, false);
        let idx = g.run.enemies.iter().position(|e| e.boss).unwrap();
        let t_kill = g.run.elapsed;
        g.run.enemies[idx].hp = 0.0;
        let mut ev = vec![];
        g.cleanup_dead_enemies(&mut ev);
        assert_eq!(g.run.status, RunStatus::RouteDraft);
        g.pick_route(0);
        assert_eq!(g.run.status, RunStatus::Fighting);
        assert!(ev.iter().any(|m| m == "Boss defeated!"));
        assert_eq!(g.run.boss_kills, 2);
        assert!((g.run.next_boss_time - (t_kill + 98.0)).abs() < 0.01);

        // Clear Tier 2 -> must also trigger Victory
        g.act(ReturnVillage);
        g.act(SetThreat(2));
        g.act(EnterWild);
        assert!(!g.run.endless);
        g.run.elapsed = 481.0;
        g.tick(0.05, 0.0, 0.0, false);
        let idx = g.run.enemies.iter().position(|e| e.boss).unwrap();
        g.run.enemies[idx].hp = 0.0;
        let mut ev = vec![];
        g.cleanup_dead_enemies(&mut ev);
        assert_eq!(g.run.status, RunStatus::Victory);
        assert!(ev.iter().any(|m| m == "Starfall Abyss cleared!"));
    }

    #[test]
    fn late_and_endless_enemy_scaling_grows_strongly() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        g.run.wave = 1;
        let s1 = g.enemy_scaling();
        g.run.wave = 12;
        let s12 = g.enemy_scaling();
        g.run.endless = true;
        g.run.boss_kills = 1;
        g.run.wave = 16;
        let s16 = g.enemy_scaling();
        g.run.boss_kills = 3;
        g.run.wave = 22;
        let s22 = g.enemy_scaling();

        assert!(s12.hp_scale > s1.hp_scale * 10.0);
        assert!(s12.dmg_base > s1.dmg_base * 3.0);
        assert!(s16.hp_scale > s12.hp_scale * 2.5);
        assert!(s22.hp_scale > s16.hp_scale * 4.0);
        assert!(s22.dmg_base > s16.dmg_base * 2.5);
        assert!(s22.cd_rate > s12.cd_rate);

        // Tier 2 deals more damage and gives bosses more Break shields than Tier 0
        g.act(ReturnVillage);
        g.act(EnterWild);
        g.run.wave = 13;
        g.spawn_enemy_at(5, g.x + 4.0, g.y, true, false, true);
        let t0_shield = g.run.enemies.last().unwrap().shield_max;
        let t0_dmg = g.enemy_scaling().dmg_base;

        g.meta.threat_unlocked = 2;
        g.act(ReturnVillage);
        g.act(SetThreat(2));
        g.act(EnterWild);
        g.run.wave = 13;
        g.spawn_enemy_at(5, g.x + 4.0, g.y, true, false, true);
        let t2_shield = g.run.enemies.last().unwrap().shield_max;
        let t2_dmg = g.enemy_scaling().dmg_base;
        assert!(t2_shield > t0_shield);
        assert!(t2_dmg > t0_dmg * 1.4);

        // Relic chest right beneath player must not overwrite Victory on boss-kill frame
        g.run.enemies.clear();
        g.spawn_enemy_at(5, g.x + 3.0, g.y, true, false, true);
        g.run.enemies[0].hp = 0.0;
        g.spawn_drop(4, 0, g.x, g.y, 1);
        g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.run.status, RunStatus::Victory);
    }

    #[test]
    fn auto_cast_triggers_burst_and_smart_assist_switch() {
        let mut g = start_with_starter(0);
        g.meta.eggs[1] = 1;
        g.meta.eggs[3] = 1;
        g.act(HatchEgg(1));
        g.act(HatchEgg(3));
        g.act(EnterWild);
        g.run.enemies.clear();
        g.run.spawn_cd = 99.0;
        g.run.basic_cd = 99.0;
        g.spawn_enemy_at(0, g.x + 4.0, g.y, false, false, false);
        g.run.enemies[0].hp = 9999.0;
        g.run.enemies[0].max_hp = 9999.0;
        g.run.resonance = 100.0;
        g.run.assist_charge = [100.0; 6];
        g.run.switch_cd = 0.0;

        // Disabled by default -> no auto ultimate or auto switch
        assert!(!g.auto_cast);
        g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.run.resonance, 100.0);
        assert_eq!(g.active, 0);

        // Enable auto_cast -> fires Resonance Burst and Assist Switch with cooldown
        let msg = g.act(SetAutoCast(true));
        assert_eq!(msg, vec!["Auto Burst & Assist ON".to_string()]);
        g.tick(0.05, 0.0, 0.0, false);
        assert!(g.run.resonance < 50.0);
        assert_ne!(g.active, 0);
        assert!(g.run.tag_buff_t > 0.0);
        assert!(g.run.auto_assist_cd > 0.0);

        // Boss weakness preference: unbroken boss weak ONLY to Electric (kind 3)
        g.active = 0;
        g.run.switch_cd = 0.0;
        g.run.auto_assist_cd = 0.0;
        g.run.assist_charge = [100.0; 6];
        g.run.enemies.clear();
        g.spawn_enemy_at(5, g.x + 4.0, g.y, true, false, true);
        let b = g.run.enemies.last_mut().unwrap();
        b.hp = 9999.0;
        b.max_hp = 9999.0;
        b.shield = 12;
        b.break_t = 0.0;
        b.weak_mask = 1u8 << 3; // Electric (species 3)
        g.team[1].hp = g.team[1].max; // Water
        g.team[2].hp = g.team[2].max; // Electric
        g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.active, 2, "Auto assist should prefer bench spirit matching boss weakness");
        assert_eq!(g.run.assist_charge[2], 0.0);
    }

    #[test]
    fn expedition_boundaries_and_delivery() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        assert_eq!(g.hud().next_target, Some(("mini", 150.0)));
        g.run.elapsed = 39.0;
        g.run.status = RunStatus::Defeat;
        g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.run.elapsed, 39.0);
        assert_eq!(g.hud().report.unwrap().practice.unwrap()[0], 0);
        g.act(RestartRun);
        for wave in 1..=12 {
            g.run.elapsed = wave as f32 * 40.0 - 0.02;
            g.tick(0.05, 0.0, 0.0, false);
            if g.run.status.is_draft() {
                g.act(PickUpgrade(0));
            }
            assert_eq!(g.run.earned_practice.unwrap()[0], wave);
        }
        for (tier, unlock, first) in [(0, Some(1), true), (0, None, false),
                                      (1, Some(2), false), (2, None, false)] {
            if !first {
                g.act(ReturnVillage);
                g.act(SetThreat(tier));
                g.act(EnterWild);
                g.run.elapsed = 481.0;
                g.tick(0.05, 0.0, 0.0, false);
            }
            g.run.enemies.iter_mut().find(|e| e.boss).unwrap().hp = 0.0;
            g.cleanup_dead_enemies(&mut vec![]);
            g = Game::load(&g.save()).unwrap();
            let report = g.hud().report.unwrap();
            assert_eq!(report.first_crest, first);
            assert_eq!(report.unlocked, unlock);
            assert_eq!(report.cores[0], 1);
            if first {
                assert_eq!(g.quest(), 6);
                g.act(ContinueEndless);
                assert_eq!(g.hud().next_target, Some(("endless", g.run.next_boss_time)));
                g.run.elapsed = 520.0;
                g.tick(0.05, 0.0, 0.0, false);
                if g.run.status.is_draft() {
                    g.act(PickUpgrade(0));
                }
                g.run.invuln = 0.0;
                g.damage_player(99999.0);
                assert_eq!(g.run.status, RunStatus::Defeat);
                assert!(g.act(ContinueEndless).is_empty());
                assert_eq!(g.hud().report.unwrap().practice.unwrap()[0], 12);
                g.act(ReturnVillage);
                let shards = g.meta.shards;
                g.talk('P');
                g.talk('P');
                assert_eq!(g.meta.shards, shards + 60);
                assert_eq!(g.quest(), 7);
            }
        }
        assert_eq!(g.quest(), 8);
    }

    #[test]
    fn corrupt_and_roundtrip_save() {
        let mut g = start_with_starter(2);
        g.meta.eggs[7] = 2;
        g.meta.shards = 123;
        let saved = g.save();
        assert!(Game::load(&saved.replace("shards", "x")).is_none());
        let loaded = Game::load(&saved).unwrap();
        assert_eq!(loaded.meta.eggs[7], 2);
        assert_eq!(loaded.meta.shards, 123);
    }

    #[test]
    fn new_active_skills_and_evolutions() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        g.run.enemies.clear();
        g.run.spawn_cd = 99.0;
        g.run.basic_cd = 99.0;
        g.spawn_enemy_at(0, g.x + 3.0, g.y, false, false, false);
        g.run.enemies[0].hp = 9999.0;
        g.run.enemies[0].max_hp = 9999.0;

        // Skill 8: Solar Beam -> FxEvent kind 11 (Beam)
        g.run.active_skills = vec![SkillSlot { id: 8, level: 1, cd: 0.0, phase: 0.0 }];
        g.run.fx.clear();
        g.tick(0.05, 0.0, 0.0, false);
        assert!(g.run.fx.iter().any(|f| f.kind == 11));
        g.run.active_skills = vec![SkillSlot { id: 8, level: 6, cd: 0.0, phase: 0.0 }];
        g.run.fx.clear();
        g.tick(0.05, 0.0, 0.0, false);
        assert!(g.run.fx.iter().filter(|f| f.kind == 11).count() >= 4);

        // Skill 9: Crescent Cleave -> FxEvent kind 12 (CrescentSlash)
        g.run.active_skills = vec![SkillSlot { id: 9, level: 1, cd: 0.0, phase: 0.0 }];
        g.run.fx.clear();
        g.tick(0.05, 0.0, 0.0, false);
        assert!(g.run.fx.iter().any(|f| f.kind == 12));
        g.run.active_skills = vec![SkillSlot { id: 9, level: 6, cd: 0.0, phase: 0.0 }];
        g.run.fx.clear();
        g.tick(0.05, 0.0, 0.0, false);
        assert!(g.run.fx.iter().any(|f| f.kind == 12));

        // Skill 10: Homing Wisps -> Bullet style 6 with homing == true
        g.run.active_skills = vec![SkillSlot { id: 10, level: 1, cd: 0.0, phase: 0.0 }];
        g.run.bullets.clear();
        g.tick(0.05, 0.0, 0.0, false);
        assert!(g.run.bullets.iter().any(|b| b.style == 6 && b.homing));
        g.run.active_skills = vec![SkillSlot { id: 10, level: 6, cd: 0.0, phase: 0.0 }];
        g.run.bullets.clear();
        g.tick(0.05, 0.0, 0.0, false);
        assert!(g.run.bullets.iter().filter(|b| b.style == 6 && b.homing).count() >= 8);

        // Skill 11: Volt Turret -> Hazard kind 7
        g.run.active_skills = vec![SkillSlot { id: 11, level: 1, cd: 0.0, phase: 0.0 }];
        g.run.hazards.clear();
        g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.run.hazards.iter().filter(|h| h.kind == 7).count(), 1);
        g.run.active_skills = vec![SkillSlot { id: 11, level: 6, cd: 0.0, phase: 0.0 }];
        g.run.hazards.clear();
        g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.run.hazards.iter().filter(|h| h.kind == 7).count(), 2);
    }

    #[test]
    fn combo_finishers_and_hazards_work() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        g.run.spawn_cd = 99.0;
        g.run.active_skills.clear();

        // Verify 3-hit combo finisher triggers FxEvent for Dewfin (1), Briar (2), Craglet (4), Frostel (6), Luminel (7)
        for &(sp, expect_fx) in &[(1usize, 11u8), (2, 12), (4, 3), (6, 4), (7, 11)] {
            g.team[0].id = sp;
            g.run.basic_count = 2; // next shot is 3rd hit
            g.run.basic_cd = 0.0;
            g.run.fx.clear();
            g.run.enemies.clear();
            g.spawn_enemy_at(0, g.x + 2.5, g.y, false, false, false);
            g.tick(0.05, 0.0, 0.0, false);
            assert!(
                g.run.fx.iter().any(|f| f.kind == expect_fx),
                "Expected combo finisher fx {expect_fx} for species {sp}"
            );
        }

        // Verify Hazard kind 6 (Enemy beam telegraph) fires a beam when expiring
        g.run.basic_cd = 99.0;
        g.run.enemies.clear();
        g.run.hazards.clear();
        g.run.fx.clear();
        g.run.hazards.push(Hazard {
            source: MoveSource::default(),
            kind: 6,
            element: 3,
            x: g.x + 5.0,
            y: g.y,
            x2: g.x,
            y2: g.y,
            radius: 0.55,
            damage: 10.0,
            age: 0.0,
            duration: 0.08,
            tick_cd: 0.0,
            triggered: false,
            clear_bullets: false,
        });
        g.tick(0.05, 0.0, 0.0, false);
        g.tick(0.05, 0.0, 0.0, false);
        assert!(g.run.fx.iter().any(|f| f.kind == 11));

        // Verify Hazard kind 8 (Enemy mortar/frost-mine) bursts into radial bullets
        g.run.hazards.clear();
        g.run.bullets.clear();
        g.run.hazards.push(Hazard {
            source: MoveSource::default(),
            kind: 8,
            element: 6,
            x: g.x + 4.0,
            y: g.y,
            x2: 0.0,
            y2: 0.0,
            radius: 1.4,
            damage: 12.0,
            age: 0.0,
            duration: 0.08,
            tick_cd: 0.0,
            triggered: false,
            clear_bullets: false,
        });
        g.tick(0.05, 0.0, 0.0, false);
        g.tick(0.05, 0.0, 0.0, false);
        assert!(g.run.bullets.iter().any(|b| b.enemy));
    }

    #[test]
    fn boss_phase_three_spawns_cross_beams_and_mortars() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        g.run.spawn_cd = 99.0;
        g.run.basic_cd = 99.0;
        g.run.active_skills.clear();
        g.run.enemies.clear();
        g.run.hazards.clear();
        g.spawn_enemy_at(5, g.x + 4.0, g.y, false, false, true);
        g.run.enemies[0].attack_cd = 0.0;
        g.run.enemies[0].boss_phase = 2; // increments to 3 on attack_cd <= 0
        g.tick(0.05, 0.0, 0.0, false);
        assert!(g.run.hazards.iter().any(|h| h.kind == 6));
        assert!(g.run.hazards.iter().any(|h| h.kind == 8));
    }

    #[test]
    fn break_shield_weakness_assist_and_stun_bonus() {
        let mut g = start_with_starter(0);
        g.meta.roster[1].unlocked = true;
        g.meta.upgrades[5] = 1; // +1 max_squad
        g.meta.squad = vec![0, 1];
        g.act(EnterWild);
        g.run.enemies.clear();
        g.run.spawn_cd = 99.0;
        g.run.basic_cd = 99.0;
        g.run.active_skills.clear();

        g.spawn_enemy_at(4, g.x + 2.0, g.y, true, true, false);
        g.run.enemies[0].hp = 5000.0;
        g.run.enemies[0].max_hp = 5000.0;
        assert_eq!(g.run.enemies[0].shield, 8);
        let weak_mask = g.run.enemies[0].weak_mask;
        assert_ne!(weak_mask, 0);
        let weak_elem = (0..8usize).find(|k| (weak_mask & (1u8 << k)) != 0).unwrap();

        // Hit with weakness element strips 1 Break shield
        // Compare the same crit roll even as spawning consumes RNG.
        let hit_seed = g.seed;
        let hp_before_unbroken = g.run.enemies[0].hp;
        g.apply_enemy_damage(0, 20.0, weak_elem, false);
        let dmg_unbroken = hp_before_unbroken - g.run.enemies[0].hp;
        assert_eq!(g.run.enemies[0].shield, 7);

        // Assist Switch at 100% strips 2 Break shields
        g.run.assist_charge[1] = 100.0;
        g.run.switch_cd = 0.0;
        g.run.enemies[0].shield_icd = 0.0;
        g.switch_spirit(1);
        assert_eq!(g.run.assist_charge[1], 0.0);
        assert!(g.run.enemies[0].shield <= 5);
        assert_eq!(g.run.enemies[0].break_t, 0.0);

        // Place nearby enemy bullet, strip remaining shield -> BREAK! clears bullet & stuns
        g.run.bullets.push(Bullet {
            source: MoveSource::default(),
            uid: 999,
            enemy: true,
            style: 0,
            element: 0,
            x: g.x + 2.0,
            y: g.y,
            vx: -1.0,
            vy: 0.0,
            radius: 0.25,
            damage: 10.0,
            pierce: 0,
            age: 0.0,
            max_age: 4.0,
            boomerang: false,
            hit_uids: vec![],
            chill: false,
            burn: false,
            poison: false,
            knockback: 0.0,
            splash: 0.0,
            grazed: false,
            homing: false,
            accel: 0.0,
            curve: 0.0,
        });
        g.damage_break_shield(0, 8, true);
        assert!(g.run.enemies[0].break_t > 3.5);
        assert!(!g.run.bullets.iter().any(|b| b.enemy));

        let bx = g.run.enemies[0].x;
        let by = g.run.enemies[0].y;
        g.tick(0.05, 0.0, 0.0, false);
        assert!((g.run.enemies[0].x - bx).abs() < 1e-4 && (g.run.enemies[0].y - by).abs() < 1e-4);

        // Broken enemy takes boosted damage (x1.75)
        g.seed = hit_seed;
        let hp_before_broken = g.run.enemies[0].hp;
        g.apply_enemy_damage(0, 20.0, weak_elem, false);
        let dmg_broken = hp_before_broken - g.run.enemies[0].hp;
        assert!(dmg_broken > dmg_unbroken * 1.2);
    }

    #[test]
    fn squad_synergies_and_relic_effects() {
        let mut g = start_with_starter(0);
        for sp in [0usize, 1, 2, 3, 7] {
            g.meta.roster[sp].unlocked = true;
        }
        g.meta.upgrades[5] = 4; // up to 5 squad members
        g.meta.squad = vec![0, 1, 2, 3, 7];
        g.act(EnterWild);

        let syns = g.active_synergies();
        assert!(syns.contains(&0)); // Elemental Flux (3+)
        assert!(syns.contains(&5)); // Prismatic Harmony (5 distinct)
        assert_eq!(g.run.relics.len(), 1); // Starting relic from Prismatic Harmony
        assert!(g.run.shield_hp >= 20.0); // Aurora Sanctum starting shield

        // RelicDraft flow
        g.open_relic_draft();
        assert_eq!(g.run.status, RunStatus::RelicDraft);
        assert_eq!(g.run.relic_choices.len(), 3);
        let picked = g.run.relic_choices[0];
        g.pick_upgrade(0);
        assert_eq!(g.run.status, RunStatus::Fighting);
        assert!(g.run.relics.contains(&picked));

        // Relic 12: Basalt Bulwark (+25% ATK while shielded)
        g.run.relics = vec![12];
        g.run.shield_hp = 0.0;
        let base_atk = g.stats().dmg_mult;
        g.run.shield_hp = 20.0;
        let shielded_atk = g.stats().dmg_mult;
        assert!((shielded_atk / base_atk - 1.25).abs() < 0.02);

        // Relic 13: Hunter's Pact (+35% damage vs elite/boss)
        g.run.relics = vec![];
        g.run.enemies.clear();
        g.spawn_enemy_at(4, g.x + 2.0, g.y, true, false, false);
        g.run.enemies[0].hp = 5000.0;
        g.run.enemies[0].max_hp = 5000.0;
        g.run.enemies[0].weak_mask = 0;
        g.seed = 42;
        let hp1 = g.run.enemies[0].hp;
        g.apply_enemy_damage(0, 100.0, 4, false);
        let d_normal = hp1 - g.run.enemies[0].hp;
        g.run.relics = vec![13];
        g.seed = 42;
        let hp2 = g.run.enemies[0].hp;
        g.apply_enemy_damage(0, 100.0, 4, false);
        let d_hunter = hp2 - g.run.enemies[0].hp;
        assert!((d_hunter / d_normal - 1.35).abs() < 0.05);
    }

    #[test]
    fn shrine_treasure_and_eight_minute_boss_pacing() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        g.run.enemies.clear();
        g.run.spawn_cd = 99.0;
        g.run.elite_cd = 99.0;
        g.run.event_cd = 99.0;

        // Mini-Boss I @ 150s
        g.run.elapsed = 151.0;
        g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.run.mini_boss_count, 1);
        assert!(g.run.enemies.iter().any(|e| e.mini_boss));

        // Mini-Boss II @ 330s
        g.run.elapsed = 331.0;
        g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.run.mini_boss_count, 2);

        // Final Boss @ 480s
        g.run.elapsed = 481.0;
        g.tick(0.05, 0.0, 0.0, false);
        assert!(g.run.enemies.iter().any(|e| e.boss));

        // Elemental Shrine charging opens RelicDraft
        g.run.shrine_active = true;
        g.run.shrine_x = g.x;
        g.run.shrine_y = g.y;
        g.run.shrine_prog = 0.99;
        g.tick(0.05, 0.0, 0.0, false);
        assert!(!g.run.shrine_active);
        assert_eq!(g.run.status, RunStatus::RelicDraft);
        g.run.status = RunStatus::Fighting;
        g.run.relic_choices.clear();

        // Killed Treasure Wisp drops Relic Chest (kind 4)
        g.run.drops.clear();
        g.run.enemies.clear();
        g.spawn_treasure_wisp();
        assert!(g.run.enemies.iter().any(|e| e.treasure));
        g.run.enemies[0].hp = 0.0;
        g.cleanup_dead_enemies(&mut vec![]);
        assert!(g.run.drops.iter().any(|d| d.kind == 4));

        // Escaped Treasure Wisp grants no Relic Chest or kill count
        g.run.drops.clear();
        let kills_before = g.run.kills;
        g.spawn_treasure_wisp();
        g.run.enemies[0].state_t = 0.01;
        g.tick(0.05, 0.0, 0.0, false);
        assert!(!g.run.enemies.iter().any(|e| e.treasure));
        assert!(!g.run.drops.iter().any(|d| d.kind == 4));
        assert_eq!(g.run.kills, kills_before);
    }

    #[test]
    fn expanded_skills_passives_relic_sets_cursed_and_skip() {
        let mut g = start_with_starter(0);
        g.meta.shards = 1200;
        g.act(BuyMeta(8)); // Treasure Compass
        g.act(BuyMeta(9)); // Astral Reforge
        assert_eq!(g.meta.upgrades[8], 1);
        assert_eq!(g.meta.upgrades[9], 1);
        g.act(EnterWild);
        assert!(g.run.resonance >= 10.0);
        assert_eq!(g.run.rerolls_left, 1);

        // Refund returns shards for new upgrades 8 & 9 too
        g.act(ReturnVillage);
        let before_ref = g.meta.shards;
        g.act(RefundMeta);
        assert_eq!(g.meta.upgrades[8], 0);
        assert_eq!(g.meta.upgrades[9], 0);
        assert_eq!(g.meta.shards, before_ref + 95);

        // Exercise all 6 new active skills (12..17) including Crystal Aegis orbs
        g.act(EnterWild);
        g.run.enemies.clear();
        g.spawn_enemy_at(4, g.x + 2.0, g.y, false, false, false);
        g.run.enemies[0].hp = 5000.0;
        g.run.enemies[0].max_hp = 5000.0;
        g.run.active_skills = (12..18)
            .map(|id| SkillSlot { id, level: 3, cd: 0.01, phase: 0.0 })
            .collect();
        for _ in 0..20 {
            g.tick(0.05, 0.0, 0.0, false);
        }
        assert!(g.run.crystal_orbs >= 2);
        assert!(!g.run.hazards.is_empty());

        // New passives 8..11 mutate stats cleanly
        g.run.passive_skills = (8..12).map(|id| PassiveSlot { id, level: 3 }).collect();
        let st = g.stats();
        assert!(st.reaction_mult > 1.5);
        assert!(st.break_dmg_mult > 1.4);
        assert!(st.extra_break_shred >= 1);
        assert!(st.dash_pulse_lv >= 3.0);

        // Tier-1 relic draft guarantees at least one Rare or Legendary
        g.open_relic_draft_tier(1);
        assert_eq!(g.run.status, RunStatus::RelicDraft);
        assert_eq!(g.run.relic_choices.len(), 3);
        assert!(g.run.relic_choices.iter().any(|&rid| {
            matches!(data().relics[rid].rarity.as_str(), "rare" | "legendary")
        }));

        // SkipRelic heals 15% and grants +10 Shards
        g.team[0].hp = (g.team[0].max / 2).max(1);
        let hp_before = g.team[0].hp;
        let shards_before = g.meta.shards;
        let skip_msg = g.act(SkipRelic);
        assert_eq!(g.run.status, RunStatus::Fighting);
        assert!(g.team[0].hp > hp_before);
        assert_eq!(g.meta.shards, shards_before + 10);
        assert!(skip_msg[0].contains("Skipped Relic"));

        // Cursed downsides & Relic Set bonuses (Bastion 2pc cap +105, Bloodfire -20% max HP, Frenzy +15% enemy bullet spd)
        g.run.relics = vec![8, 12, 16, 21]; // 4 Iron Bastion relics
        assert_eq!(g.relic_tag_counts()[2], 4);
        assert_eq!(g.max_shield_cap(), 105.0);

        let base_hp = g.stats().max_hp_mult;
        let base_atk = g.stats().dmg_mult;
        g.run.relics.push(29); // Bloodfire Pact
        assert!(g.stats().max_hp_mult < base_hp);
        assert!(g.stats().dmg_mult > base_atk * 1.4);

        g.run.relics.push(33); // Frenzy Grimoire
        assert!((g.stats().enemy_bullet_spd_mult - 1.15).abs() < 0.001);
        assert!(g.hud().relic_tag_counts[2] == 4);
    }
}
