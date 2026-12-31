//! Apex Biome Lords (multi-phase regional/endless bosses with biome contraption counterplay)
//! and Camp Shop (3-stall run-shard investment inside RouteDraft).
use super::*;

pub const APEX_SPECIES: [usize; BIOME_COUNT] = [5, 8, 14, 11]; // Mistral, Cindhorn, Floeling, Sparkid

pub fn biome_lord_id(map_id: usize) -> u8 {
    match map_id {
        biome::BIOME_EMBER => 1,
        biome::BIOME_FROST => 2,
        biome::BIOME_STORM => 3,
        _ => 0,
    }
}

pub fn apex_lord_species(map_id: usize) -> usize {
    APEX_SPECIES[biome_lord_id(map_id) as usize]
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub struct CampOffer {
    /// 0 = Relic, 1 = Forge (Skill +1 or Awakening upgrade), 2 = Full Rest & Provisions
    pub kind: u8,
    pub target_id: usize,
    pub cost: u32,
    pub purchased: bool,
    pub label: String,
    pub desc: String,
}

impl Game {
    pub fn camp_budget(&self) -> u32 {
        self.run
            .earned_shards
            .saturating_sub(self.run.camp_shards_spent)
            .min(self.meta.shards)
    }

    pub(super) fn populate_camp_shop(&mut self) {
        let disc = self.camp_discount_mult();
        let price = |base: u32| ((base as f32) * disc).round().max(10.0) as u32;
        let waystation_lv = self.meta.facilities[0];
        self.run.camp_buys_left = if waystation_lv >= 2 { 2 } else { 1 };

        let mut offers = Vec::with_capacity(3);

        // Stall 0: Traveling Merchant (Rare/Legendary non-cursed relic not yet maxed)
        let owned = &self.run.relics;
        let pool: Vec<usize> = data()
            .relics
            .iter()
            .filter(|r| (r.rarity == "rare" || r.rarity == "legendary") && !owned.contains(&r.id))
            .map(|r| r.id)
            .collect();
        let fallback_pool: Vec<usize> = data()
            .relics
            .iter()
            .filter(|r| r.rarity != "cursed")
            .map(|r| r.id)
            .collect();
        let rel_id = if !pool.is_empty() {
            pool[roll(&mut self.seed, pool.len() as u32) as usize]
        } else if !fallback_pool.is_empty() {
            fallback_pool[roll(&mut self.seed, fallback_pool.len() as u32) as usize]
        } else {
            0
        };
        let rel_def = &data().relics[rel_id];
        let rel_base = if rel_def.rarity == "legendary" { 75 } else { 50 };
        offers.push(CampOffer {
            kind: 0,
            target_id: rel_id,
            cost: price(rel_base),
            purchased: false,
            label: rel_def.name.clone(),
            desc: rel_def.desc.clone(),
        });

        // Stall 1: Field Forge (Upgrade Awakening if Waystation Lv.3 or active skill ready; else Skill +1)
        let active_sp = self.active_mon().map(|m| m.id).unwrap_or(0);
        let aw_upgrade = waystation_lv >= 3
            || (self.run.awakenings[active_sp] > 0 && self.run.awaken_tiers[active_sp] == 1);
        if aw_upgrade && self.run.awakenings[active_sp] > 0 && self.run.awaken_tiers[active_sp] == 1 {
            let aw_idx = active_sp * 2 + (self.run.awakenings[active_sp] as usize - 1);
            let aw_name = data()
                .awakenings
                .get(aw_idx)
                .map(|a| a.name.clone())
                .unwrap_or_else(|| "Awakening".into());
            offers.push(CampOffer {
                kind: 1,
                target_id: active_sp,
                cost: price(55),
                purchased: false,
                label: format!("Forge: {aw_name} T2"),
                desc: "Upgrade active spirit Awakening to Tier 2".into(),
            });
        } else if let Some(slot) = self.run.active_skills.iter().find(|s| s.level < 5) {
            let sk_name = data().active_skills[slot.id].name.clone();
            let next_lv = slot.level + 1;
            offers.push(CampOffer {
                kind: 1,
                target_id: slot.id,
                cost: price(40),
                purchased: false,
                label: format!("Forge: {sk_name} Lv.{next_lv}"),
                desc: "+1 level to active skill".into(),
            });
        } else {
            offers.push(CampOffer {
                kind: 1,
                target_id: active_sp,
                cost: price(45),
                purchased: false,
                label: "Forge: Spirit Temper".into(),
                desc: "+30 Shield & +30% Resonance".into(),
            });
        }

        // Stall 2: Camp Rest & Provisions (Full heal + Act starting shield + Resonance)
        offers.push(CampOffer {
            kind: 2,
            target_id: 0,
            cost: price(25),
            purchased: false,
            label: "Full Camp Rest".into(),
            desc: "100% squad HP, +30 Shield & +25% Resonance".into(),
        });

        self.run.camp_offers = offers;
    }

    pub fn camp_buy(&mut self, idx: usize) -> Vec<String> {
        if self.run.status != RunStatus::RouteDraft
            || self.run.camp_buys_left == 0
            || idx >= self.run.camp_offers.len()
        {
            return vec![];
        }
        let offer = self.run.camp_offers[idx].clone();
        if offer.purchased {
            return vec![];
        }
        let budget = self.camp_budget();
        if budget < offer.cost {
            return vec!["Not enough run shards!".into()];
        }

        self.meta.shards -= offer.cost;
        self.run.camp_shards_spent += offer.cost;
        self.run.camp_offers[idx].purchased = true;
        self.run.camp_buys_left -= 1;

        match offer.kind {
            0 => {
                if offer.target_id < data().relics.len() {
                    self.run.relics.push(offer.target_id);
                    if self.relic_tag_counts().iter().any(|&c| c >= 2) {
                        self.meta.ever_activated_relic_set = true;
                    }
                    vec![format!("Purchased {}", offer.label)]
                } else {
                    vec![]
                }
            }
            1 => {
                if offer.label.contains("T2") && offer.target_id < PARTNERS {
                    let br = self.run.awakenings[offer.target_id];
                    self.record_awakening(offer.target_id, br, 2);
                    vec![format!("{} upgraded to T2!", offer.label)]
                } else if let Some(slot) = self.run.active_skills.iter_mut().find(|s| s.id == offer.target_id && s.level < 6) {
                    slot.level += 1;
                    if slot.level >= 6 {
                        self.meta.ever_evolved_skill = true;
                    }
                    vec![format!("Forged {}!", offer.label)]
                } else {
                    self.add_shield(30.0);
                    self.run.resonance = (self.run.resonance + 30.0).min(100.0);
                    vec!["Spirit Tempered! +30 Shield · +30% Resonance".into()]
                }
            }
            _ => {
                for m in &mut self.team {
                    if m.hp > 0 {
                        m.hp = m.max;
                    }
                }
                self.add_shield(30.0);
                self.run.resonance = (self.run.resonance + 25.0).min(100.0);
                vec!["Squad fully restored! +30 Shield · +25% Resonance".into()]
            }
        }
    }

    /// True if the player is standing inside an active Resonant Icicle shelter barrier.
    pub(super) fn inside_ice_shelter(&self) -> bool {
        self.run.hazards.iter().any(|h| {
            h.clear_bullets
                && h.element == 6
                && (h.x - self.x).hypot(h.y - self.y) <= h.radius + 0.35
        })
    }

    /// Biome-specific contraption counterplay against an active Apex Lord.
    pub(super) fn apply_contraption_apex_counter(
        &mut self,
        contraption_kind: u8,
        cx: f32,
        cy: f32,
        r: f32,
        events: &mut Vec<String>,
    ) {
        let mut countered = false;
        let mut hit_idx: Option<(usize, u8, String)> = None;
        for (ei, e) in self.run.enemies.iter_mut().enumerate() {
            let Some(lord_id) = e.apex_lord else { continue };
            if e.hp <= 0.0 || lord_id != contraption_kind {
                continue;
            }
            let dist = (e.x - cx).hypot(e.y - cy);
            let arena_wide = matches!(contraption_kind, 2 | 3) && e.channel_kind == contraption_kind + 1;
            if !arena_wide && dist > r + 4.5 {
                continue;
            }
            match contraption_kind {
                0 => {
                    if e.channel_kind == 1 {
                        e.channel_t = 0.0;
                        e.channel_kind = 0;
                    }
                    e.vuln_t = e.vuln_t.max(5.0);
                    hit_idx = Some((ei, 3, "Gale Broken! Boss Vulnerable!".into()));
                    countered = true;
                }
                1 => {
                    if e.molten_armor || e.channel_kind == 2 {
                        e.molten_armor = false;
                        e.channel_t = 0.0;
                        e.channel_kind = 0;
                        e.vuln_t = e.vuln_t.max(5.5);
                        hit_idx = Some((ei, 3, "Molten Armor Shattered!".into()));
                        countered = true;
                    }
                }
                2 => {
                    if dist <= r + 4.5 {
                        e.vuln_t = e.vuln_t.max(4.5);
                        hit_idx = Some((ei, 2, "Glacier Barrier Counter!".into()));
                        countered = true;
                    }
                }
                _ => {
                    if e.channel_kind == 4 {
                        e.channel_t = 0.0;
                        e.channel_kind = 0;
                        e.vuln_t = e.vuln_t.max(5.0);
                        e.hp -= 120.0;
                        e.hit_flash = 0.25;
                        self.run.resonance = (self.run.resonance + 30.0).min(100.0);
                        for i in 0..self.team.len().min(6) {
                            if i != self.active {
                                self.run.assist_charge[i] = (self.run.assist_charge[i] + 30.0).min(100.0);
                            }
                        }
                        hit_idx = Some((ei, 3, "Maelstrom Absorbed!".into()));
                        countered = true;
                    }
                }
            }
        }
        if let Some((ei, shred, msg)) = hit_idx {
            self.damage_break_shield(ei, shred, true);
            events.push(msg);
        }
        if countered {
            self.record_bounty_event("boss_counter", 1);
        }
    }
}

impl Enemy {
    /// Apply Apex Lord P2 transition & biome-distinct AI.
    /// Returns true if handled (channel active or Chase handled); false for generic Windup/Charge.
    #[allow(clippy::too_many_arguments)]
    pub(super) fn tick_apex_lord(
        &mut self,
        dt: f32,
        (px, py): (f32, f32),
        slow_mult: f32,
        base_dmg: f32,
        tier_spd: f32,
        serial: &mut u32,
        new_bullets: &mut Vec<Bullet>,
        new_hazards: &mut Vec<Hazard>,
        fx: &mut Vec<FxEvent>,
        pull_out: &mut (f32, f32),
        blizzard_out: &mut f32,
    ) -> bool {
        let Some(lord_id) = self.apex_lord else {
            return false;
        };
        if self.vuln_t > 0.0 {
            self.vuln_t = (self.vuln_t - dt).max(0.0);
        }
        if !self.apex_p2 && self.hp <= self.max_hp * 0.55 {
            self.apex_p2 = true;
            self.enraged = true;
            self.shield = (self.shield + (self.shield_max / 2).max(2)).min(self.shield_max);
            self.channel_t = 0.0;
            self.channel_kind = 0;
            if lord_id == 1 {
                self.molten_armor = true;
            }
            fx.push(FxEvent {
                kind: 13,
                element: creature_kind(self.species),
                x: self.x,
                y: self.y,
                radius: 5.0,
                ..Default::default()
            });
        }

        let dx = px - self.x;
        let dy = py - self.y;
        let dist = dx.hypot(dy).max(0.01);
        let elem = creature_kind(self.species);

        // Active telegraphed channel move (counterable by biome contraption!)
        if self.channel_t > 0.0 {
            let prev = self.channel_t;
            self.channel_t = (self.channel_t - dt).max(0.0);
            if lord_id == 0 && self.channel_kind == 1 && dist > 2.2 {
                pull_out.0 += -dx / dist * 1.9 * dt;
                pull_out.1 += -dy / dist * 1.9 * dt;
            }
            if lord_id == 2 && self.channel_kind == 3 {
                self.burst_cd -= dt;
                if self.burst_cd <= 0.0 {
                    self.burst_cd = 0.45;
                    *blizzard_out = (*blizzard_out).max(base_dmg * 0.65);
                }
            }
            if prev > 0.0 && self.channel_t <= 0.0 {
                let ck = self.channel_kind;
                self.channel_kind = 0;
                match ck {
                    1 => {
                        for s in 0..18 {
                            let a = (s as f32 * TAU) / 18.0;
                            *serial += 1;
                            new_bullets.push(Bullet {
                                source: self.move_source(91),
                                uid: *serial,
                                enemy: true,
                                style: 0,
                                element: elem,
                                x: self.x,
                                y: self.y,
                                vx: a.cos() * 6.2 * tier_spd,
                                vy: a.sin() * 6.2 * tier_spd,
                                radius: 0.28,
                                damage: base_dmg * 1.05,
                                pierce: 1,
                                max_age: 3.4,
                                ..Default::default()
                            });
                        }
                    }
                    2 => {
                        for k in 0..4 {
                            let a = (k as f32 * TAU) / 4.0;
                            new_hazards.push(Hazard {
                                source: self.move_source(93),
                                kind: 8,
                                element: 0,
                                x: px + a.cos() * 2.1,
                                y: py + a.sin() * 2.1,
                                radius: 1.9,
                                damage: base_dmg * 1.25,
                                duration: 0.85,
                                ..Default::default()
                            });
                        }
                    }
                    4 => {
                        for off in [
                            0.0f32,
                            std::f32::consts::FRAC_PI_4,
                            std::f32::consts::FRAC_PI_2,
                            std::f32::consts::FRAC_PI_4 * 3.0,
                        ] {
                            new_hazards.push(Hazard {
                                source: self.move_source(92),
                                kind: 6,
                                element: 3,
                                x: self.x,
                                y: self.y,
                                x2: self.x + off.cos() * 14.0,
                                y2: self.y + off.sin() * 14.0,
                                radius: 0.72,
                                damage: base_dmg * 1.25,
                                duration: 0.75,
                                ..Default::default()
                            });
                        }
                        for s in 0..14 {
                            let a = (s as f32 * TAU) / 14.0;
                            *serial += 1;
                            new_bullets.push(Bullet {
                                source: self.move_source(91),
                                uid: *serial,
                                enemy: true,
                                style: 0,
                                element: 3,
                                x: self.x,
                                y: self.y,
                                vx: a.cos() * 5.6 * tier_spd,
                                vy: a.sin() * 5.6 * tier_spd,
                                radius: 0.25,
                                damage: base_dmg * 1.0,
                                pierce: 1,
                                max_age: 3.4,
                                ..Default::default()
                            });
                        }
                    }
                    _ => {}
                }
            }
            return true;
        }

        if !matches!(self.state, EnemyState::Chase) {
            return false;
        }

        self.attack_cd -= dt * if self.apex_p2 { 1.15 } else { 1.0 };
        let spd = (if self.apex_p2 { 2.4 } else { 2.05 }) * slow_mult;
        if dist > 4.0 {
            self.x += (dx / dist) * spd * dt;
            self.y += (dy / dist) * spd * dt;
        }
        if self.attack_cd <= 0.0 {
            self.boss_phase = (self.boss_phase + 1) % 4;
            if self.apex_p2 && self.boss_phase == 3 {
                self.channel_kind = lord_id + 1;
                self.channel_t = if lord_id == 2 { 3.0 } else { 3.2 };
                self.burst_cd = 0.6;
                self.attack_cd = 3.2;
                if lord_id == 1 {
                    self.molten_armor = true;
                }
            } else {
                match self.boss_phase {
                    0 => {
                        self.state = EnemyState::Windup;
                        self.state_t = 1.4;
                        self.burst_cd = 0.0;
                        self.attack_cd = 1.7;
                    }
                    1 => {
                        self.state = EnemyState::Windup;
                        self.state_t = 0.55;
                        self.aim_x = dx / dist;
                        self.aim_y = dy / dist;
                        self.attack_cd = 1.8;
                        new_hazards.push(Hazard {
                            source: self.move_source(89),
                            kind: 3,
                            element: elem,
                            x: self.x,
                            y: self.y,
                            x2: self.x + self.aim_x * 6.8,
                            y2: self.y + self.aim_y * 6.8,
                            radius: 0.78,
                            damage: base_dmg * 1.15,
                            duration: 0.55,
                            ..Default::default()
                        });
                    }
                    _ => {
                        self.state = EnemyState::Windup;
                        self.state_t = 0.45;
                        self.burst_left = 2;
                        self.burst_cd = 0.0;
                        self.attack_cd = 1.9;
                    }
                }
            }
        }
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn camp_shop_strictly_uses_run_shards_and_waystation_discount() {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        // Give village savings that must NOT be spendable in Camp Shop
        g.meta.shards = 500;
        g.enter_wild();
        g.run.earned_shards = 15;
        g.open_route_draft(false, &mut vec![]);
        assert_eq!(g.run.camp_offers.len(), 3);
        assert_eq!(g.camp_budget(), 15);
        // Too expensive even though meta.shards is 500
        g.act(Command::CampBuy(2));
        assert_eq!(g.run.camp_shards_spent, 0);
        assert_eq!(g.meta.shards, 500);

        // Give run-earned shards -> CampBuy works and honors Waystation discount/limit
        g.run.earned_shards = 120;
        g.meta.facilities[0] = 2;
        g.open_route_draft(false, &mut vec![]);
        assert_eq!(g.run.camp_buys_left, 2);
        let rest_cost = g.run.camp_offers[2].cost;
        assert!(rest_cost < 25);
        g.act(Command::CampBuy(2));
        assert_eq!(g.run.camp_shards_spent, rest_cost);
        assert_eq!(g.run.camp_buys_left, 1);
    }

    #[test]
    fn apex_lords_p2_counterplay_and_perfect_dash_counter() {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        g.meta.tier_clears |= 1;
        g.meta.start_biome = biome::BIOME_EMBER;
        g.enter_wild();
        assert_eq!(g.map, biome::BIOME_EMBER);

        // Spawn Magma Behemoth (Ember Apex Lord, id=1)
        g.run.enemies.clear();
        g.spawn_enemy_at(apex_lord_species(biome::BIOME_EMBER), g.x + 2.0, g.y, true, false, true);
        let e = &mut g.run.enemies[0];
        e.apex_lord = Some(1);
        e.apex_p2 = true;
        e.molten_armor = true;
        e.channel_kind = 2;
        e.channel_t = 2.5;
        e.shield_max = 6;
        e.shield = 6;

        // Ember Cluster shatters Molten Armor and opens vulnerability
        let mut ev = vec![];
        g.apply_contraption_apex_counter(1, g.x, g.y, 6.5, &mut ev);
        assert!(!g.run.enemies[0].molten_armor);
        assert_eq!(g.run.enemies[0].channel_t, 0.0);
        assert!(g.run.enemies[0].vuln_t > 0.0);
        assert!(g.run.enemies[0].shield < 6);
        assert!(ev.iter().any(|s| s.contains("Shattered")));

        // Perfect Dash Counter shreds shield & emits kind 17 FX
        g.run.fx.clear();
        let before_sh = g.run.enemies[0].shield;
        let st = g.stats();
        g.perfect_dash(&st);
        assert!(g.run.fx.iter().any(|f| f.kind == 17));
        assert!(g.run.enemies[0].shield <= before_sh);
    }
}

