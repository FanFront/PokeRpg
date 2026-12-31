//! Combat execution hooks for all 32 Spirit Awakenings and 6 Build Keystones.
use super::*;

impl Game {
    pub(crate) fn keystone_echo_cast(&mut self, id: usize, lv: u8, dmg: f32) {
        if self.has_keystone(0) && self.run.echo_casts.len() < 8 {
            self.run.echo_casts.push((id, lv, dmg, 0.28));
        }
    }

    pub(crate) fn trigger_aegis_shockwave(&mut self, x: f32, y: f32, elem: usize, dmg: f32) {
        if !self.has_keystone(3) || self.run.shield_hp <= 0.0 || self.run.aegis_wave_icd > 0.0 {
            return;
        }
        self.run.aegis_wave_icd = 0.55;
        let radius = 2.6;
        self.run.fx.push(FxEvent {
            kind: 4,
            element: elem,
            x,
            y,
            radius,
            ..Default::default()
        });
        let hits: Vec<usize> = self
            .run
            .enemies
            .iter()
            .enumerate()
            .filter(|(_, e)| e.hp > 0.0 && (e.x - x).hypot(e.y - y) <= radius)
            .map(|(i, _)| i)
            .collect();
        for ei in hits {
            self.apply_enemy_damage_from(ei, dmg.max(12.0), elem, false, DamageSource::Keystone(3));
        }
    }

    pub(crate) fn trigger_shatter_storm(&mut self, x: f32, y: f32, elem: usize, is_major: bool, stats: &Stats) {
        if !self.has_keystone(5) || !is_major {
            return;
        }
        let overloaded = self.keystone_overloaded();
        self.run.resonance = (self.run.resonance + 35.0 * stats.res_mult).min(100.0);
        let radius = if overloaded { 8.0 } else { 6.0 };
        let dmg = (if overloaded { 68.0 } else { 46.0 }) * stats.dmg_mult;
        self.run.fx.push(FxEvent {
            kind: 13,
            element: elem,
            x,
            y,
            radius,
            value: 1.0,
            ..Default::default()
        });
        let hits: Vec<usize> = self
            .run
            .enemies
            .iter()
            .enumerate()
            .filter(|(_, e)| e.hp > 0.0 && (e.x - x).hypot(e.y - y) <= radius)
            .map(|(i, _)| i)
            .collect();
        for ei in hits {
            self.apply_enemy_damage_from(ei, dmg, elem, false, DamageSource::Keystone(5));
        }
        if overloaded {
            self.spawn_drop(2, 18, x, y, 1);
        }
    }

