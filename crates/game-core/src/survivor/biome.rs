//! 3-Act branching biome expedition, route draft & camp prep, biome hazards
//! (affecting both player and enemies), and regenerating interactive contraptions.
use super::*;

pub const BIOME_BREEZE: usize = 2;
pub const BIOME_EMBER: usize = 3;
pub const BIOME_FROST: usize = 4;
pub const BIOME_STORM: usize = 5;
pub const NEW_BIOMES: [usize; 3] = [BIOME_EMBER, BIOME_FROST, BIOME_STORM];
pub const ALL_BIOMES: [usize; 4] = [BIOME_BREEZE, BIOME_EMBER, BIOME_FROST, BIOME_STORM];

pub const CONTRAPTION_TRIGGER_R: f32 = 3.2;
pub const CONTRAPTION_CD: f32 = 35.0;
pub const CONTRAPTION_CD_RESONANCE: f32 = 22.0;

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub struct RouteOffer {
    pub map_id: usize,
    pub modifier_id: u8,
    pub next_boss_species: usize,
    pub next_boss_weak_mask: u8,
    #[serde(default)]
    pub stay_current: bool,
    #[serde(default)]
    pub is_apex: bool,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct BiomeContraption {
    /// 0=WindChime (Breeze), 1=EmberCluster (Caldera), 2=ResonantIcicle (Tundra), 3=StormPylon (Stormvault)
    pub kind: u8,
    pub x: f32,
    pub y: f32,
    pub cd: f32,
    pub max_cd: f32,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct ContraptionView {
    pub kind: u8,
    pub x: f32,
    pub y: f32,
    pub ready: bool,
    pub cd_ratio: f32,
}

pub fn biome_contraption_kind(map_id: usize) -> u8 {
    match map_id {
        BIOME_EMBER => 1,
        BIOME_FROST => 2,
        BIOME_STORM => 3,
        _ => 0,
    }
}

pub fn contraption_cd_for_modifier(modifier: Option<u8>) -> f32 {
    if modifier == Some(4) {
        CONTRAPTION_CD_RESONANCE
    } else {
        CONTRAPTION_CD
    }
}

impl Game {
    pub(super) fn spawn_biome_contraptions(&mut self) {
        self.run.contraptions.clear();
        let kind = biome_contraption_kind(self.map);
        let max_cd = contraption_cd_for_modifier(self.run.route_modifier);
        let count = if self.map == BIOME_BREEZE { 3 } else { 4 };
        let map = &data().maps[self.map];
        let cx = map.width() as f32 * 0.5;
        let cy = map.height() as f32 * 0.5;
        let ring = if self.map == BIOME_BREEZE { 14.0 } else { 11.5 };
        for i in 0..count {
            let base_ang = (i as f32 / count as f32) * TAU + 0.35;
            let mut placed = (cx + base_ang.cos() * ring, cy + base_ang.sin() * ring);
            for attempt in 0..20 {
                let ang = base_ang + attempt as f32 * 0.25;
                let r = ring + (attempt % 3) as f32 * 1.8;
                let tx = (cx + ang.cos() * r).clamp(4.0, map.width() as f32 - 5.0);
                let ty = (cy + ang.sin() * r).clamp(4.0, map.height() as f32 - 5.0);
                if !enemy_solid_tile(map.tile(tx.round() as isize, ty.round() as isize)) {
                    placed = (tx, ty);
                    break;
                }
            }
            self.run.contraptions.push(BiomeContraption {
                kind,
                x: placed.0,
                y: placed.1,
                cd: 0.0,
                max_cd,
            });
        }
    }

    pub(super) fn open_route_draft(&mut self, endless_shift: bool, events: &mut Vec<String>) {
        // Camp prep: heal 25% max HP for all living squad spirits.
        for m in &mut self.team {
            if m.hp > 0 {
                let heal = ((m.max as f32) * 0.25).ceil() as i32;
                m.hp = (m.hp + heal.max(1)).min(m.max);
            }
        }
        let draw = self
            .run
            .boss_lineup
            .filter(|ids| ids.iter().all(|&sp| sp < WILD_PARTNERS))
            .unwrap_or(director::CLASSIC);
        let next_boss_species = if endless_shift {
            director::region_species(draw, self.run.boss_kills as usize)
        } else if self.run.mini_boss_count < 2 {
            draw[self.run.mini_boss_count as usize]
        } else {
            director::region_species(draw, self.run.boss_kills as usize)
        };
        let next_boss_weak_mask = director::boss_weakness(next_boss_species);

        let mod_count = data().route_modifiers.len() as u8;
        let mut mod_pool: Vec<u8> = (0..mod_count).collect();
        for i in (1..mod_pool.len()).rev() {
            let j = roll(&mut self.seed, (i + 1) as u32) as usize;
            mod_pool.swap(i, j);
        }

        let mut offers = Vec::new();
        if endless_shift {
            let cur_sp = apex::apex_lord_species(self.map);
            offers.push(RouteOffer {
                map_id: self.map,
                modifier_id: mod_pool[0],
                next_boss_species: cur_sp,
                next_boss_weak_mask: director::boss_weakness(creature_kind(cur_sp)),
                stay_current: true,
                is_apex: true,
            });
            for (k, &m) in ALL_BIOMES.iter().filter(|&&b| b != self.map).take(2).enumerate() {
                let b_sp = apex::apex_lord_species(m);
                offers.push(RouteOffer {
                    map_id: m,
                    modifier_id: mod_pool[(k + 1) % mod_pool.len()],
                    next_boss_species: b_sp,
                    next_boss_weak_mask: director::boss_weakness(creature_kind(b_sp)),
                    stay_current: false,
                    is_apex: true,
                });
            }
        } else {
            let act_to_3 = self.run.act == 1;
            let mut candidates: Vec<usize> = ALL_BIOMES
                .iter()
                .copied()
                .filter(|&b| {
                    if act_to_3 {
                        b != self.map
                    } else {
                        (self.run.visited_biomes & (1u8 << b)) == 0
                    }
                })
                .collect();
            if candidates.is_empty() {
                candidates = ALL_BIOMES.to_vec();
            }
            // Prefer Breeze Gale State option in Act 2->3 so all 4 Apex Lords stay reachable
            if act_to_3 && self.map != BIOME_BREEZE && !candidates.contains(&BIOME_BREEZE) {
                candidates.insert(0, BIOME_BREEZE);
            }
            for (k, map_id) in candidates.into_iter().take(3).enumerate() {
                let (b_sp, b_weak, is_apex) = if act_to_3 {
                    let sp = apex::apex_lord_species(map_id);
                    (sp, director::boss_weakness(creature_kind(sp)), true)
                } else {
                    (next_boss_species, next_boss_weak_mask, false)
                };
                offers.push(RouteOffer {
                    map_id,
                    modifier_id: mod_pool[k % mod_pool.len()],
                    next_boss_species: b_sp,
                    next_boss_weak_mask: b_weak,
                    stay_current: false,
                    is_apex,
                });
            }
        }

        self.run.route_choices = offers;
        self.populate_camp_shop();
        self.run.status = RunStatus::RouteDraft;
        events.push("Camp ready · Choose next biome route".into());
    }

    pub fn camp_swap_lead(&mut self, slot: usize) -> Vec<String> {
        if self.run.status != RunStatus::RouteDraft
            || slot >= self.team.len()
            || self.team[slot].hp <= 0
        {
            return vec![];
        }
        self.active = slot;
        let name = self.team[slot].display_name();
        vec![format!("Lead: {name}")]
    }

    pub fn pick_route(&mut self, idx: usize) -> Vec<String> {
        if self.run.status != RunStatus::RouteDraft || self.run.route_choices.is_empty() {
            return vec![];
        }
        let chosen = self.run.route_choices[idx.min(self.run.route_choices.len() - 1)].clone();
        self.run.route_choices.clear();
        self.run.camp_offers.clear();
        self.run.route_modifier = Some(chosen.modifier_id);
        if !self.run.endless {
            self.run.act = self.run.act.saturating_add(1).min(2);
            self.record_bounty_event("biome_act_clear", 1);
        }
        let glacier_shield = match self.crest_tier(2) {
            1 => 15.0,
            2 => 28.0,
            3 => 42.0,
            _ => 0.0,
        };
        if glacier_shield > 0.0 {
            self.add_shield(glacier_shield);
        }

        let mut events = Vec::new();
        if !chosen.stay_current && chosen.map_id < data().maps.len() {
            self.map = chosen.map_id;
            self.run.visited_biomes |= 1u8 << chosen.map_id;
            let map = &data().maps[self.map];
            self.x = map.width() as f32 * 0.5;
            self.y = map.height() as f32 * 0.5;
            self.run.enemies.clear();
            self.run.bullets.clear();
            self.run.hazards.clear();
            self.run.drops.clear();
            self.run.shrine_active = false;
            self.run.biome_hazard_cd = 3.5;
            self.run.roaming_cd = if chosen.modifier_id == 0 { 8.0 } else { 18.0 };
            self.spawn_biome_contraptions();
            // Spawn initial biome enemy ring so action resumes immediately.
            let init_count = 14 + (self.run.wave.min(12) as usize);
            self.spawn_pack(init_count, TAU, 6.2);
            if chosen.modifier_id == 5 {
                let _ = self.spawn_bounty_target(&mut events);
            }
            if chosen.modifier_id == 0 {
                // Shiny Habitat spawns an early roaming spirit for instant excitement.
                self.spawn_roaming_spirit(&mut events);
            }
        } else {
            // Stay in current biome (Endless) and refresh contraption cooldowns.
            let max_cd = contraption_cd_for_modifier(self.run.route_modifier);
            for c in &mut self.run.contraptions {
                c.max_cd = max_cd;
                c.cd = 0.0;
            }
        }

        let biome_name = data().maps[self.map].name.clone();
        let mod_name = data()
            .route_modifiers
            .get(chosen.modifier_id as usize)
            .map(|m| m.name.as_str())
            .unwrap_or("");
        events.push(format!("Act {} · {biome_name} ({mod_name})", self.run.act + 1));

        self.run.invuln = self.run.invuln.max(1.5);
        if chosen.modifier_id == 1 {
            // Relic Vault grants an immediate bonus Relic Draft.
            self.open_relic_draft();
            if self.run.status != RunStatus::RelicDraft {
                self.run.status = RunStatus::Fighting;
            }
        } else {
            self.run.status = RunStatus::Fighting;
        }
        events
    }

    pub(super) fn tick_biome_systems(&mut self, dt: f32, events: &mut Vec<String>) {
        // 1. Update contraption respawn timers.
        for c in &mut self.run.contraptions {
            if c.cd > 0.0 {
                c.cd = (c.cd - dt).max(0.0);
            }
        }

        // 2. Glacier Ice passive effect on Frostspire Tundra (maps[4]):
        // Enemies move slower / stay slightly chilled on the mirror-ice arena.
        if self.map == BIOME_FROST {
            for e in &mut self.run.enemies {
                if !e.boss && e.slow_t < 0.25 {
                    e.slow_t = 0.25;
                }
            }
        }

        // 3. Periodic telegraphed hazards affecting BOTH player and enemies!
        if matches!(self.map, BIOME_EMBER | BIOME_STORM) {
            self.run.biome_hazard_cd -= dt;
            if self.run.biome_hazard_cd <= 0.0 {
                let fast = if self.run.route_modifier == Some(4) { 0.75 } else { 1.0 };
                let is_ember = self.map == BIOME_EMBER;
                self.run.biome_hazard_cd = (if is_ember { 4.2 } else { 3.8 }) * fast;
                let count = if self.run.wave >= 8 { 3 } else { 2 };
                for _ in 0..count {
                    let ang = randf(&mut self.seed) * TAU;
                    let dist = 2.0 + randf(&mut self.seed) * 7.5;
                    let map = &data().maps[self.map];
                    let hx = (self.x + ang.cos() * dist).clamp(3.0, map.width() as f32 - 4.0);
                    let hy = (self.y + ang.sin() * dist).clamp(3.0, map.height() as f32 - 4.0);
                    self.run.hazards.push(Hazard {
                        kind: if is_ember { 17 } else { 18 },
                        element: if is_ember { 0 } else { 3 },
                        x: hx,
                        y: hy,
                        x2: hx,
                        y2: hy,
                        radius: if is_ember { 2.6 } else { 2.2 },
                        damage: (14.0 + self.run.wave as f32 * 2.2),
                        age: 0.0,
                        duration: if is_ember { 1.3 } else { 1.2 },
                        tick_cd: 0.0,
                        triggered: false,
                        clear_bullets: false,
                        ..Default::default()
                    });
                }
            }
        }

        // 4. Periodic roaming wild spirit spawn.
        self.tick_roaming_spawn(dt, events);
    }

    pub(super) fn trigger_contraption(&mut self, idx: usize, events: &mut Vec<String>) {
        if idx >= self.run.contraptions.len() {
            return;
        }
        let c = self.run.contraptions[idx].clone();
        if c.cd > 0.0 {
            return;
        }
        let caldera_tier = self.crest_tier(1);
        let caldera_boost = match caldera_tier { 1 => 1.20, 2 => 1.35, 3 => 1.50, _ => 1.0 };
        let caldera_cd_mult = match caldera_tier { 1 => 0.90, 2 => 0.82, 3 => 0.75, _ => 1.0 };
        let boost = (if self.run.route_modifier == Some(4) { 1.35 } else { 1.0 }) * caldera_boost;
        let max_cd = contraption_cd_for_modifier(self.run.route_modifier) * caldera_cd_mult;
        self.run.contraptions[idx].cd = max_cd;
        self.run.contraptions[idx].max_cd = max_cd;
        self.record_bounty_event("contraption_trigger", 1);
        let stats = self.stats();

        match c.kind {
            0 => {
                // Wind Chime Pillar (Breeze): radial knockback + tailwind haste
                let r = 6.2 * boost;
                let dmg = 26.0 * stats.dmg_mult * boost;
                for e in &mut self.run.enemies {
                    let dx = e.x - c.x;
                    let dy = e.y - c.y;
                    let d = dx.hypot(dy);
                    if d <= r {
                        e.hp -= dmg;
                        e.hit_flash = 0.14;
                        let inv = 1.0 / d.max(0.2);
                        e.vx += dx * inv * 10.5;
                        e.vy += dy * inv * 10.5;
                    }
                }
                self.run.haste_t = self.run.haste_t.max(4.0);
                self.run.fx.push(FxEvent {
                    kind: 16,
                    element: 5,
                    x: c.x,
                    y: c.y,
                    radius: r,
                    value: 0.0,
                    ..Default::default()
                });
                events.push("Wind Chime Pillar!".into());
            }
            1 => {
                // Ember Cluster (Caldera): big fire AoE + 45% elite/boss shield shred + Burn
                let r = 6.5 * boost;
                let dmg = 54.0 * stats.dmg_mult * boost;
                let mut break_indices = Vec::new();
                for (ei, e) in self.run.enemies.iter_mut().enumerate() {
                    if (e.x - c.x).hypot(e.y - c.y) <= r {
                        e.hp -= dmg;
                        e.burn_t = e.burn_t.max(5.0);
                        e.hit_flash = 0.16;
                        if (e.boss || e.mini_boss || e.elite) && e.shield > 0 {
                            let shred = ((e.shield_max as f32) * 0.45 * boost).ceil() as u8;
                            break_indices.push((ei, shred.max(1)));
                        }
                    }
                }
                for (ei, amt) in break_indices {
                    self.damage_break_shield(ei, amt, true);
                }
                self.run.fx.push(FxEvent {
                    kind: 16,
                    element: 0,
                    x: c.x,
                    y: c.y,
                    radius: r,
                    value: 1.0,
                    ..Default::default()
                });
                events.push("Ember Cluster detonated!".into());
            }
            2 => {
                // Resonant Icicle (Frost): projectile-clearing freeze barrier + shatter burst
                let r = 6.0 * boost;
                let dmg = 42.0 * stats.dmg_mult * boost;
                self.run.bullets.retain(|b| !(b.enemy && (b.x - c.x).hypot(b.y - c.y) <= r));
                for e in &mut self.run.enemies {
                    if (e.x - c.x).hypot(e.y - c.y) <= r {
                        e.hp -= dmg;
                        e.freeze_t = e.freeze_t.max(2.6);
                        e.slow_t = e.slow_t.max(4.5);
                        e.hit_flash = 0.16;
                    }
                }
                let glacier_bonus = match self.crest_tier(2) {
                    1 => 1.0,
                    2 => 1.8,
                    3 => 2.6,
                    _ => 0.0,
                };
                // Spawn temporary protective nova/barrier visual that clears enemy shots & shelters from Blizzard
                self.run.hazards.push(Hazard {
                    kind: 4,
                    element: 6,
                    x: c.x,
                    y: c.y,
                    radius: 4.0 * boost,
                    damage: 14.0 * stats.dmg_mult,
                    age: 0.0,
                    duration: 4.5 + glacier_bonus,
                    clear_bullets: true,
                    ..Default::default()
                });
                self.run.fx.push(FxEvent {
                    kind: 16,
                    element: 6,
                    x: c.x,
                    y: c.y,
                    radius: r,
                    value: 2.0,
                    ..Default::default()
                });
                events.push("Resonant Icicle shattered!".into());
            }
            _ => {
                // Storm Pylon (Stormvault): chain lightning to up to 10 foes + 25% Resonance & Assist
                let r = 8.5 * boost;
                let dmg = 46.0 * stats.dmg_mult * boost;
                let mut hits = 0usize;
                for e in &mut self.run.enemies {
                    if hits >= 10 {
                        break;
                    }
                    if (e.x - c.x).hypot(e.y - c.y) <= r {
                        e.hp -= dmg;
                        e.shock_t = e.shock_t.max(4.0);
                        e.hit_flash = 0.15;
                        self.run.fx.push(FxEvent {
                            kind: 1,
                            element: 3,
                            x: c.x,
                            y: c.y,
                            x2: e.x,
                            y2: e.y,
                            radius: 0.4,
                            ..Default::default()
                        });
                        hits += 1;
                    }
                }
                self.run.resonance = (self.run.resonance + 25.0).min(100.0);
                for i in 0..self.team.len().min(6) {
                    if i != self.active {
                        self.run.assist_charge[i] = (self.run.assist_charge[i] + 25.0).min(100.0);
                    }
                }
                self.run.fx.push(FxEvent {
                    kind: 16,
                    element: 3,
                    x: c.x,
                    y: c.y,
                    radius: r,
                    value: 3.0,
                    ..Default::default()
                });
                events.push("Storm Pylon discharged!".into());
            }
        }
        let counter_r = (if c.kind == 3 { 8.5 } else { 6.5 }) * boost;
        self.apply_contraption_apex_counter(c.kind, c.x, c.y, counter_r, events);
    }

    pub(super) fn biome_hazard_impact(&mut self, kind: u8, x: f32, y: f32, radius: f32, dmg: f32) {
        // Affects BOTH enemies and player!
        let enemy_dmg = dmg * 2.4;
        for e in &mut self.run.enemies {
            if (e.x - x).hypot(e.y - y) <= radius {
                e.hp -= enemy_dmg;
                e.hit_flash = 0.12;
                if kind == 17 {
                    e.burn_t = e.burn_t.max(3.5);
                } else {
                    e.shock_t = e.shock_t.max(3.5);
                }
            }
        }
        if (self.x - x).hypot(self.y - y) <= radius && self.run.invuln <= 0.0 {
            let p_dmg = (dmg * 0.45).round().max(3.0);
            self.damage_player(p_dmg);
        }
        self.run.fx.push(FxEvent {
            kind: if kind == 17 { 3 } else { 1 },
            element: if kind == 17 { 0 } else { 3 },
            x,
            y,
            x2: x,
            y2: y,
            radius,
            ..Default::default()
        });
    }

    pub(super) fn contraption_views(&self) -> Vec<ContraptionView> {
        self.run
            .contraptions
            .iter()
            .map(|c| ContraptionView {
                kind: c.kind,
                x: c.x,
                y: c.y,
                ready: c.cd <= 0.0,
                cd_ratio: (c.cd / c.max_cd.max(0.01)).clamp(0.0, 1.0),
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn three_act_route_draft_camp_swap_and_contraptions() {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        g.meta.roster[1].unlocked = true;
        g.meta.squad.push(1);
        g.enter_wild();
        assert_eq!(g.map, BIOME_BREEZE);
        assert_eq!(g.run.act, 0);
        assert_eq!(g.run.contraptions.len(), 3);

        // Defeat Act 1 mini-boss -> opens RouteDraft with 25% camp heal
        g.team[0].hp = (g.team[0].max / 2).max(1);
        g.spawn_enemy_at(4, g.x + 2.0, g.y, true, true, false);
        let ei = g.run.enemies.len() - 1;
        g.run.enemies[ei].hp = 0.0;
        let mut ev = vec![];
        g.cleanup_dead_enemies(&mut ev);
        assert_eq!(g.run.status, RunStatus::RouteDraft);
        assert_eq!(g.run.route_choices.len(), 3);
        assert!(g.team[0].hp > g.team[0].max / 2);

        // Camp lead swap works during RouteDraft
        g.act(Command::CampSwapLead(1));
        assert_eq!(g.active, 1);

        // Pick first biome route (Ember/Frost/Storm)
        let target_map = g.run.route_choices[0].map_id;
        assert!(NEW_BIOMES.contains(&target_map));
        g.act(Command::PickRoute(0));
        assert_eq!(g.map, target_map);
        assert_eq!(g.run.act, 1);
        assert_eq!(g.run.contraptions.len(), 4);
        assert!(g.run.status == RunStatus::Fighting || g.run.status == RunStatus::RelicDraft);
    }

    #[test]
    fn context_action_priority_capture_nature_shiny_and_v10_validation() {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        g.enter_wild();

        // Solo fallback: Lumen Pulse when no bench, no contraption, no roaming
        g.run.contraptions.clear();
        assert_eq!(g.context_prompt_view().kind, "pulse");
        let ev = g.act(Command::ContextAction);
        assert!(ev.iter().any(|s| s.contains("Lumen Pulse")));

        // Priority 2: Contraption triggers over assist/pulse
        g.run.contraptions.push(BiomeContraption {
            kind: 1,
            x: g.x + 1.0,
            y: g.y,
            cd: 0.0,
            max_cd: 35.0,
        });
        assert_eq!(g.context_prompt_view().kind, "contraption");
        let ev = g.act(Command::ContextAction);
        assert!(ev.iter().any(|s| s.contains("Ember Cluster")));
        assert!(g.run.contraptions[0].cd > 0.0);

        // Priority 1: Capturable shiny roaming spirit unlocks nature bitmask & shiny toggle
        g.spawn_enemy_at(6, g.x + 1.5, g.y, true, false, false);
        let ei = g.run.enemies.len() - 1;
        g.run.enemies[ei].roaming = true;
        g.run.enemies[ei].shiny = true;
        g.run.enemies[ei].nature = 3; // Hasty
        g.run.enemies[ei].hp = g.run.enemies[ei].max_hp * 0.2;
        assert_eq!(g.context_prompt_view().kind, "capture");
        let ev = g.act(Command::ContextAction);
        assert!(ev.iter().any(|s| s.contains("Captured Shiny")));
        assert!(g.meta.roster[6].unlocked);
        assert!(g.meta.roster[6].shiny_unlocked);
        assert_ne!(g.meta.roster[6].natures_unlocked & (1u8 << 3), 0);
        assert_eq!(g.run.bond_companions.len(), 1);

        // Return village: equip nature & toggle shiny, verify roundtrip & illegal save rejection
        g.act(Command::ReturnVillage);
        g.act(Command::EquipNature { sp: 6, nature: Some(3) });
        assert_eq!(g.meta.roster[6].equipped_nature, Some(3));
        g.act(Command::ToggleShiny(6));
        assert!(g.meta.roster[6].shiny_equipped);
        assert!(Game::load(&g.save()).is_some());

        // Reject forged unowned nature
        let mut env: serde_json::Value = serde_json::from_str(&g.save()).unwrap();
        let mut payload: serde_json::Value = serde_json::from_str(env["payload"].as_str().unwrap()).unwrap();
        payload["meta"]["roster"][6]["equipped_nature"] = serde_json::json!(7);
        let p_str = serde_json::to_string(&payload).unwrap();
        let ck = p_str.bytes().fold(2166136261u32, |a, b| (a ^ b as u32).wrapping_mul(16777619));
        env["payload"] = serde_json::json!(p_str);
        env["checksum"] = serde_json::json!(ck);
        assert!(Game::load(&serde_json::to_string(&env).unwrap()).is_none());
    }

    #[test]
    fn biome_hazards_affect_both_player_and_enemies() {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        g.enter_wild();
        g.map = BIOME_EMBER;
        g.run.enemies.clear();
        g.spawn_enemy_at(1, g.x + 0.8, g.y, false, false, false);
        let hp_before_e = g.run.enemies[0].hp;
        let hp_before_p = g.team[0].hp;
        g.run.invuln = 0.0;
        g.run.shield_hp = 0.0;
        g.biome_hazard_impact(17, g.x, g.y, 2.5, 20.0);
        assert!(g.run.enemies[0].hp < hp_before_e);
        assert!(g.run.enemies[0].burn_t > 0.0);
        assert!(g.team[0].hp < hp_before_p);
    }
}
