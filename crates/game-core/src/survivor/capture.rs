//! Wild roaming spirit capture, Bond Companion echoes, permanent Nature/Shiny unlocks,
//! and the 4-tier context-sensitive active key (`Command::ContextAction`).
use super::*;

pub const CAPTURE_R: f32 = 4.5;
pub const FLASH_ASSIST_COST: f32 = 50.0;
pub const FLASH_ASSIST_CD: f32 = 2.5;
pub const SOLO_PULSE_CD: f32 = 4.5;
pub const MAX_BOND_COMPANIONS: usize = 3;

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct BondCompanion {
    pub species: usize,
    pub shiny: bool,
    pub angle: f32,
    pub fire_cd: f32,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct ContextPromptView {
    /// "capture" | "contraption" | "assist" | "pulse" | "none"
    pub kind: &'static str,
    pub ready: bool,
    pub cd_ratio: f32,
    pub species: Option<usize>,
    pub contraption_kind: Option<u8>,
}

pub fn is_capturable(e: &Enemy) -> bool {
    e.roaming
        && e.hp > 0.0
        && (e.hp <= e.max_hp * 0.35 || e.break_t > 0.0 || (e.shield_max > 0 && e.shield == 0))
}

impl Game {
    pub(super) fn tick_roaming_spawn(&mut self, dt: f32, events: &mut Vec<String>) {
        if self.run.enemies.iter().any(|e| e.roaming && e.hp > 0.0) {
            return;
        }
        self.run.roaming_cd -= dt;
        if self.run.roaming_cd <= 0.0 {
            let shiny_hab = self.run.route_modifier == Some(0);
            self.run.roaming_cd = if shiny_hab { 27.5 } else { 55.0 };
            self.spawn_roaming_spirit(events);
        }
    }

    pub(super) fn spawn_roaming_spirit(&mut self, events: &mut Vec<String>) {
        if self.run.enemies.len() >= horde::ENTITY_LIMIT - 2 {
            return;
        }
        let Some((x, y)) = self.open_point_range(9.0, 14.0) else {
            return;
        };
        let sp = roll(&mut self.seed, WILD_PARTNERS as u32) as usize;
        let nature = roll(&mut self.seed, 8) as u8;
        let shiny_odds = if self.run.route_modifier == Some(0) { 8 } else { 16 };
        let shiny = roll(&mut self.seed, shiny_odds) == 0;
        self.spawn_enemy_at(sp, x, y, true, false, false);
        if let Some(e) = self.run.enemies.last_mut() {
            e.roaming = true;
            e.shiny = shiny;
            e.nature = nature;
            e.shield_max = 3;
            e.shield = 3;
            e.max_hp = (e.max_hp * 1.15).max(160.0);
            e.hp = e.max_hp;
            e.bounty = false;
            e.treasure = false;
        }
        let sp_name = &data().species[sp].name;
        events.push(if shiny {
            format!("Shiny {sp_name} appeared nearby!")
        } else {
            format!("Wild {sp_name} appeared! Weaken or break to capture.")
        });
    }

    pub(super) fn tick_bond_companions(&mut self, dt: f32) {
        if self.run.bond_companions.is_empty() {
            return;
        }
        let stats = self.stats();
        let n = self.run.bond_companions.len();
        let mut shots: Vec<(usize, f32, f32, f32, f32, f32)> = Vec::new();
        for (i, c) in self.run.bond_companions.iter_mut().enumerate() {
            c.angle = (c.angle + dt * 1.8) % TAU;
            c.fire_cd -= dt;
            if c.fire_cd <= 0.0 {
                c.fire_cd = 1.65;
                let off = c.angle + (i as f32 * TAU) / n.max(1) as f32;
                let bx = self.x + off.cos() * 1.45;
                let by = self.y + off.sin() * 1.45;
                shots.push((creature_kind(c.species), bx, by, 14.0 * stats.dmg_mult, if c.shiny { 1.25 } else { 1.0 }, i as f32));
            }
        }
        for (elem, bx, by, dmg, mult, _) in shots {
            if let Some((_, tx, ty)) = self.nearest_enemy(10.0) {
                let dx = tx - bx;
                let dy = ty - by;
                let d = dx.hypot(dy).max(0.01);
                let spd = 12.0;
                self.push_bullet(Bullet {
                    source: MoveSource::skill(96, 1),
                    uid: 0,
                    enemy: false,
                    style: 0,
                    element: elem,
                    x: bx,
                    y: by,
                    vx: (dx / d) * spd,
                    vy: (dy / d) * spd,
                    radius: 0.32,
                    damage: dmg * mult,
                    pierce: 1,
                    age: 0.0,
                    max_age: 1.1,
                    boomerang: false,
                    hit_uids: vec![],
                    chill: elem == 6,
                    burn: elem == 0,
                    poison: elem == 2,
                    knockback: 0.0,
                    splash: 0.0,
                    grazed: false,
                    homing: true,
                    accel: 0.0,
                    curve: 0.0,
                });
            }
        }
    }

    pub(super) fn best_flash_assist_slot(&self) -> Option<usize> {
        let mut best: Option<(usize, f32)> = None;
        for i in 0..self.team.len().min(6) {
            if i == self.active || self.team[i].hp <= 0 {
                continue;
            }
            let ch = self.run.assist_charge[i];
            if ch >= FLASH_ASSIST_COST && best.map_or(true, |(_, bc)| ch > bc) {
                best = Some((i, ch));
            }
        }
        best.map(|(i, _)| i)
    }

    pub(super) fn living_squad_count(&self) -> usize {
        self.team.iter().filter(|m| m.hp > 0).count()
    }

    pub(super) fn context_prompt_view(&self) -> ContextPromptView {
        if !is_wild_map(self.map) || self.run.status != RunStatus::Fighting {
            return ContextPromptView {
                kind: "none",
                ready: false,
                cd_ratio: 0.0,
                species: None,
                contraption_kind: None,
            };
        }
        // Priority 1: Capturable roaming spirit within 4.5 tiles
        if let Some(e) = self
            .run
            .enemies
            .iter()
            .filter(|e| is_capturable(e) && (e.x - self.x).hypot(e.y - self.y) <= CAPTURE_R)
            .min_by(|a, b| {
                (a.x - self.x)
                    .hypot(a.y - self.y)
                    .total_cmp(&(b.x - self.x).hypot(b.y - self.y))
            })
        {
            return ContextPromptView {
                kind: "capture",
                ready: true,
                cd_ratio: 0.0,
                species: Some(e.species),
                contraption_kind: None,
            };
        }
        // Priority 2: Ready contraption within 3.2 tiles
        if let Some(c) = self
            .run
            .contraptions
            .iter()
            .filter(|c| c.cd <= 0.0 && (c.x - self.x).hypot(c.y - self.y) <= biome::CONTRAPTION_TRIGGER_R)
            .min_by(|a, b| {
                (a.x - self.x)
                    .hypot(a.y - self.y)
                    .total_cmp(&(b.x - self.x).hypot(b.y - self.y))
            })
        {
            return ContextPromptView {
                kind: "contraption",
                ready: true,
                cd_ratio: 0.0,
                species: None,
                contraption_kind: Some(c.kind),
            };
        }
        // Priority 3: Bench Flash Assist (if >= 2 living spirits)
        if self.living_squad_count() >= 2 {
            let ready = self.run.context_cd <= 0.0 && self.best_flash_assist_slot().is_some();
            return ContextPromptView {
                kind: "assist",
                ready,
                cd_ratio: (self.run.context_cd / FLASH_ASSIST_CD).clamp(0.0, 1.0),
                species: self.best_flash_assist_slot().and_then(|i| self.team.get(i).map(|m| m.id)),
                contraption_kind: None,
            };
        }
        // Priority 4: Solo-Spirit Lumen Pulse fallback
        ContextPromptView {
            kind: "pulse",
            ready: self.run.context_cd <= 0.0,
            cd_ratio: (self.run.context_cd / SOLO_PULSE_CD).clamp(0.0, 1.0),
            species: self.active_mon().map(|m| m.id),
            contraption_kind: None,
        }
    }

    pub fn context_action(&mut self) -> Vec<String> {
        if !is_wild_map(self.map) || self.run.status != RunStatus::Fighting {
            return vec![];
        }
        let mut events = Vec::new();

        // Priority 1: Wild Capture (<= 4.5 tiles)
        let cap_idx = self
            .run
            .enemies
            .iter()
            .enumerate()
            .filter(|(_, e)| is_capturable(e) && (e.x - self.x).hypot(e.y - self.y) <= CAPTURE_R)
            .min_by(|(_, a), (_, b)| {
                (a.x - self.x)
                    .hypot(a.y - self.y)
                    .total_cmp(&(b.x - self.x).hypot(b.y - self.y))
            })
            .map(|(i, _)| i);
        if let Some(ei) = cap_idx {
            let e = self.run.enemies.remove(ei);
            let sp = e.species.min(WILD_PARTNERS - 1);
            let nature = e.nature.min(7);
            let shiny = e.shiny;
            self.seen[sp] = 2;
            self.run.captured_count += 1;

            // Meta rewards: unlock species OR bonus core/shards/star progress
            let rec = &mut self.meta.roster[sp];
            let was_unlocked = rec.unlocked;
            if !was_unlocked {
                rec.unlocked = true;
                rec.evo = 0;
                rec.stars = 1;
            } else {
                rec.cores += 1;
                if rec.stars < 5 {
                    rec.star_progress += 1;
                    if rec.star_progress >= data().progression.star_copies[rec.stars as usize - 1] {
                        rec.stars += 1;
                        rec.star_progress = 0;
                    }
                }
                self.meta.shards += 15;
                self.meta.total_shards_earned += 15;
            }
            rec.natures_unlocked |= 1u8 << nature;
            if shiny {
                rec.shiny_unlocked = true;
            }

            // In-run payoff: Bond Companion + 20% Resonance + 12% Team Heal
            if self.run.bond_companions.len() < MAX_BOND_COMPANIONS {
                self.run.bond_companions.push(BondCompanion {
                    species: sp,
                    shiny,
                    angle: randf(&mut self.seed) * TAU,
                    fire_cd: 0.5,
                });
            }
            let cap_mult = match self.crest_tier(3) {
                1 => 1.5,
                2 => 1.75,
                3 => 2.0,
                _ => 1.0,
            };
            self.run.resonance = (self.run.resonance + 20.0 * cap_mult).min(100.0);
            for m in &mut self.team {
                if m.hp > 0 {
                    m.hp = (m.hp + ((m.max as f32) * 0.12 * cap_mult).ceil() as i32).min(m.max);
                }
            }
            self.record_bounty_event("wild_capture", 1);
            self.run.fx.push(FxEvent {
                kind: 15,
                element: creature_kind(sp),
                x: e.x,
                y: e.y,
                x2: self.x,
                y2: self.y,
                radius: 2.2,
                value: if shiny { 1.0 } else { 0.0 },
                ..Default::default()
            });
            let sp_name = &data().species[sp].name;
            let n_name = data().natures.get(nature as usize).map(|d| d.name.as_str()).unwrap_or("");
            events.push(if shiny {
                format!("Captured Shiny {sp_name} ({n_name})!")
            } else {
                format!("Captured {sp_name} ({n_name})!")
            });
            return events;
        }

        // Priority 2: Biome Contraption (<= 3.2 tiles)
        let con_idx = self
            .run
            .contraptions
            .iter()
            .enumerate()
            .filter(|(_, c)| c.cd <= 0.0 && (c.x - self.x).hypot(c.y - self.y) <= biome::CONTRAPTION_TRIGGER_R)
            .min_by(|(_, a), (_, b)| {
                (a.x - self.x)
                    .hypot(a.y - self.y)
                    .total_cmp(&(b.x - self.x).hypot(b.y - self.y))
            })
            .map(|(i, _)| i);
        if let Some(ci) = con_idx {
            self.trigger_contraption(ci, &mut events);
            return events;
        }

        // Priority 3: Bench Flash Assist (uses 50 assist_charge, 2.5s CD, does NOT swap active)
        if self.living_squad_count() >= 2 {
            if self.run.context_cd > 0.0 {
                return vec![];
            }
            let Some(slot) = self.best_flash_assist_slot() else {
                return vec![];
            };
            self.run.assist_charge[slot] = (self.run.assist_charge[slot] - FLASH_ASSIST_COST).max(0.0);
            self.run.context_cd = FLASH_ASSIST_CD
                * match self.crest_tier(3) {
                    1 => 0.85,
                    2 => 0.75,
                    3 => 0.65,
                    _ => 1.0,
                };
            let sp = self.team[slot].id;
            let elem = creature_kind(sp);
            let stats = self.stats();
            let dmg = 34.0 * stats.dmg_mult;
            let r = 4.6 * stats.area_mult;
            for e in &mut self.run.enemies {
                if (e.x - self.x).hypot(e.y - self.y) <= r {
                    e.hp -= dmg;
                    e.hit_flash = 0.14;
                    match elem {
                        0 => e.burn_t = e.burn_t.max(3.5),
                        1 => e.wet_t = e.wet_t.max(3.5),
                        2 => e.poison_t = e.poison_t.max(3.5),
                        3 => e.shock_t = e.shock_t.max(3.5),
                        6 => e.slow_t = e.slow_t.max(3.5),
                        _ => {}
                    }
                }
            }
            self.run.fx.push(FxEvent {
                kind: 17,
                element: elem,
                x: self.x,
                y: self.y,
                radius: r,
                value: sp as f32,
                ..Default::default()
            });
            events.push(format!("Flash Assist: {}!", self.team[slot].display_name()));
            return events;
        }

        // Priority 4: Solo-Spirit Lumen Pulse fallback (4.5s CD)
        if self.run.context_cd > 0.0 {
            return vec![];
        }
        self.run.context_cd = SOLO_PULSE_CD;
        let elem = self.active_mon().map(|m| creature_kind(m.id)).unwrap_or(7);
        let stats = self.stats();
        let dmg = 22.0 * stats.dmg_mult;
        let r = 4.2 * stats.area_mult;
        let mut chip_list = Vec::new();
        for (ei, e) in self.run.enemies.iter_mut().enumerate() {
            let dx = e.x - self.x;
            let dy = e.y - self.y;
            let d = dx.hypot(dy);
            if d <= r {
                e.hp -= dmg;
                e.hit_flash = 0.12;
                let inv = 1.0 / d.max(0.2);
                e.vx += dx * inv * 6.0;
                e.vy += dy * inv * 6.0;
                if e.shield > 0 {
                    chip_list.push(ei);
                }
            }
        }
        for ei in chip_list {
            self.damage_break_shield(ei, 1, true);
        }
        self.run.fx.push(FxEvent {
            kind: 18,
            element: elem,
            x: self.x,
            y: self.y,
            radius: r,
            ..Default::default()
        });
        events.push("Lumen Pulse!".into());
        events
    }
}