    pub(crate) fn tick_keystone_and_awaken_timers(
        &mut self,
        dt: f32,
        stats: &Stats,
        events: &mut Vec<String>,
    ) {
        self.run.on_field_t += dt;
        self.run.aegis_wave_icd = (self.run.aegis_wave_icd - dt).max(0.0);
        self.run.aegis_overload_icd = (self.run.aegis_overload_icd - dt).max(0.0);

        // Lone Mastery queued echo casts
        if !self.run.echo_casts.is_empty() {
            let mut ready = vec![];
            let mut i = 0;
            while i < self.run.echo_casts.len() {
                self.run.echo_casts[i].3 -= dt;
                if self.run.echo_casts[i].3 <= 0.0 {
                    ready.push(self.run.echo_casts.swap_remove(i));
                } else {
                    i += 1;
                }
            }
            for (id, lv, dmg, _) in ready {
                let _ = self.cast_active_skill(id, lv, dmg, stats);
            }
        }

        // Gale Relay echo turret
        if self.run.relay_echo_t > 0.0 {
            self.run.relay_echo_t = (self.run.relay_echo_t - dt).max(0.0);
            self.run.relay_echo_cd -= dt;
            if self.run.relay_echo_cd <= 0.0 {
                self.run.relay_echo_cd = 0.45;
                if let Some(sp) = self.run.relay_echo_sp {
                    let elem = data().species.get(sp).map(|s| s.kind).unwrap_or(0);
                    let (ex, ey) = (self.run.relay_echo_x, self.run.relay_echo_y);
                    if let Some((_, tx, ty)) = self.nearest_enemy(10.0) {
                        let ang = (ty - ey).atan2(tx - ex);
                        self.push_bullet(Bullet {
                            source: MoveSource::reaction(),
                            uid: 0,
                            enemy: false,
                            style: 1,
                            element: elem,
                            x: ex,
                            y: ey,
                            vx: ang.cos() * 10.5,
                            vy: ang.sin() * 10.5,
                            radius: 0.28,
                            damage: 22.0 * stats.dmg_mult,
                            pierce: 1,
                            age: 0.0,
                            max_age: 1.1,
                            ..Default::default()
                        });
                    }
                }
            }
        }

        // Aegis Pact passive shield regen
        if self.has_keystone(3) {
            let regen = if self.keystone_overloaded() { 6.0 } else { 4.0 };
            self.add_shield(regen * dt);
        }

        // Frenzy Trial countdown
        if self.run.frenzy_trial_t > 0.0 {
            self.run.frenzy_trial_t = (self.run.frenzy_trial_t - dt).max(0.0);
            if self.run.frenzy_trial_t == 0.0 && self.run.status == RunStatus::Fighting {
                self.meta.shrine_pacts_completed = self.meta.shrine_pacts_completed.saturating_add(1);
                self.run.earned_shards += 25;
                self.meta.shards += 25;
                self.meta.total_shards_earned += 25;
                // Upgrade an awakening if possible, else +20% bonus dmg
                let active_sp = self.active_mon().map(|m| m.id).unwrap_or(0);
                if self.run.awakenings[active_sp] > 0 && self.run.awaken_tiers[active_sp] == 1 {
                    let br = self.run.awakenings[active_sp];
                    self.record_awakening(active_sp, br, 2);
                } else if let Some(m) = self.team.iter().find(|m| m.hp > 0 && self.run.awakenings[m.id] == 0) {
                    let br = 1 + (roll(&mut self.seed, 2) as u8);
                    self.record_awakening(m.id, br, 1);
                } else {
                    self.run.bonus_dmg += 0.20;
                }
                self.open_relic_draft_tier(2);
                events.push("Frenzy Trial Complete! +25 Shards & Legendary Relic!".into());
            }
        }

        // Periodic Awakening effects (every 1.2s)
        self.run.awaken_tick_cd -= dt;
        if self.run.awaken_tick_cd <= 0.0 {
            self.run.awaken_tick_cd = 1.2;
            let (px, py) = (self.x, self.y);
            // Dewfin B: periodic bullet-clearing wave
            if self.has_awaken(1, 2) > 0 {
                let before = self.run.bullets.len();
                self.run.bullets.retain(|b| !b.enemy || (b.x - px).hypot(b.y - py) > 3.2);
                if self.run.bullets.len() < before {
                    self.run.fx.push(FxEvent { kind: 4, element: 1, x: px, y: py, radius: 3.2, ..Default::default() });
                }
            }
            // Craglet B T2: moving slowly builds bonus shield
            if self.has_awaken(4, 2) >= 2 && !self.run.moving {
                self.add_shield(8.0);
            }
            // Frostel B: permanent slowing frost ring (+ T2 break shred)
            let frost_b = self.has_awaken(6, 2);
            if frost_b > 0 {
                let r = 3.6;
                let hits: Vec<usize> = self
                    .run
                    .enemies
                    .iter()
                    .enumerate()
                    .filter(|(_, e)| e.hp > 0.0 && (e.x - px).hypot(e.y - py) <= r)
                    .map(|(i, _)| i)
                    .collect();
                for ei in hits {
                    self.run.enemies[ei].chill_t = self.run.enemies[ei].chill_t.max(2.0);
                    if frost_b >= 2 {
                        self.damage_break_shield(ei, 1, false);
                    }
                    self.apply_enemy_damage_from(ei, 10.0 * stats.dmg_mult, 6, true, DamageSource::Awakening(6));
                }
            }
            // Cindhorn B T2: shielded emits fire waves
            if self.has_awaken(8, 2) >= 2 && self.run.shield_hp > 0.0 {
                let hits: Vec<usize> = self
                    .run
                    .enemies
                    .iter()
                    .enumerate()
                    .filter(|(_, e)| e.hp > 0.0 && (e.x - px).hypot(e.y - py) <= 3.5)
                    .map(|(i, _)| i)
                    .collect();
                for ei in hits {
                    self.apply_enemy_damage_from(ei, 16.0 * stats.dmg_mult, 0, false, DamageSource::Awakening(8));
                }
                self.run.fx.push(FxEvent { kind: 4, element: 0, x: px, y: py, radius: 3.5, ..Default::default() });
            }
            // Pinclet B: periodic auto-guard wave (+ T2 refresh squad assist)
            let pinc_b = self.has_awaken(9, 2);
            if pinc_b > 0 && self.active_mon().is_some_and(|m| m.id == 9) {
                self.add_shield(5.0);
                if pinc_b >= 2 {
                    for i in 0..self.team.len().min(6) {
                        if i != self.active && self.team[i].hp > 0 {
                            self.run.assist_charge[i] = (self.run.assist_charge[i] + 15.0).min(100.0);
                        }
                    }
                }
            }
            // Sparkid B: close-range shock aura shreds break shields
            if self.has_awaken(11, 2) > 0 && self.active_mon().is_some_and(|m| m.id == 11) {
                let hits: Vec<usize> = self
                    .run
                    .enemies
                    .iter()
                    .enumerate()
                    .filter(|(_, e)| e.hp > 0.0 && (e.x - px).hypot(e.y - py) <= 2.8)
                    .map(|(i, _)| i)
                    .collect();
                for ei in hits {
                    self.damage_break_shield(ei, 1, false);
                    self.apply_enemy_damage_from(ei, 12.0 * stats.dmg_mult, 3, false, DamageSource::Awakening(11));
                }
            }
            // Chimlet B: bench Chimlet auto-marks nearby enemies
            if self.has_awaken(15, 2) > 0 && self.team.iter().any(|m| m.id == 15 && m.hp > 0) {
                if let Some((ei, _, _)) = self.nearest_enemy(9.0) {
                    self.run.enemies[ei].mark_t = self.run.enemies[ei].mark_t.max(4.0);
                }
            }
        }
    }

