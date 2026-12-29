use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::sync::OnceLock;

#[derive(Deserialize)]
pub struct Species {
    pub name: String,
    pub kind: usize,
    pub stats: [i32; 6],
    pub moves: [usize; 4],
    pub rate: u32,
}

#[derive(Deserialize)]
pub struct ActiveSkillDef {
    pub id: usize,
    pub name: String,
    pub kind: usize,
    pub cooldown: f32,
    pub power: f32,
    pub desc: String,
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
pub struct Registry {
    pub species: Vec<Species>,
    pub moves: Vec<Skill>,
    pub active_skills: Vec<ActiveSkillDef>,
    pub passive_skills: Vec<PassiveSkillDef>,
    pub maps: Vec<Map>,
    pub chart: Vec<Vec<f32>>,
    pub types: Vec<String>,
    pub items: Vec<[String; 2]>,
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
}

impl Mon {
    pub fn expected_max(id: usize, level: i32, stars: u8) -> i32 {
        let base = data().species[id].stats[0];
        let mult = 1.0 + 0.15 * (stars.saturating_sub(1)) as f32;
        (((base + level * 3) as f32) * mult).round() as i32
    }

    pub fn new(id: usize, level: i32, uid: u32, origin: usize) -> Self {
        let s = &data().species[id];
        let max = Self::expected_max(id, level, 1);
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
        }
    }

    fn count(l: i32) -> usize {
        2 + (l >= 4) as usize + (l >= 6) as usize
    }

    pub fn name(&self) -> &'static str {
        &data().species[self.id].name
    }

    pub fn heal(&mut self) {
        self.max = Self::expected_max(self.id, self.level, self.stars);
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
            self.max = Self::expected_max(self.id, self.level, self.stars);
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
#[cfg_attr(target_arch = "wasm32", derive(tsify_next::Tsify))]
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
    pub seen: [u8; 6],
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
    pub run: SurvivorRun,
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
    EnterWild,
    ReturnVillage,
    RestartRun,
    ContinueEndless,
    Clock(u32),
}

impl Default for Game {
    fn default() -> Self {
        Self {
            map: 0,
            x: 9.0,
            y: 8.0,
            face: 0,
            minutes: 540.0,
            seed: 77,
            team: vec![],
            active: 0,
            seen: [0; 6],
            won: false,
            done: false,
            serial: 0,
            best_time: 0.0,
            total_kills: 0,
            eggs_hatched: 0,
            run: SurvivorRun::default(),
        }
    }
}

