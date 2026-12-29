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
pub struct Map {
    pub name: String,
    pub rows: Vec<String>,
    pub ports: Vec<[usize; 5]>,
}
impl Map {
    pub fn tile(&self, x: usize, y: usize) -> char {
        self.rows
            .get(y)
            .and_then(|s| s.as_bytes().get(x))
            .copied()
            .unwrap_or(b'#') as char
    }
}
pub type Skill = (String, usize, i32, u32, i32, i32, String);
#[derive(Deserialize)]
pub struct Registry {
    pub species: Vec<Species>,
    pub moves: Vec<Skill>,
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

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(target_arch = "wasm32", derive(tsify_next::Tsify))]
pub struct Mon {
    pub id: usize,
    pub uid: u32,
    pub level: i32,
    pub xp: i32,
    pub hp: i32,
    pub max: i32,
    pub skills: Vec<usize>,
    pub pp: Vec<i32>,
    pub status: String,
    pub shiny: bool,
    pub origin: usize,
}
impl Mon {
    fn new(id: usize, level: i32, uid: u32, origin: usize) -> Self {
        let s = &data().species[id];
        let max = s.stats[0] + level * 3;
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
        }
    }
    fn count(l: i32) -> usize {
        2 + (l >= 4) as usize + (l >= 6) as usize
    }
    fn name(&self) -> &'static str {
        &data().species[self.id].name
    }
    fn heal(&mut self) {
        self.hp = self.max;
        self.status.clear();
        for (i, &id) in self.skills.iter().enumerate() {
            self.pp[i] = data().moves[id].4
        }
    }
    fn gain(&mut self, events: &mut Vec<String>) {
        self.xp += 15;
        if self.xp >= self.level * 5 && self.level < 99 {
            self.xp -= self.level * 5;
            self.level += 1;
            self.max += 3;
            self.hp += 3;
            events.push(format!("{} reached level {}!", self.name(), self.level));
            if [4, 6].contains(&self.level) {
                let k = data().species[self.id].moves[Self::count(self.level) - 1];
                if self.skills.len() < 4 {
                    self.skills.push(k);
                    self.pp.push(data().moves[k].4);
                    events.push(format!("Learned {}!", data().moves[k].0))
                }
            }
        }
    }
}
#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[cfg_attr(target_arch = "wasm32", derive(tsify_next::Tsify))]
pub struct Game {
    pub map: usize,
    pub x: usize,
    pub y: usize,
    pub face: usize,
    pub minutes: u32,
    pub seed: u32,
    pub team: Vec<Mon>,
    pub bag: [u32; 6],
    pub seen: [u8; 6],
    pub foe: Option<Mon>,
    pub trainer: bool,
    pub won: bool,
    pub done: bool,
    pub resonance: u8,
    pub serial: u32,
}
#[derive(Serialize, Deserialize, Debug, Copy, Clone)]
#[cfg_attr(
    target_arch = "wasm32",
    derive(tsify_next::Tsify),
    tsify(from_wasm_abi)
)]
pub enum Command {
    Step(usize),
    Talk,
    Choose(usize),
    Move(usize),
    Boost(usize),
    Switch(usize),
    Item(usize),
    Run,
    Clock(u32),
}
pub const DIR: [(isize, isize); 4] = [(0, 1), (-1, 0), (1, 0), (0, -1)];
fn roll(seed: &mut u32, n: u32) -> u32 {
    *seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
    (*seed >> 8) % n
}
impl Default for Game {
    fn default() -> Self {
        Self {
            map: 0,
            x: 9,
            y: 8,
            face: 0,
            minutes: 540,
            seed: 77,
            team: vec![],
            bag: [8, 2, 5, 3, 1, 0],
            seen: [0; 6],
            foe: None,
            trainer: false,
            won: false,
            done: false,
            resonance: 0,
            serial: 0,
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
    fn near(&self, c: char) -> bool {
        DIR.iter().any(|&(a, b)| {
            data().maps[self.map].tile(self.x.wrapping_add_signed(a), self.y.wrapping_add_signed(b))
                == c
        })
    }
    fn rest(&mut self) {
        for m in &mut self.team {
            m.heal()
        }
        self.bag[0] = self.bag[0].max(8);
        self.bag[2] = self.bag[2].max(5)
    }
    pub fn encounter(&mut self, id: usize, level: i32, trainer: bool) -> String {
        self.serial += 1;
        self.foe = Some(Mon::new(id, level, self.serial, self.map));
        self.seen[id] = self.seen[id].max(1);
        self.trainer = trainer;
        self.resonance = 0;
        format!(
            "{} {}!",
            if trainer { "Rowan sent out" } else { "Wild" },
            data().species[id].name
        )
    }
    pub fn act(&mut self, c: Command) -> Vec<String> {
        self.act_with_cues(c, &mut Vec::new())
    }
    pub fn act_with_cues(&mut self, c: Command, cues: &mut Vec<Strike>) -> Vec<String> {
        cues.clear();
        use Command::*;
        if self.foe.is_some() {
            return self.turn(c, cues);
        }
        let db = data();
        let msg = match c {
            Clock(t) => {
                self.minutes = t % 1440;
                return vec![];
            }
            Step(d) if d < 4 => {
                self.face = d;
                let (a, b) = DIR[d];
                let x = self.x.wrapping_add_signed(a);
                let y = self.y.wrapping_add_signed(b);
                let m = &db.maps[self.map];
                let tile = m.tile(x, y);
                if let Some(&[_, _, map, x, y]) = m.ports.iter().find(|p| p[0] == x && p[1] == y) {
                    if map == 2 && self.team.is_empty() {
                        return vec!["Visit the lab first.".into()];
                    }
                    self.map = map;
                    self.x = x;
                    self.y = y;
                    return vec![db.maps[map].name.clone()];
                }
                if tile == 'W' {
                    return vec![self.encounter(5, 3, false)];
                }
                if "MNPR".contains(tile) {
                    return self.talk(tile);
                }
                if !"=g.s".contains(tile) {
                    return vec![];
                }
                self.x = x;
                self.y = y;
                self.minutes = (self.minutes + 3) % 1440;
                if self.map == 2 && !self.won && x == 16 && y <= 6 && y >= 4 {
                    return self.talk('R');
                }
                if tile == 'g' && roll(&mut self.seed, 100) < 30 {
                    let id = if roll(&mut self.seed, 3) == 0 {
                        4
                    } else if (360..1080).contains(&self.minutes) {
                        3
                    } else {
                        5
                    };
                    let level = 2 + roll(&mut self.seed, 3) as i32;
                    return vec![self.encounter(id, level, false)];
                }
                return vec![];
            }
            Talk => {
                for t in "PMNRW".chars() {
                    if self.near(t) {
                        return self.talk(t);
                    }
                }
                if self.near('L') {
                    return self.act(Step(3));
                }
                db.quests[self.quest()].clone()
            }
            Choose(i) if i < 3 && self.team.is_empty() && self.near('P') => {
                self.serial += 1;
                self.team.push(Mon::new(i, 3, self.serial, 1));
                self.seen[i] = 2;
                format!(
                    "{} joined you! Leave through the south door.",
                    db.species[i].name
                )
            }
            Switch(i) if i < self.team.len() && self.team[i].hp > 0 => {
                self.team.swap(0, i);
                format!("{} leads the party.", self.team[0].name())
            }
            Item(i) if !self.team.is_empty() => {
                self.use_item(i).unwrap_or("Cannot use that now.").into()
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
                    self.bag[5] += 1;
                    "First Light complete! You earned a Star scroll. The valley is yours to explore.".into()
                } else {
                    "Professor Aster · Spirits rested, orbs and tonics refilled.".into()
                }
            }
            'W' => self.encounter(5, 3, false),
            'R' if !self.won => {
                if self.team.len() < 2 {
                    "Rowan · Catch a wild spirit first, then face me!".into()
                } else {
                    self.encounter(4, 6, true)
                }
            }
            _ => data().dialogue[&t].clone(),
        };
        vec![s]
    }
    fn use_item(&mut self, i: usize) -> Option<&'static str> {
        if self.bag.get(i).copied().unwrap_or(0) == 0 {
            return None;
        }
        let m = &mut self.team[0];
        let msg = match i {
            2 | 4 if m.hp < m.max => {
                m.hp = if i == 2 {
                    (m.hp + 25).min(m.max)
                } else {
                    m.max
                };
                "Restored health."
            }
            3 if !m.status.is_empty() => {
                m.status.clear();
                "Condition cured."
            }
            5 if self.foe.is_none() && !m.skills.contains(&19) => {
                if m.skills.len() == 4 {
                    m.skills.remove(1);
                    m.pp.remove(1);
                }
                m.skills.push(19);
                m.pp.push(data().moves[19].4);
                "Learned Starfall!"
            }
            _ => return None,
        };
        self.bag[i] -= 1;
        Some(msg)
    }
}
mod battle;
pub use battle::Strike;
mod save;
#[cfg(test)]
mod tests {
    use super::*;
    use Command::*;
    fn start() -> Game {
        let mut g = Game::default();
        g.act(Step(1));
        g.act(Step(2));
        for _ in 0..7 {
            g.act(Step(3));
        }
        assert_eq!(g.act(Talk), ["Choose"]);
        g.act(Choose(0));
        g.act(Choose(2));
        assert_eq!(g.team.len(), 1);
        for _ in 0..3 {
            g.act(Step(0));
        }
        assert_eq!(g.map, 0);
        for _ in 0..4 {
            g.act(Step(0));
        }
        for _ in 0..11 {
            g.act(Step(2));
        }
        assert_eq!(g.map, 2);
        g
    }
    #[test]
    fn replay() {
        let mut g = start();
        g.encounter(5, 3, false);
        let mut h = Game::load(&g.save()).unwrap();
        for c in [Move(0), Item(2), Run] {
            assert_eq!(g.act(c), h.act(c));
            assert_eq!(g, h)
        }
    }
    #[test]
    fn corrupt() {
        let mut g = start();
        assert!(Game::load(&g.save().replace("level", "x")).is_none());
        g.team[0].skills[0] = 500;
        assert!(Game::load(&g.save()).is_none());
    }
    #[test]
    fn crest() {
        let mut g = start();
        g.encounter(5, 3, false);
        g.foe.as_mut().unwrap().hp = 1;
        g.act(Item(1));
        assert_eq!(g.team.len(), 2);
        assert_eq!(g.team[0].skills.len(), 3);
        g.act(Switch(1));
        assert_eq!(g.team[0].id, 5);
        for _ in 0..12 {
            g.act(Step(2));
        }
        for _ in 0..2 {
            g.act(Step(3));
        }
        for _ in 0..3 {
            g.act(Step(2));
        }
        assert!(g.trainer);
        g.act(Run);
        assert!(g.foe.is_some());
        g.foe.as_mut().unwrap().hp = 1;
        g.act(Move(1));
        assert!(g.won);
        g.map = 1;
        g.x = 5;
        g.y = 4;
        g.act(Talk);
        assert!(g.done);
        assert_eq!(g.team[0].hp, g.team[0].max);
    }
    #[test]
    fn defeat() {
        let mut g = start();
        g.encounter(3, 7, false);
        g.team[0].hp = 1;
        g.act(Move(0));
        assert_eq!(g.map, 1);
        assert!(g.foe.is_none());
    }
    #[test]
    fn blocked() {
        let mut g = Game::default();
        for _ in 0..20 {
            g.act(Step(2));
        }
        assert_eq!(g.x, 19);
        assert_eq!(g.map, 0);
        g.act(Step(0));
        assert_eq!(g.y, 8);
    }
    #[test]
    fn journey_using_only_player_commands() {
        // Fixed inputs, no HP, inventory or position overrides.
        let mut g = Game::default();
        let walk = |g: &mut Game, d, n| {
            for _ in 0..n {
                g.act(Step(d));
            }
        };
        walk(&mut g, 3, 7);
        g.act(Choose(1));
        walk(&mut g, 0, 7);
        walk(&mut g, 2, 12);
        walk(&mut g, 3, 5);
        walk(&mut g, 2, 2);
        assert!(g.foe.is_some());
        g.act(Item(1));
        if g.foe.is_some() {
            g.act(Item(1));
        }
        assert_eq!(g.team.len(), 2);
        walk(&mut g, 1, 1);
        walk(&mut g, 0, 5);
        walk(&mut g, 2, 11);
        walk(&mut g, 3, 2);
        walk(&mut g, 2, 3);
        assert!(g.trainer);
        for _ in 0..12 {
            if g.foe.is_none() {
                break;
            }
            g.act(Move(0));
        }
        assert!(g.won);
        walk(&mut g, 1, 3);
        walk(&mut g, 0, 2);
        walk(&mut g, 1, 23);
        walk(&mut g, 3, 7);
        g.act(Talk);
        assert!(g.done);
        assert_eq!(Game::load(&g.save()), Some(g));
    }
    #[test]
    fn unavailable_actions_are_free() {
        let mut g = start();
        g.encounter(4, 6, true);
        let original = g.clone();
        for cmd in [
            Item(0),
            Item(6),
            Switch(7),
            Move(99),
            Boost(0),
            Run,
            Talk,
            Clock(9),
        ] {
            g.act(cmd);
            assert_eq!(original, g);
        }
    }
}