    pub(crate) fn on_awaken_reaction(&mut self, x: f32, y: f32, elem: usize, dmg: f32, stats: &Stats) {
        // Kindlet B: reactions restore Resonance & fire homing ember
        let kin_b = self.has_awaken(0, 2);
        if kin_b > 0 {
            self.run.resonance = (self.run.resonance + 5.0 * stats.res_mult).min(100.0);
            if let Some((_, tx, ty)) = self.nearest_enemy(10.0) {
                let ang = (ty - y).atan2(tx - x);
                self.push_bullet(Bullet {
                    source: MoveSource::reaction(),
                    uid: 0,
                    enemy: false,
                    style: 1,
                    element: 0,
                    x,
                    y,
                    vx: ang.cos() * 10.0,
                    vy: ang.sin() * 10.0,
                    radius: 0.24,
                    damage: (dmg * 0.45).max(10.0),
                    homing: true,
                    max_age: 1.0,
                    ..Default::default()
                });
            }
        }
        // Kindlet A T2: burning reactions chain a fire ring
        if self.has_awaken(0, 1) >= 2 && elem == 0 {
            self.run.fx.push(FxEvent { kind: 4, element: 0, x, y, radius: 2.8, ..Default::default() });
        }
        // Frostel A T2: Shatter launches freezing shards
        if self.has_awaken(6, 1) >= 2 && elem == 6 {
            for k in 0..4 {
                let ang = (k as f32 / 4.0) * TAU;
                self.push_bullet(Bullet {
                    source: MoveSource::reaction(),
                    uid: 0,
                    enemy: false,
                    style: 5,
                    element: 6,
                    x,
                    y,
                    vx: ang.cos() * 8.0,
                    vy: ang.sin() * 8.0,
                    radius: 0.22,
                    damage: (dmg * 0.4).max(8.0),
                    chill: true,
                    max_age: 0.9,
                    ..Default::default()
                });
            }
        }
        // Mistral B T2: bonus swirl damage on reaction
        if self.has_awaken(5, 2) >= 2 {
            let hits: Vec<usize> = self
                .run
                .enemies
                .iter()
                .enumerate()
                .filter(|(_, e)| e.hp > 0.0 && (e.x - x).hypot(e.y - y) <= 3.0)
                .map(|(i, _)| i)
                .collect();
            for ei in hits.into_iter().take(4) {
                self.apply_enemy_damage_from(ei, 14.0 * stats.dmg_mult, 5, true, DamageSource::Awakening(5));
            }
        }
    }