impl Game {
    pub fn quest(&self) -> usize {
        if self.team.is_empty() {
            return (self.map == 1) as usize;
        }
        if self.done {
            return 6;
        }
        if self.won {
            return 5;
        }
        if self.team.len() > 1 {
            return 4;
        }
        if self.map == 2 {
            3
        } else {
            2
        }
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
                self.serial += 1;
                self.team.push(Mon::new(i, 3, self.serial, self.map));
                self.active = 0;
                self.seen[i] = 2;
                format!(
                    "{} joined you! Head east into Breeze Trail.",
                    db.species[i].name
                )
            }
            Switch(i) if i < self.team.len() && self.team[i].hp > 0 => {
                return self.switch_spirit(i);
            }
            CycleSpirit => {
                return self.cycle_spirit();
            }
            PickUpgrade(i) => {
                return self.pick_upgrade(i);
            }
            EnterWild => {
                if self.team.is_empty() {
                    return vec!["Choose".into()];
                }
                self.enter_wild();
                return vec![db.maps[2].name.clone()];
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
                return vec![db.maps[2].name.clone()];
            }
            ContinueEndless => {
                if self.map == 2 && self.run.status == RunStatus::Victory {
                    self.run.status = RunStatus::Fighting;
                    self.run.invuln = self.run.invuln.max(1.2);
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
                    "First Light complete! The valley is yours for endless survival.".into()
                } else {
                    "Professor Aster · All spirits restored! Head east whenever you are ready."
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

mod save;
mod survivor;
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
        // Walk east along village road y=8 toward portal
        for _ in 0..80 {
            g.tick(0.05, 1.0, 0.0, false);
        }
        // Without a starter, player is blocked before the wild portal and prompted to choose.
        assert_eq!(g.map, 0);
        assert!(g.x < 19.6);

        // Give starter and enter lab/wild
        g.act(Choose(0));
        // Walk north toward solid building wall at (9,3) -> enters Ember Lab
        g.x = 9.0;
        g.y = 5.5;
        for _ in 0..40 {
            g.tick(0.05, 0.0, -1.0, false);
            if g.map == 1 {
                break;
            }
        }
        assert_eq!(g.map, 1);
        // Move diagonally against wall in lab — must stay finite & inside bounds
        for _ in 0..40 {
            g.tick(0.05, -1.0, -1.0, false);
        }
        assert!(g.x.is_finite() && g.y.is_finite());
        assert!(g.x >= 0.5 && g.y >= 0.5);
    }

    #[test]
    fn wild_auto_attack_kills_and_type_bonus() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        assert_eq!(g.map, 2);
        assert_eq!(g.run.status, RunStatus::Fighting);
        assert_eq!(g.run.active_skills.len(), 1);

        // Clear opening trio to isolate single-target type effectiveness kill
        g.run.enemies.clear();
        g.spawn_enemy_at(2, g.x + 3.0, g.y, false, false);
        assert_eq!(g.run.enemies.len(), 1);
        for _ in 0..80 {
            g.tick(0.05, 0.0, 0.0, false);
            if g.run.kills > 0 {
                break;
            }
        }
        assert!(g.run.kills >= 1);
        assert!(!g.run.drops.is_empty());
    }

    #[test]
    fn enemy_melee_and_danmaku_damage_with_iframes() {
        let mut g = start_with_starter(1);
        g.act(EnterWild);
        g.run.enemies.clear();
        g.run.invuln = 0.0;
        let max_hp = g.team[0].hp;

        // Craglet melee bruiser triggers windup slam warning (kind 2)
        g.spawn_enemy_at(4, g.x + 1.4, g.y, false, false);
        g.run.enemies[0].hp = 500.0;
        g.run.enemies[0].max_hp = 500.0;
        g.run.enemies[0].attack_cd = 0.05;
        let mut saw_slam = false;
        for _ in 0..35 {
            g.tick(0.05, 0.0, 0.0, false);
            if g.run.hazards.iter().any(|h| h.kind == 2) {
                saw_slam = true;
            }
        }
        assert!(saw_slam, "Expected melee slam telegraph hazard");
        assert!(g.team[0].hp < max_hp || g.run.invuln > 0.0);

        // Clear and test Zipkit aimed danmaku
        g.run.enemies.clear();
        g.run.hazards.clear();
        g.run.bullets.clear();
        g.run.invuln = 0.0;
        g.spawn_enemy_at(3, g.x + 5.5, g.y, false, false);
        g.run.enemies[0].hp = 500.0;
        g.run.enemies[0].max_hp = 500.0;
        g.run.enemies[0].attack_cd = 0.05;
        let mut saw_enemy_bullet = false;
        for _ in 0..60 {
            g.tick(0.05, 0.0, 0.0, false);
            if g.run.bullets.iter().any(|b| b.enemy) {
                saw_enemy_bullet = true;
                break;
            }
        }
        assert!(saw_enemy_bullet, "Expected enemy danmaku projectiles");

        // Invulnerability blocks repeat damage
        g.run.invuln = 1.0;
        let hp_before = g.team[0].hp;
        g.damage_player(50.0);
        assert_eq!(g.team[0].hp, hp_before);
    }

