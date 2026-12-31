//! Terrain tactical synergies and diverse dynamic Points of Interest (POIs)
//! built on top of the existing `maps[2]` (Breeze Trail) tile layout.
use super::*;

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Default)]
pub struct TerrainState {
    #[serde(default)]
    pub shore_active: bool,
    #[serde(default)]
    pub shore_cd: f32,
    #[serde(default)]
    pub ambush_t: f32,
    #[serde(default)]
    pub ambush_cd: f32,
    #[serde(default)]
    pub lantern_active: bool,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Default)]
pub struct TerrainBuffView {
    #[serde(default)]
    pub shore: bool,
    #[serde(default)]
    pub ambush_t: f32,
    #[serde(default)]
    pub lantern: bool,
}

#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub enum PoiKind {
    ShardCluster,
    CursedObelisk,
    BountyTarget,
    PactShrine,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct ActivePoi {
    pub kind: PoiKind,
    pub x: f32,
    pub y: f32,
    #[serde(default)]
    pub hp: f32,
    #[serde(default)]
    pub max_hp: f32,
    #[serde(default)]
    pub progress: f32,
    #[serde(default)]
    pub timer: f32,
    #[serde(default)]
    pub max_timer: f32,
    #[serde(default)]
    pub species: Option<usize>,
    #[serde(default)]
    pub target_uid: Option<u32>,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct PoiView {
    pub kind: String,
    pub x: f32,
    pub y: f32,
    #[serde(default)]
    pub progress: f32,
    #[serde(default)]
    pub hp: f32,
    #[serde(default)]
    pub max_hp: f32,
    #[serde(default)]
    pub species: Option<usize>,
    #[serde(default)]
    pub timer: f32,
    #[serde(default)]
    pub elem: usize,
}

pub const EXTRACTION_INTERVAL: f32 = 120.0;
pub const EXTRACTION_WINDOW: f32 = 40.0;
pub const EXTRACTION_RADIUS: f32 = 2.4;
pub const EXTRACTION_CHARGE_TIME: f32 = 3.0;
pub const EXTRACTION_MULT_START: f32 = 1.25;
pub const EXTRACTION_MULT_STEP: f32 = 0.25;
pub const EXTRACTION_MULT_MAX: f32 = 2.50;

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct ExtractionBeacon {
    pub x: f32,
    pub y: f32,
    pub timer: f32,
    pub max_timer: f32,
    #[serde(default)]
    pub progress: f32,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct ExtractionView {
    pub x: f32,
    pub y: f32,
    pub timer: f32,
    pub max_timer: f32,
    #[serde(default)]
    pub progress: f32,
    pub mult: f32,
    #[serde(default)]
    pub bonus_preview: u32,
}

const SHARD_HIT_SENTINEL: u32 = u32::MAX - 1;

fn near_tile_within(map: &Map, x: f32, y: f32, target: char, max_r: f32) -> bool {
    let min_x = (x - max_r).floor() as isize;
    let max_x = (x + max_r).ceil() as isize;
    let min_y = (y - max_r).floor() as isize;
    let max_y = (y + max_r).ceil() as isize;
    for ty in min_y..=max_y {
        for tx in min_x..=max_x {
            if map.tile(tx, ty) == target && (x - tx as f32).hypot(y - ty as f32) <= max_r {
                return true;
            }
        }
    }
    false
}

impl Game {
    pub(crate) fn activate_endless_extraction(&mut self) {
        self.run.endless_start_shards = self.run.earned_shards;
        self.run.extraction_mult = EXTRACTION_MULT_START;
        self.run.extraction_cd = EXTRACTION_INTERVAL;
        self.run.extraction = None;
        self.run.extracted = false;
        self.run.extraction_bonus_shards = 0;
    }

    pub(super) fn bump_extraction_mult(&mut self) {
        let next = self.run.extraction_mult + EXTRACTION_MULT_STEP;
        let snapped = (next * 4.0).round() / 4.0;
        self.run.extraction_mult = snapped.clamp(EXTRACTION_MULT_START, EXTRACTION_MULT_MAX);
    }

    fn extraction_bonus_amount(&self) -> u32 {
        let endless_shards = self
            .run
            .earned_shards
            .saturating_sub(self.run.endless_start_shards);
        ((endless_shards as f32) * (self.run.extraction_mult - 1.0).max(0.0)).round() as u32
    }

    pub fn spawn_extraction_beacon(&mut self, events: &mut Vec<String>) {
        if !self.run.endless
            || self.run.status != RunStatus::Fighting
            || self.run.extraction.is_some()
        {
            return;
        }
        let (bx, by) = self
            .open_point_range(14.0, 18.0)
            .unwrap_or((self.x, self.y));
        self.run.extraction = Some(ExtractionBeacon {
            x: bx,
            y: by,
            timer: EXTRACTION_WINDOW,
            max_timer: EXTRACTION_WINDOW,
            progress: 0.0,
        });
        self.run.extraction_cd = EXTRACTION_INTERVAL;
        self.run.fx.push(FxEvent {
            kind: 4,
            element: 7,
            x: bx,
            y: by,
            radius: 3.4,
            ..Default::default()
        });
        events.push("Extraction Beacon deployed!".into());
    }

    pub(super) fn on_endless_boss_killed(&mut self, events: &mut Vec<String>) {
        self.bump_extraction_mult();
        if self.run.extraction.is_none() {
            self.spawn_extraction_beacon(events);
        }
    }

    pub(super) fn tick_extraction(&mut self, dt: f32, events: &mut Vec<String>) {
        if !self.run.endless || self.run.status != RunStatus::Fighting {
            return;
        }
        let Some(mut beacon) = self.run.extraction.clone() else {
            self.run.extraction_cd -= dt;
            if self.run.extraction_cd <= 0.0 {
                self.spawn_extraction_beacon(events);
            }
            return;
        };
        let d = (self.x - beacon.x).hypot(self.y - beacon.y);
        if d <= EXTRACTION_RADIUS {
            beacon.progress = (beacon.progress + dt / EXTRACTION_CHARGE_TIME).min(1.0);
        } else {
            beacon.timer -= dt;
        }
        if beacon.progress >= 1.0 {
            self.run.extraction = None;
            let mult = self.run.extraction_mult;
            let bonus = self.extraction_bonus_amount();
            self.run.extraction_bonus_shards = bonus;
            self.run.earned_shards += bonus;
            self.meta.shards += bonus;
            self.meta.total_shards_earned += bonus;
            for &sp in &self.meta.squad {
                if sp < PARTNERS {
                    self.meta.roster[sp].cores += 1;
                    self.run.earned_cores[sp] += 1;
                }
            }
            self.meta.extractions_completed += 1;
            self.meta.best_extraction_mult = self.meta.best_extraction_mult.max(mult);
            self.run.extracted = true;
            self.run.status = RunStatus::Victory;
            self.run.fx.push(FxEvent {
                kind: 7,
                element: 7,
                x: beacon.x,
                y: beacon.y,
                radius: 4.8,
                ..Default::default()
            });
            events.push(format!("Safe Extraction! ×{:.2} (+{} Shards)", mult, bonus));
        } else if beacon.timer <= 0.0 {
            self.run.extraction = None;
            self.bump_extraction_mult();
            self.run.extraction_cd = EXTRACTION_INTERVAL;
            events.push(format!(
                "Beacon closed · Extraction ×{:.2}",
                self.run.extraction_mult
            ));
        } else {
            self.run.extraction = Some(beacon);
        }
    }

    pub(super) fn extraction_view(&self) -> Option<ExtractionView> {
        let b = self.run.extraction.as_ref()?;
        Some(ExtractionView {
            x: b.x,
            y: b.y,
            timer: b.timer.max(0.0),
            max_timer: b.max_timer,
            progress: b.progress.clamp(0.0, 1.0),
            mult: self.run.extraction_mult,
            bonus_preview: self.extraction_bonus_amount(),
        })
    }

    pub(super) fn tick_terrain(&mut self, dt: f32) {
        let map = &data().maps[self.map];
        let (px, py) = (self.x, self.y);

        // 1. Shore Mist (~ within <= 1.8 tiles): periodically wet nearby enemies
        self.run.terrain.shore_cd = (self.run.terrain.shore_cd - dt).max(0.0);
        let shore_active = near_tile_within(map, px, py, '~', 1.8);
        self.run.terrain.shore_active = shore_active;
        if shore_active && self.run.terrain.shore_cd <= 0.0 {
            self.run.terrain.shore_cd = 1.5;
            let mut wetted = false;
            for e in &mut self.run.enemies {
                if e.hp > 0.0 && (e.x - px).hypot(e.y - py) <= 3.6 {
                    e.wet_t = e.wet_t.max(2.0);
                    wetted = true;
                }
            }
            if wetted {
                self.run.fx.push(FxEvent {
                    kind: 4,
                    element: 1,
                    x: px,
                    y: py,
                    radius: 2.4,
                    ..Default::default()
                });
            }
        }

        // 2. Grass Ambush (passing through 'g' tall grass): 2.5s pulse, 6.0s cooldown
        self.run.terrain.ambush_t = (self.run.terrain.ambush_t - dt).max(0.0);
        self.run.terrain.ambush_cd = (self.run.terrain.ambush_cd - dt).max(0.0);
        let on_grass = map.tile(px.round() as isize, py.round() as isize) == 'g';
        if on_grass && self.run.terrain.ambush_cd <= 0.0 {
            self.run.terrain.ambush_t = 2.5;
            self.run.terrain.ambush_cd = 6.0;
            self.run.fx.push(FxEvent {
                kind: 4,
                element: 2,
                x: px,
                y: py,
                radius: 1.25,
                ..Default::default()
            });
        }

        // 3. Lantern Ward (i within <= 2.2 tiles): buffs bench assist charge & regen in stats()/tick()
        self.run.terrain.lantern_active = near_tile_within(map, px, py, 'i', 2.2);
    }

    pub(super) fn terrain_buff_view(&self) -> TerrainBuffView {
        TerrainBuffView {
            shore: self.run.terrain.shore_active,
            ambush_t: self.run.terrain.ambush_t,
            lantern: self.run.terrain.lantern_active,
        }
    }

    pub(super) fn has_active_main_poi(&self) -> bool {
        self.run.shrine_active
            || self.run.poi.is_some()
            || self.run.enemies.iter().any(|e| e.treasure && e.hp > 0.0)
    }

    pub(super) fn open_point_range(&mut self, min_dist: f32, max_dist: f32) -> Option<(f32, f32)> {
        let map = &data().maps[self.map];
        let w = map.width() as f32;
        let h = map.height() as f32;
        for _ in 0..64 {
            let a = randf(&mut self.seed) * TAU;
            let r = min_dist + randf(&mut self.seed) * (max_dist - min_dist).max(0.0);
            let x = self.x + r * a.cos();
            let y = self.y + r * a.sin();
            if x < 2.0 || y < 2.0 || x > w - 2.0 || y > h - 2.0 {
                continue;
            }
            if [-0.45, 0.45].iter().all(|dx| {
                [-0.45, 0.45].iter().all(|dy| {
                    !enemy_solid_tile(
                        map.tile((x + dx).round() as isize, (y + dy).round() as isize),
                    )
                })
            }) {
                return Some((x, y));
            }
        }
        self.open_point(0.0, min_dist.min(11.5), TAU)
    }

    fn trigger_phenomenon(&mut self, events: &mut Vec<String>) {
        let ph = 1 + (roll(&mut self.seed, 3) as u8);
        self.run.phenomenon = ph;
        self.run.phenomenon_t = 25.0;
        let label = match ph {
            1 => "Starfall Storm!",
            2 => "Blood Moon!",
            _ => "Tailwind Surge!",
        };
        events.push(label.into());
    }

    pub(super) fn trigger_dynamic_event(&mut self, phenomenon_weight: u32, events: &mut Vec<String>) {
        if self.has_active_main_poi() {
            self.trigger_phenomenon(events);
            return;
        }
        let ev_roll = roll(&mut self.seed, 7u32.saturating_add(phenomenon_weight));
        match ev_roll {
            0 => {
                let (sx, sy) = self.open_point(0.0, 11.5, TAU).unwrap_or((self.x, self.y));
                self.run.shrine_active = true;
                self.run.shrine_x = sx;
                self.run.shrine_y = sy;
                self.run.shrine_prog = 0.0;
                self.run.shrine_elem = roll(&mut self.seed, 8) as usize;
                self.run.fx.push(FxEvent {
                    kind: 4,
                    element: self.run.shrine_elem,
                    x: sx,
                    y: sy,
                    radius: 2.8,
                    ..Default::default()
                });
                events.push("Elemental Shrine!".into());
            }
            1 => {
                self.spawn_treasure_wisp();
                events.push("Treasure Wisp!".into());
            }
            2 => {
                self.spawn_shard_cluster(events);
            }
            3 => {
                self.spawn_cursed_obelisk(events);
            }
            4 => {
                if !self.spawn_bounty_target(events) {
                    self.spawn_shard_cluster(events);
                }
            }
            5 => {
                self.spawn_pact_shrine(events);
            }
            _ => {
                self.trigger_phenomenon(events);
            }
        }
    }

    pub fn spawn_pact_shrine(&mut self, events: &mut Vec<String>) {
        let (sx, sy) = self.open_point_range(11.0, 15.0).unwrap_or((self.x, self.y));
        self.run.poi = Some(ActivePoi {
            kind: PoiKind::PactShrine,
            x: sx,
            y: sy,
            hp: 0.0,
            max_hp: 0.0,
            progress: 0.0,
            timer: 55.0,
            max_timer: 55.0,
            species: None,
            target_uid: None,
        });
        self.run.fx.push(FxEvent {
            kind: 4,
            element: 7,
            x: sx,
            y: sy,
            radius: 2.8,
            ..Default::default()
        });
        events.push("Pact Shrine!".into());
    }

    pub fn spawn_shard_cluster(&mut self, events: &mut Vec<String>) {
        let (sx, sy) = self.open_point_range(12.0, 16.0).unwrap_or((self.x, self.y));
        let max_hp = 90.0 + self.run.wave as f32 * 28.0;
        self.run.poi = Some(ActivePoi {
            kind: PoiKind::ShardCluster,
            x: sx,
            y: sy,
            hp: max_hp,
            max_hp,
            progress: 1.0,
            timer: 45.0,
            max_timer: 45.0,
            species: None,
            target_uid: None,
        });
        self.run.fx.push(FxEvent {
            kind: 4,
            element: 7,
            x: sx,
            y: sy,
            radius: 2.6,
            ..Default::default()
        });
        events.push("Shard Cluster!".into());
    }

    pub fn spawn_cursed_obelisk(&mut self, events: &mut Vec<String>) {
        let (sx, sy) = self.open_point_range(11.0, 15.0).unwrap_or((self.x, self.y));
        self.run.poi = Some(ActivePoi {
            kind: PoiKind::CursedObelisk,
            x: sx,
            y: sy,
            hp: 0.0,
            max_hp: 0.0,
            progress: 0.0,
            timer: 50.0,
            max_timer: 50.0,
            species: None,
            target_uid: None,
        });
        self.run.fx.push(FxEvent {
            kind: 4,
            element: 0,
            x: sx,
            y: sy,
            radius: 2.8,
            ..Default::default()
        });
        events.push("Cursed Obelisk!".into());
    }

    pub(super) fn pick_bounty_species(&mut self) -> usize {
        let locked_no_egg: Vec<usize> = (0..WILD_PARTNERS)
            .filter(|&sp| !self.meta.roster[sp].unlocked && self.meta.eggs[sp] == 0)
            .collect();
        if !locked_no_egg.is_empty() {
            return locked_no_egg[roll(&mut self.seed, locked_no_egg.len() as u32) as usize];
        }
        let locked: Vec<usize> = (0..WILD_PARTNERS)
            .filter(|&sp| !self.meta.roster[sp].unlocked)
            .collect();
        if !locked.is_empty() {
            return locked[roll(&mut self.seed, locked.len() as u32) as usize];
        }
        let min_stars = (0..WILD_PARTNERS)
            .map(|sp| self.meta.roster[sp].stars)
            .min()
            .unwrap_or(1);
        let low_stars: Vec<usize> = (0..WILD_PARTNERS)
            .filter(|&sp| self.meta.roster[sp].stars == min_stars)
            .collect();
        low_stars[roll(&mut self.seed, low_stars.len() as u32) as usize]
    }

    pub fn spawn_bounty_target(&mut self, events: &mut Vec<String>) -> bool {
        if self.run.enemies.len() >= horde::ENTITY_LIMIT {
            return false;
        }
        let Some((sx, sy)) = self.open_point_range(12.0, 16.5) else {
            return false;
        };
        let sp = self.pick_bounty_species();
        self.spawn_enemy_at(sp, sx, sy, true, false, false);
        let Some(e) = self.run.enemies.last_mut() else {
            return false;
        };
        e.bounty = true;
        e.max_hp *= 1.35;
        e.hp = e.max_hp;
        e.shield_max = (e.shield_max + 2).min(12);
        e.shield = e.shield_max;
        let uid = e.uid;
        let hp = e.hp;
        let max_hp = e.max_hp;
        self.run.poi = Some(ActivePoi {
            kind: PoiKind::BountyTarget,
            x: sx,
            y: sy,
            hp,
            max_hp,
            progress: 1.0,
            timer: 35.0,
            max_timer: 35.0,
            species: Some(sp),
            target_uid: Some(uid),
        });
        self.run.fx.push(FxEvent {
            kind: 4,
            element: creature_kind(sp),
            x: sx,
            y: sy,
            radius: 2.8,
            ..Default::default()
        });
        events.push(format!("Bounty Target: {}!", data().species[sp].name));
        true
    }

    pub fn open_cursed_relic_draft(&mut self) {
        let db = data();
        let total = db.relics.len();
        if total == 0 {
            return;
        }
        self.run.relic_tier = 2;
        let mut choices: Vec<usize> = Vec::with_capacity(3);

        // Slot 0: guaranteed cursed relic (prefer unowned)
        let cursed_unowned: Vec<usize> = (0..total)
            .filter(|&id| db.relics[id].rarity == "cursed" && !self.run.relics.contains(&id))
            .collect();
        let cursed_pool: Vec<usize> = if !cursed_unowned.is_empty() {
            cursed_unowned
        } else {
            (0..total)
                .filter(|&id| db.relics[id].rarity == "cursed")
                .collect()
        };
        if !cursed_pool.is_empty() {
            let pick = cursed_pool[roll(&mut self.seed, cursed_pool.len() as u32) as usize];
            choices.push(pick);
        }

        // Slot 1: guaranteed rare or legendary relic (prefer unowned)
        let high_unowned: Vec<usize> = (0..total)
            .filter(|&id| {
                matches!(db.relics[id].rarity.as_str(), "rare" | "legendary")
                    && !self.run.relics.contains(&id)
                    && !choices.contains(&id)
            })
            .collect();
        let high_pool: Vec<usize> = if !high_unowned.is_empty() {
            high_unowned
        } else {
            (0..total)
                .filter(|&id| {
                    matches!(db.relics[id].rarity.as_str(), "rare" | "legendary")
                        && !choices.contains(&id)
                })
                .collect()
        };
        if !high_pool.is_empty() {
            let pick = high_pool[roll(&mut self.seed, high_pool.len() as u32) as usize];
            choices.push(pick);
        }

        // Slot 2: high-rarity weighted pick (strongly favoring rare/legendary, no duplicate)
        let luck = self.meta.upgrades[8] as f32 * 0.15;
        let quality = 1.0 + director::rules(self.run.threat_tier).relic_bonus;
        let mut rest: Vec<usize> = (0..total)
            .filter(|id| !self.run.relics.contains(id) && !choices.contains(id))
            .collect();
        if rest.is_empty() {
            rest = (0..total).filter(|id| !choices.contains(id)).collect();
        }
        while choices.len() < 3 && !rest.is_empty() {
            let mut weights = Vec::with_capacity(rest.len());
            let mut total_w = 0.0f32;
            for &rid in &rest {
                let w = match db.relics[rid].rarity.as_str() {
                    "legendary" => 24.0 * (1.0 + luck * 1.4) * quality * quality,
                    "rare" => 48.0 * (1.0 + luck) * quality,
                    "cursed" => 12.0,
                    _ => 4.0,
                };
                weights.push(w);
                total_w += w;
            }
            let mut ticket = randf(&mut self.seed) * total_w;
            let mut chosen = rest.len() - 1;
            for (i, &w) in weights.iter().enumerate() {
                ticket -= w;
                if ticket <= 0.0 {
                    chosen = i;
                    break;
                }
            }
            choices.push(rest.swap_remove(chosen));
        }

        self.run.relic_choices = choices;
        if self.run.status == RunStatus::Fighting || self.run.status == RunStatus::LevelUp {
            self.run.status = RunStatus::RelicDraft;
        }
    }

    pub(super) fn tick_poi(&mut self, dt: f32, stats: &Stats, events: &mut Vec<String>) {
        let Some(mut poi) = self.run.poi.clone() else {
            return;
        };
        match poi.kind {
            PoiKind::ShardCluster => {
                let mut total_hit = 0.0f32;
                let mut last_elem = 7usize;

                // Proximity shattering (faster when dashing)
                if (self.x - poi.x).hypot(self.y - poi.y) <= 2.2 {
                    let mult = if self.run.dash_t > 0.0 { 2.5 } else { 1.0 };
                    total_hit += (poi.max_hp / 2.0) * dt * mult;
                }

                // Player projectile hits
                let mut keep_bullets = Vec::with_capacity(self.run.bullets.len());
                let bullets = std::mem::take(&mut self.run.bullets);
                for mut b in bullets {
                    let mut consumed = false;
                    if !b.enemy
                        && (b.x - poi.x).hypot(b.y - poi.y) <= b.radius + 1.0
                        && !b.hit_uids.contains(&SHARD_HIT_SENTINEL)
                    {
                        total_hit += b.damage;
                        last_elem = b.element;
                        b.hit_uids.push(SHARD_HIT_SENTINEL);
                        self.run.fx.push(FxEvent {
                            kind: 0,
                            element: b.element,
                            x: poi.x,
                            y: poi.y,
                            x2: poi.x - self.x,
                            y2: poi.y - self.y,
                            radius: 0.45,
                            ..Default::default()
                        });
                        self.run.fx.push(FxEvent {
                            kind: 9,
                            element: b.element,
                            x: poi.x,
                            y: poi.y,
                            radius: 0.0,
                            value: b.damage.round(),
                            ..Default::default()
                        });
                        if !b.boomerang && b.pierce <= 1 {
                            consumed = true;
                        } else if b.pierce > 1 {
                            b.pierce -= 1;
                        }
                    }
                    if !consumed {
                        keep_bullets.push(b);
                    }
                }
                self.run.bullets = keep_bullets;

                // Player hazard hits
                for h in &self.run.hazards {
                    if matches!(h.kind, 0 | 1 | 4 | 5 | 7 | 10..=16)
                        && (h.x - poi.x).hypot(h.y - poi.y) <= h.radius + 0.95
                    {
                        total_hit += h.damage * dt * 2.0;
                        last_elem = h.element;
                    }
                }

                if total_hit > 0.0 {
                    poi.hp = (poi.hp - total_hit).max(0.0);
                    let _ = last_elem;
                }
                poi.progress = (poi.hp / poi.max_hp.max(1.0)).clamp(0.0, 1.0);
                poi.timer -= dt;

                if poi.hp <= 0.0 {
                    self.run.poi = None;
                    let gain =
                        ((28.0 + self.run.wave as f32 * 3.0) * stats.shard_mult).round().max(1.0)
                            as u32;
                    self.run.earned_shards += gain;
                    self.meta.shards += gain;
                    self.meta.total_shards_earned += gain;
                    for d in &mut self.run.drops {
                        if d.kind == 0 {
                            d.magnet = true;
                        }
                    }
                    for i in 0..6 {
                        let a = i as f32 * TAU / 6.0;
                        self.spawn_drop(0, 14, poi.x + a.cos() * 0.9, poi.y + a.sin() * 0.9, 1);
                        if let Some(last) = self.run.drops.last_mut() {
                            last.magnet = true;
                        }
                    }
                    self.run.fx.push(FxEvent {
                        kind: 13,
                        element: 7,
                        x: poi.x,
                        y: poi.y,
                        radius: 4.0,
                        ..Default::default()
                    });
                    self.run.fx.push(FxEvent {
                        kind: 4,
                        element: 1,
                        x: poi.x,
                        y: poi.y,
                        radius: 3.2,
                        ..Default::default()
                    });
                    events.push(format!("Shard Cluster shattered! +{gain} Shards"));
                } else if poi.timer <= 0.0 {
                    self.run.poi = None;
                } else {
                    self.run.poi = Some(poi);
                }
            }
            PoiKind::CursedObelisk => {
                let d = (self.x - poi.x).hypot(self.y - poi.y);
                if d <= 2.3 {
                    poi.progress = (poi.progress + dt / 3.5).min(1.0);
                } else {
                    poi.timer -= dt;
                }
                if poi.progress >= 1.0 {
                    self.run.poi = None;
                    self.run.obelisk_surge_t = 10.0;
                    if self.run.enemies.len() < horde::ENTITY_LIMIT - 2 {
                        let sp = self.pick_wave_species(self.run.wave.max(3));
                        if let Some((ex, ey)) = self.open_point(0.0, 8.5, TAU) {
                            self.spawn_enemy_at(sp, ex, ey, true, false, false);
                        }
                    }
                    self.spawn_pack(6, TAU, 7.5);
                    self.run.fx.push(FxEvent {
                        kind: 13,
                        element: 0,
                        x: poi.x,
                        y: poi.y,
                        radius: 4.5,
                        ..Default::default()
                    });
                    self.open_cursed_relic_draft();
                    events.push("Cursed Obelisk awakened!".into());
                } else if poi.timer <= 0.0 {
                    self.run.poi = None;
                } else {
                    self.run.poi = Some(poi);
                }
            }
            PoiKind::BountyTarget => {
                let Some(uid) = poi.target_uid else {
                    self.run.poi = None;
                    return;
                };
                if let Some(pos) = self.run.enemies.iter().position(|e| e.uid == uid) {
                    if self.run.enemies[pos].hp > 0.0 {
                        poi.x = self.run.enemies[pos].x;
                        poi.y = self.run.enemies[pos].y;
                        poi.hp = self.run.enemies[pos].hp;
                        poi.max_hp = self.run.enemies[pos].max_hp;
                        poi.progress = (poi.hp / poi.max_hp.max(1.0)).clamp(0.0, 1.0);
                        poi.timer -= dt;
                        if poi.timer <= 0.0 {
                            self.run.enemies[pos].bounty = false;
                            self.run.poi = None;
                            events.push("Bounty Target escaped!".into());
                        } else {
                            self.run.poi = Some(poi);
                        }
                    } else {
                        // Dead enemy still waiting for cleanup_dead_enemies in the same frame; keep poi intact.
                        self.run.poi = Some(poi);
                    }
                } else {
                    self.run.poi = None;
                }
            }
            PoiKind::PactShrine => {
                let inside = (self.x - poi.x).hypot(self.y - poi.y) <= 2.4;
                if inside {
                    poi.progress = (poi.progress + dt / 2.5).min(1.0);
                    if poi.progress >= 1.0 {
                        self.run.poi = None;
                        self.open_shrine_draft();
                        events.push("Pact Shrine awakened!".into());
                        return;
                    }
                }
                poi.timer -= dt;
                if poi.timer <= 0.0 {
                    self.run.poi = None;
                    events.push("Pact Shrine faded.".into());
                } else {
                    self.run.poi = Some(poi);
                }
            }
        }
    }

    pub(super) fn poi_view(&self) -> Option<PoiView> {
        if let Some(poi) = &self.run.poi {
            return match poi.kind {
                PoiKind::ShardCluster => Some(PoiView {
                    kind: "shard_cluster".into(),
                    x: poi.x,
                    y: poi.y,
                    progress: poi.progress,
                    hp: poi.hp,
                    max_hp: poi.max_hp,
                    species: None,
                    timer: poi.timer,
                    elem: 1,
                }),
                PoiKind::CursedObelisk => Some(PoiView {
                    kind: "cursed_obelisk".into(),
                    x: poi.x,
                    y: poi.y,
                    progress: poi.progress,
                    hp: 0.0,
                    max_hp: 0.0,
                    species: None,
                    timer: poi.timer,
                    elem: 0,
                }),
                PoiKind::PactShrine => Some(PoiView {
                    kind: "pact_shrine".into(),
                    x: poi.x,
                    y: poi.y,
                    progress: poi.progress,
                    hp: 0.0,
                    max_hp: 0.0,
                    species: None,
                    timer: poi.timer,
                    elem: 7,
                }),
                PoiKind::BountyTarget => {
                    let (x, y, hp, max_hp, sp) = poi
                        .target_uid
                        .and_then(|uid| self.run.enemies.iter().find(|e| e.uid == uid && e.hp > 0.0))
                        .map(|e| (e.x, e.y, e.hp, e.max_hp, Some(e.species)))
                        .unwrap_or((poi.x, poi.y, poi.hp, poi.max_hp, poi.species));
                    Some(PoiView {
                        kind: "bounty_target".into(),
                        x,
                        y,
                        progress: (hp / max_hp.max(1.0)).clamp(0.0, 1.0),
                        hp,
                        max_hp,
                        species: sp,
                        timer: poi.timer,
                        elem: sp.map(creature_kind).unwrap_or(0),
                    })
                }
            };
        }
        if self.run.shrine_active {
            return Some(PoiView {
                kind: "shrine".into(),
                x: self.run.shrine_x,
                y: self.run.shrine_y,
                progress: self.run.shrine_prog,
                hp: 0.0,
                max_hp: 0.0,
                species: None,
                timer: 0.0,
                elem: self.run.shrine_elem,
            });
        }
        if let Some(e) = self.run.enemies.iter().find(|e| e.treasure && e.hp > 0.0) {
            return Some(PoiView {
                kind: "treasure".into(),
                x: e.x,
                y: e.y,
                progress: (e.hp / e.max_hp.max(1.0)).clamp(0.0, 1.0),
                hp: e.hp,
                max_hp: e.max_hp,
                species: Some(e.species),
                timer: e.state_t,
                elem: 7,
            });
        }
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fresh_wild() -> Game {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        g.enter_wild();
        g.run.enemies.clear();
        g.run.event_cd = 999.0;
        g.run.elite_cd = 999.0;
        g
    }

    #[test]
    fn terrain_synergies_trigger_and_respect_cooldowns() {
        let mut g = fresh_wild();

        // 1. Shore Mist near real '~' tile (21, 48) on maps[2]
        assert_eq!(data().maps[2].tile(21, 48), '~');
        g.x = 21.0;
        g.y = 47.0;
        g.spawn_enemy_at(4, 22.5, 47.0, false, false, false);
        g.tick_terrain(0.05);
        assert!(g.hud().terrain_buff.shore);
        assert!(g.run.enemies[0].wet_t > 0.0);
        // Clear wet and verify cooldown prevents immediate re-trigger before 1.5s
        g.run.enemies[0].wet_t = 0.0;
        g.tick_terrain(0.5);
        assert_eq!(g.run.enemies[0].wet_t, 0.0);
        g.tick_terrain(1.1);
        assert!(g.run.enemies[0].wet_t > 0.0);

        // 2. Grass Ambush on real 'g' tile (49, 46)
        assert_eq!(data().maps[2].tile(49, 46), 'g');
        let base_stats = g.stats();
        g.x = 49.0;
        g.y = 46.0;
        g.tick_terrain(0.05);
        assert!(g.hud().terrain_buff.ambush_t > 2.0);
        let ambush_stats = g.stats();
        assert!(ambush_stats.move_speed > base_stats.move_speed);
        assert!(ambush_stats.crit_chance > base_stats.crit_chance);
        // Buff expires after 2.5s and stays on cooldown until 6.0s elapsed
        g.tick_terrain(2.6);
        assert_eq!(g.run.terrain.ambush_t, 0.0);
        assert!(g.run.terrain.ambush_cd > 0.0);
        g.tick_terrain(1.0);
        assert_eq!(g.run.terrain.ambush_t, 0.0);
        g.tick_terrain(2.6);
        assert!(g.run.terrain.ambush_t > 2.0);

        // 3. Lantern Ward near real 'i' tile (38, 31)
        assert_eq!(data().maps[2].tile(38, 31), 'i');
        g.meta.eggs[1] = 1;
        g.map = 0;
        g.hatch_egg(1);
        g.enter_wild();
        g.run.enemies.clear();
        g.run.event_cd = 999.0;
        let away_bench = g.stats().bench_heal_rate;
        let away_assist = g.run.assist_charge[1];
        g.tick(0.05, 0.0, 0.0, false);
        let away_gain = g.run.assist_charge[1] - away_assist;

        g.x = 38.0;
        g.y = 32.0;
        g.tick_terrain(0.05);
        assert!(g.hud().terrain_buff.lantern);
        assert!(g.stats().bench_heal_rate > away_bench);
        let near_assist = g.run.assist_charge[1];
        g.tick(0.05, 0.0, 0.0, false);
        let near_gain = g.run.assist_charge[1] - near_assist;
        assert!(near_gain > away_gain);
    }

    #[test]
    fn pois_spawn_resolve_and_enforce_single_main_poi() {
        // 1. Shard Cluster: spawn 12-16 tiles away, shatter by bullet + proximity, global XP magnet
        let mut g = fresh_wild();
        let mut events = vec![];
        g.spawn_shard_cluster(&mut events);
        let poi = g.run.poi.clone().unwrap();
        let dist = (poi.x - g.x).hypot(poi.y - g.y);
        assert!((11.5..=16.5).contains(&dist));
        assert_eq!(g.hud().poi.as_ref().unwrap().kind, "shard_cluster");
        // Single-POI cap prevents spawning a second main POI
        g.trigger_dynamic_event(0, &mut events);
        assert!(!g.run.shrine_active);
        assert_eq!(g.run.poi.as_ref().unwrap().kind, PoiKind::ShardCluster);
        // Place a distant XP gem to verify global magnet on shatter
        g.spawn_drop(0, 10, g.x + 25.0, g.y, 0);
        assert!(!g.run.drops[0].magnet);
        let shards_before = g.meta.shards;
        // Damage via bullet and proximity until shattered
        g.push_bullet(Bullet {
            source: MoveSource::skill(1, 1),
            enemy: false,
            x: poi.x,
            y: poi.y,
            radius: 0.5,
            damage: 45.0,
            pierce: 1,
            max_age: 2.0,
            ..Default::default()
        });
        g.x = poi.x;
        g.y = poi.y;
        let stats = g.stats();
        for _ in 0..50 {
            if g.run.poi.is_none() {
                break;
            }
            g.tick_poi(0.05, &stats, &mut events);
        }
        assert!(g.run.poi.is_none());
        assert!(g.meta.shards > shards_before);
        assert!(g.run.drops.iter().filter(|d| d.kind == 0).all(|d| d.magnet));

        // 2. Cursed Obelisk: charge 3.5s -> surge + cursed & rare/legendary RelicDraft
        let mut g2 = fresh_wild();
        let mut ev2 = vec![];
        g2.spawn_cursed_obelisk(&mut ev2);
        let ob = g2.run.poi.clone().unwrap();
        g2.x = ob.x;
        g2.y = ob.y;
        let st2 = g2.stats();
        for _ in 0..75 {
            if g2.run.poi.is_none() {
                break;
            }
            g2.tick_poi(0.05, &st2, &mut ev2);
        }
        assert!(g2.run.poi.is_none());
        assert!(g2.run.obelisk_surge_t > 9.0);
        assert!(g2.in_surge());
        assert_eq!(g2.run.status, RunStatus::RelicDraft);
        assert_eq!(g2.run.relic_choices.len(), 3);
        let db = data();
        assert!(g2
            .run
            .relic_choices
            .iter()
            .any(|&id| db.relics[id].rarity == "cursed"));
        assert!(g2
            .run
            .relic_choices
            .iter()
            .any(|&id| matches!(db.relics[id].rarity.as_str(), "rare" | "legendary")));

        // 3. Bounty Target: prioritizes unlocked, then lowest-star; kill drops egg + core; timeout clears
        let mut g3 = fresh_wild();
        let mut ev3 = vec![];
        assert!(g3.spawn_bounty_target(&mut ev3));
        let bpoi = g3.run.poi.clone().unwrap();
        let target_sp = bpoi.species.unwrap();
        assert!(!g3.meta.roster[target_sp].unlocked);
        let uid = bpoi.target_uid.unwrap();
        let ei = g3.run.enemies.iter().position(|e| e.uid == uid).unwrap();
        assert!(g3.run.enemies[ei].bounty);
        g3.run.enemies[ei].hp = 0.0;
        g3.cleanup_dead_enemies(&mut ev3);
        assert!(g3.run.poi.is_none());
        assert_eq!(g3.run.earned_cores[target_sp], 1);
        assert!(g3
            .run
            .drops
            .iter()
            .any(|d| d.kind == 1 && d.value as usize == target_sp));

        // When all species are unlocked, bounty picks the lowest-star species
        for sp in 0..WILD_PARTNERS {
            g3.meta.roster[sp].unlocked = true;
            g3.meta.roster[sp].stars = 4;
        }
        g3.meta.roster[11].stars = 1;
        assert_eq!(g3.pick_bounty_species(), 11);

        // Timeout clears bounty cleanly
        assert!(g3.spawn_bounty_target(&mut ev3));
        let st3 = g3.stats();
        g3.tick_poi(36.0, &st3, &mut ev3);
        assert!(g3.run.poi.is_none());
        assert!(ev3.iter().any(|m| m.contains("escaped")));
    }

    fn enter_endless(g: &mut Game) {
        g.act(Command::EnterWild);
        g.run.enemies.clear();
        g.run.event_cd = 999.0;
        g.run.elite_cd = 999.0;
        g.run.spawn_cd = 999.0;
        g.run.earned_shards = 100;
        g.meta.shards = 100;
        g.meta.total_shards_earned = 100;
        g.run.status = RunStatus::Victory;
        let ev = g.act(Command::ContinueEndless);
        assert_eq!(ev, vec!["Endless survival".to_string()]);
    }

    #[test]
    fn extraction_beacon_lifecycle_mult_escalation_and_safe_extract() {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        enter_endless(&mut g);

        assert_eq!(g.run.endless_start_shards, 100);
        assert!((g.run.extraction_mult - 1.25).abs() < 1e-4);
        assert!((g.run.extraction_cd - 120.0).abs() < 1e-4);
        assert!(g.run.extraction.is_none());

        // Coexists with active ordinary POI (ShardCluster)
        let mut ev = vec![];
        g.spawn_shard_cluster(&mut ev);
        assert!(g.run.poi.is_some());

        // Periodic spawn after 120s at 14-18 tiles
        g.tick_extraction(120.05, &mut ev);
        let b = g.run.extraction.clone().expect("beacon should spawn at 120s");
        let dist = (b.x - g.x).hypot(b.y - g.y);
        assert!((11.0..=18.5).contains(&dist), "unexpected beacon dist {dist}");
        assert!(g.run.poi.is_some(), "ordinary POI must not be cleared by beacon");
        let view = g.hud().extraction.expect("hud should expose extraction view");
        assert!((view.mult - 1.25).abs() < 1e-4);

        // Skipping 40s window closes beacon and bumps mult +0.25x
        g.tick_extraction(40.1, &mut ev);
        assert!(g.run.extraction.is_none());
        assert!((g.run.extraction_mult - 1.50).abs() < 1e-4);
        assert!((g.run.extraction_cd - 120.0).abs() < 1e-4);

        // Endless boss kill bumps mult +0.25x and triggers beacon early
        g.spawn_enemy_at(5, g.x + 2.0, g.y, false, false, true);
        g.run.enemies[0].hp = 0.0;
        g.cleanup_dead_enemies(&mut ev);
        assert_eq!(g.run.status, RunStatus::RouteDraft);
        g.pick_route(0);
        assert!(g.run.extraction.is_some());
        assert!((g.run.extraction_mult - 1.75).abs() < 1e-4);
        assert!(g.hud().extraction_mult > 1.7);

        // Multiplier caps at 2.50x
        for _ in 0..8 {
            g.bump_extraction_mult();
        }
        assert!((g.run.extraction_mult - 2.50).abs() < 1e-4);

        // Earn 80 additional shards during endless -> bonus at 2.50x is 80 * 1.50 = 120
        g.run.earned_shards = 180;
        g.meta.shards = 180;
        g.meta.total_shards_earned = 180;
        let cores_before = g.meta.roster[0].cores;

        // Stand in circle for 1.5s, step out (progress kept), step back in for 1.6s -> Safe Extraction!
        let b2 = g.run.extraction.clone().unwrap();
        g.x = b2.x;
        g.y = b2.y;
        g.tick_extraction(1.5, &mut ev);
        let mid = g.run.extraction.as_ref().unwrap();
        assert!((mid.progress - 0.5).abs() < 0.02);

        g.x = b2.x + 5.0;
        g.tick_extraction(1.0, &mut ev);
        let paused_prog = g.run.extraction.as_ref().unwrap();
        assert!((paused_prog.progress - 0.5).abs() < 0.02);
        assert!(paused_prog.timer < 39.5);

        g.x = b2.x;
        g.tick_extraction(1.6, &mut ev);
        assert_eq!(g.run.status, RunStatus::Victory);
        assert!(g.run.extracted);
        assert!(g.run.extraction.is_none());
        assert_eq!(g.run.extraction_bonus_shards, 120);
        assert_eq!(g.run.earned_shards, 300);
        assert_eq!(g.meta.shards, 300);
        assert_eq!(g.meta.total_shards_earned, 300);
        assert_eq!(g.meta.roster[0].cores, cores_before + 1);
        assert_eq!(g.meta.extractions_completed, 1);
        assert!((g.meta.best_extraction_mult - 2.50).abs() < 1e-4);

        let report = g.hud().report.expect("Victory report expected");
        assert!(report.extracted);
        assert!((report.extraction_mult - 2.50).abs() < 1e-4);
        assert_eq!(report.extraction_bonus_shards, 120);

        // Cannot re-enter endless after safe extraction
        assert!(g.act(Command::ContinueEndless).is_empty());
        assert_eq!(g.run.status, RunStatus::Victory);
    }

    #[test]
    fn endless_defeat_keeps_base_rewards_without_extraction_bonus() {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        enter_endless(&mut g);

        // Earn extra shards & eggs, escalate mult, then die without extracting
        g.run.earned_shards = 160;
        g.meta.shards = 160;
        g.meta.total_shards_earned = 160;
        g.run.collected_eggs[1] = 2;
        g.meta.eggs[1] = 2;
        g.bump_extraction_mult();
        g.bump_extraction_mult();
        assert!((g.run.extraction_mult - 1.75).abs() < 1e-4);

        g.run.invuln = 0.0;
        g.run.revives_left = 0;
        g.run.shield_hp = 0.0;
        g.damage_player(99999.0);
        assert_eq!(g.run.status, RunStatus::Defeat);
        assert_eq!(g.meta.shards, 160);
        assert_eq!(g.meta.eggs[1], 2);
        assert_eq!(g.meta.extractions_completed, 0);

        let report = g.hud().report.expect("Defeat report expected");
        assert!(!report.extracted);
        assert_eq!(report.extraction_bonus_shards, 0);
    }

    #[test]
    fn pact_shrine_charges_opens_draft_and_supports_trade_and_walk_away() {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        g.enter_wild();
        g.run.enemies.clear();

        let mut events = vec![];
        g.spawn_pact_shrine(&mut events);
        assert!(events.iter().any(|e| e.contains("Pact Shrine")));
        let poi = g.run.poi.clone().expect("PactShrine POI active");
        assert_eq!(poi.kind, PoiKind::PactShrine);
        assert_eq!(g.poi_view().unwrap().kind, "pact_shrine");

        g.x = poi.x;
        g.y = poi.y;
        let st = g.stats();
        for _ in 0..55 {
            g.tick_poi(0.05, &st, &mut events);
            if g.run.status == RunStatus::ShrineDraft {
                break;
            }
        }
        assert_eq!(g.run.status, RunStatus::ShrineDraft);
        assert!(g.run.poi.is_none());
        assert_eq!(g.run.shrine_choices.len(), 3);

        // Walk away safely
        let walk_msg = g.act(Command::SkipRelic);
        assert!(walk_msg[0].contains("Walked away"));
        assert_eq!(g.run.status, RunStatus::Fighting);

        // Re-open and pick Blood Pact trade
        g.open_shrine_draft();
        let hp_before = g.team[0].hp;
        g.act(Command::PickUpgrade(0));
        assert_eq!(g.run.status, RunStatus::Fighting);
        assert!(g.team[0].hp < hp_before);
        assert_eq!(g.meta.shrine_pacts_completed, 1);
    }
}