    pub(crate) fn on_awaken_crit(&mut self, x: f32, y: f32, elem: usize, dmg: f32) {
        // Mistral A: crits launch piercing wind blade
        if self.has_awaken(5, 1) > 0 && self.run.bullets.len() < 260 {
            let ang = randf(&mut self.seed) * TAU;
            self.push_bullet(Bullet {
                source: MoveSource::reaction(),
                uid: 0,
                enemy: false,
                style: 7,
                element: 5,
                x,
                y,
                vx: ang.cos() * 11.0,
                vy: ang.sin() * 11.0,
                radius: 0.28,
                damage: (dmg * 0.45).max(10.0),
                pierce: 2,
                max_age: 0.85,
                ..Default::default()
            });
        }
        // Zipkit A T2: crits call lightning strike
        if self.has_awaken(3, 1) >= 2 && elem == 3 {
            self.run.fx.push(FxEvent { kind: 4, element: 3, x, y, radius: 1.8, ..Default::default() });
        }
    }

    pub(crate) fn on_awaken_break(&mut self, x: f32, y: f32, stats: &Stats) {
        // Craglet A T2: breaking a foe rains boulders
        if self.has_awaken(4, 1) >= 2 {
            let hits: Vec<usize> = self
                .run
                .enemies
                .iter()
                .enumerate()
                .filter(|(_, e)| e.hp > 0.0 && (e.x - x).hypot(e.y - y) <= 6.0)
                .map(|(i, _)| i)
                .collect();
            for ei in hits.into_iter().take(6) {
                self.apply_enemy_damage_from(ei, 28.0 * stats.dmg_mult, 4, false, DamageSource::Awakening(4));
            }
        }
        // Sparkid B T2: breaking a foe unleashes a Storm Shears burst
        if self.has_awaken(11, 2) >= 2 {
            self.run.fx.push(FxEvent { kind: 4, element: 3, x, y, radius: 4.0, ..Default::default() });
            let hits: Vec<usize> = self
                .run
                .enemies
                .iter()
                .enumerate()
                .filter(|(_, e)| e.hp > 0.0 && (e.x - x).hypot(e.y - y) <= 4.0)
                .map(|(i, _)| i)
                .collect();
            for ei in hits {
                self.apply_enemy_damage_from(ei, 32.0 * stats.dmg_mult, 3, false, DamageSource::Awakening(11));
            }
        }
    }

    pub(crate) fn on_awaken_kill(&mut self, x: f32, y: f32, was_poisoned: bool, stats: &Stats) {
        // Briar A: poisoned foes burst into spore cloud on defeat
        if self.has_awaken(2, 1) > 0 && was_poisoned {
            self.run.hazards.push(Hazard {
                source: MoveSource::reaction(),
                kind: 1,
                element: 2,
                x,
                y,
                radius: 2.0,
                damage: 14.0 * stats.dmg_mult,
                duration: 2.6,
                ..Default::default()
            });
        }
        // Briar B: every 4th kill heals & pulses leaf ring
        if self.has_awaken(2, 2) > 0 && self.run.kills % 4 == 0 {
            if let Some(m) = self.team.get_mut(self.active) {
                if m.hp > 0 {
                    m.hp = (m.hp + 2).min(m.max);
                }
            }
            self.run.fx.push(FxEvent { kind: 4, element: 2, x: self.x, y: self.y, radius: 2.8, ..Default::default() });
            if self.has_awaken(2, 2) >= 2 && self.run.bullets.len() < 260 {
                for k in 0..4 {
                    let ang = (k as f32 / 4.0) * TAU;
                    self.push_bullet(Bullet {
                        source: MoveSource::reaction(),
                        uid: 0,
                        enemy: false,
                        style: 1,
                        element: 2,
                        x: self.x,
                        y: self.y,
                        vx: ang.cos() * 9.0,
                        vy: ang.sin() * 9.0,
                        radius: 0.2,
                        damage: 16.0 * stats.dmg_mult,
                        pierce: 2,
                        max_age: 0.8,
                        ..Default::default()
                    });
                }
            }
        }
        // Sparkid A: kills reset dash
        if self.has_awaken(11, 1) > 0 && self.active_mon().is_some_and(|m| m.id == 11) {
            self.run.dash_cd = 0.0;
        }
    }