    #[test]
    fn egg_drop_hatch_switch_and_resonance() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        // Place a Zipkit egg on player and collect it
        g.spawn_drop(1, 3, g.x, g.y, 0);
        let msgs = g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.team.len(), 2);
        assert_eq!(g.team[1].id, 3);
        assert_eq!(g.eggs_hatched, 1);
        assert!(msgs.iter().any(|m| m.contains("Egg hatched")));

        // Switch to the hatched spirit
        let sw = g.act(Switch(1));
        assert_eq!(g.active, 1);
        assert!(g.run.invuln > 0.0);
        assert!(sw.iter().any(|m| m.contains("Go, Zipkit!")));

        // Duplicate egg upgrades star rank
        g.spawn_drop(1, 3, g.x, g.y, 0);
        let res = g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.team[1].stars, 2);
        assert!(res.iter().any(|m| m.contains("resonated")));
    }

    #[test]
    fn level_up_draft_active_and_passive() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        let need = g.xp_next();
        g.run.run_xp = need;
        g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.run.status, RunStatus::LevelUp);
        assert_eq!(g.run.level_choices.len(), 3);
        assert!(g
            .run
            .level_choices
            .iter()
            .any(|c| c.kind == UpgradeKind::Active));
        assert!(g
            .run
            .level_choices
            .iter()
            .any(|c| c.kind == UpgradeKind::Passive));

        let passive_idx = g
            .run
            .level_choices
            .iter()
            .position(|c| c.kind == UpgradeKind::Passive)
            .unwrap();
        let pid = g.run.level_choices[passive_idx].id;
        g.act(PickUpgrade(passive_idx));
        assert_eq!(g.run.status, RunStatus::Fighting);
        assert!(g.run.passive_skills.iter().any(|p| p.id == pid));

        // Grant another level and pick an active skill
        g.run.run_xp = g.xp_next();
        g.tick(0.05, 0.0, 0.0, false);
        let active_idx = g
            .run
            .level_choices
            .iter()
            .position(|c| c.kind == UpgradeKind::Active)
            .unwrap();
        g.act(PickUpgrade(active_idx));
        assert_eq!(g.run.status, RunStatus::Fighting);
        // Active skill executes on tick without panic
        g.spawn_enemy_at(4, g.x + 2.5, g.y, false, false);
        for _ in 0..40 {
            g.tick(0.05, 0.0, 0.0, false);
        }
    }

    #[test]
    fn boss_victory_endless_and_defeat() {
        let mut g = start_with_starter(0);
        g.act(EnterWild);
        g.run.elapsed = 146.0;
        g.tick(0.05, 0.0, 0.0, false);
        assert!(g.run.enemies.iter().any(|e| e.boss));

        // Kill boss
        let b = g.run.enemies.iter_mut().find(|e| e.boss).unwrap();
        b.hp = 0.5;
        g.tick(0.05, 0.0, 0.0, false);
        // Fire Flame Orbit or apply direct kill helper
        if g.run.status == RunStatus::Fighting {
            if let Some(idx) = g.run.enemies.iter().position(|e| e.boss) {
                g.run.enemies[idx].hp = 0.0;
                g.cleanup_dead_enemies(&mut vec![]);
            }
        }
        assert!(g.won);
        assert_eq!(g.run.status, RunStatus::Victory);

        // Continue endless mode
        g.act(ContinueEndless);
        assert_eq!(g.run.status, RunStatus::Fighting);

        // Test defeat with no remaining living spirits
        g.run.invuln = 0.0;
        g.damage_player(9999.0);
        assert_eq!(g.run.status, RunStatus::Defeat);
        assert_eq!(g.team[0].hp, 0);

        // Return village / restart heals
        g.act(RestartRun);
        assert_eq!(g.run.status, RunStatus::Fighting);
        assert_eq!(g.team[0].hp, g.team[0].max);
    }

    #[test]
    fn corrupt_and_roundtrip_save() {
        let mut g = start_with_starter(2);
        g.act(EnterWild);
        g.spawn_drop(1, 3, g.x, g.y, 0);
        g.tick(0.05, 0.0, 0.0, false);
        let saved = g.save();
        assert!(Game::load(&saved.replace("level", "x")).is_none());
        let loaded = Game::load(&saved).unwrap();
        assert_eq!(loaded.team.len(), 2);
        assert_eq!(loaded.map, 2);
        assert_eq!(loaded.run.run_level, g.run.run_level);
    }
}