    pub(crate) fn on_awaken_dash(&mut self, stats: &Stats) {
        let (px, py) = (self.x, self.y);
        // Cindhorn B: shield on dash
        if self.has_awaken(8, 2) > 0 {
            self.add_shield(12.0);
        }
        // Cindhorn A T2: dash triggers volcanic burst
        if self.has_awaken(8, 1) >= 2 {
            self.run.fx.push(FxEvent { kind: 4, element: 0, x: px, y: py, radius: 3.0, ..Default::default() });
            let hits: Vec<usize> = self
                .run
                .enemies
                .iter()
                .enumerate()
                .filter(|(_, e)| e.hp > 0.0 && (e.x - px).hypot(e.y - py) <= 3.0)
                .map(|(i, _)| i)
                .collect();
            for ei in hits {
                self.apply_enemy_damage_from(ei, 26.0 * stats.dmg_mult, 0, false, DamageSource::Awakening(8));
            }
        }
        // Zipkit B T2: shock afterimage on dash
        if self.has_awaken(3, 2) >= 2 {
            self.run.hazards.push(Hazard {
                source: MoveSource::reaction(),
                kind: 1,
                element: 3,
                x: px,
                y: py,
                radius: 2.2,
                damage: 16.0 * stats.dmg_mult,
                duration: 1.5,
                ..Default::default()
            });
        }
    }

    pub(crate) fn on_awaken_ult(&mut self, stats: &Stats) {
        // Luminel A: refund 20% resonance (+ T2 rapid CDR)
        let lum_a = self.has_awaken(7, 1);
        if lum_a > 0 && self.active_mon().is_some_and(|m| m.id == 7) {
            self.run.resonance = self.run.resonance.max(20.0);
            if lum_a >= 2 {
                self.run.ult_cdr_t = self.run.ult_cdr_t.max(5.0);
            }
        }
        // Kindlet B T2: post-ult meteor burst
        if self.has_awaken(0, 2) >= 2 {
            self.run.ult_cdr_t = self.run.ult_cdr_t.max(4.0);
        }
        // Sporelet B T2: detonate familiars around field
        if self.has_awaken(10, 2) >= 2 {
            let positions: Vec<(f32, f32)> = self
                .run
                .hazards
                .iter()
                .filter(|h| h.kind == 10)
                .map(|h| (h.x, h.y))
                .collect();
            for (hx, hy) in positions {
                self.run.fx.push(FxEvent { kind: 4, element: 2, x: hx, y: hy, radius: 2.6, ..Default::default() });
                let hits: Vec<usize> = self
                    .run
                    .enemies
                    .iter()
                    .enumerate()
                    .filter(|(_, e)| e.hp > 0.0 && (e.x - hx).hypot(e.y - hy) <= 2.6)
                    .map(|(i, _)| i)
                    .collect();
                for ei in hits {
                    self.apply_enemy_damage_from(ei, 24.0 * stats.dmg_mult, 2, false, DamageSource::Awakening(10));
                }
            }
        }
    }

    pub(crate) fn on_awaken_level_up(&mut self, stats: &Stats) {
        // Luminel B T2: level-ups drop light pillars
        if self.has_awaken(7, 2) >= 2 {
            let (px, py) = (self.x, self.y);
            self.run.fx.push(FxEvent { kind: 4, element: 7, x: px, y: py, radius: 5.5, ..Default::default() });
            let hits: Vec<usize> = self
                .run
                .enemies
                .iter()
                .enumerate()
                .filter(|(_, e)| e.hp > 0.0 && (e.x - px).hypot(e.y - py) <= 5.5)
                .map(|(i, _)| i)
                .collect();
            for ei in hits {
                self.apply_enemy_damage_from(ei, 36.0 * stats.dmg_mult, 7, false, DamageSource::Awakening(7));
            }
        }
    }
}
