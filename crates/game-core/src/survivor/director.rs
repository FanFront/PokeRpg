//! Encounter schedule, threat rules and elite abilities.
use super::*;

impl Game {
    pub(super) fn pick_wave_species(&mut self, wave: u32) -> usize {
        let tier = self.run.threat_tier;
        if roll(&mut self.seed, 5) < 2 {
            8 + roll(&mut self.seed, wave.clamp(1, 4) * 2) as usize
        } else if tier >= 2 {
            roll(&mut self.seed, 8) as usize
        } else if wave <= 1 && tier == 0 {
            [4, 3, 2][roll(&mut self.seed, 3) as usize]
        } else if wave == 2 && tier == 0 {
            [4, 3, 2, 1, 0][roll(&mut self.seed, 5) as usize]
        } else if wave == 3 && tier == 0 {
            [4, 3, 2, 1, 0, 5, 6][roll(&mut self.seed, 7) as usize]
        } else {
            roll(&mut self.seed, 8) as usize
        }
    }

    fn find_spawn_pos(&mut self) -> Option<(f32, f32)> {
        self.open_point(0.0, 9.5, TAU)
    }

    pub(super) fn tick_spawning(&mut self, dt: f32, events: &mut Vec<String>) {
        let rule = rules(self.run.threat_tier);
        let wave = self.run.wave;
        let cap = self.reinforce(dt);
        let over_w = wave.saturating_sub(13) as f32;
        let eb = if self.run.endless {
            self.run.boss_kills as f32
        } else {
            0.0
        };
        let elite_cap = cap + if self.run.endless { 12 } else { 6 };
        self.run.elite_cd -= dt;
        if self.run.elite_cd <= 0.0 && self.run.enemies.len() < elite_cap {
            self.run.elite_cd = (40.0 - rule.elite_advance - over_w * 1.5 - eb * 2.5).max(12.0);
            let sp = self.pick_wave_species(wave.max(3));
            if let Some((sx, sy)) = self.find_spawn_pos() {
                self.spawn_enemy_at(sp, sx, sy, true, false, false);
                let elite = self.run.enemies.last().unwrap();
                events.push(format!(
                    "Elite {} · {}",
                    data().species[sp].name,
                    elite.affix_label()
                ));
            }
        }
        // Dynamic Wild Events (48..58s at baseline)
        self.run.event_cd -= dt;
        if self.run.event_cd <= 0.0 {
            self.run.event_cd = 48.0 - rule.event_advance + randf(&mut self.seed) * 10.0;
            let ev_roll = roll(&mut self.seed, 3 + rule.phenomenon_weight);
            if ev_roll == 0 && !self.run.shrine_active {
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
            } else if ev_roll == 1 && !self.run.enemies.iter().any(|e| e.treasure) {
                self.spawn_treasure_wisp();
                events.push("Treasure Wisp!".into());
            } else {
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
        }
        self.spawn_scheduled_boss(events);
        let interval = rule.starfall_interval;
        if interval > 0. && self.in_surge() {
            self.run.starfall_cd -= dt;
            if self.run.starfall_cd <= 0. {
                self.run.starfall_cd = interval;
                self.run.hazards.push(warning(
                    MoveSource::skill(75, 1),
                    7,
                    (self.x, self.y),
                    1.55,
                    self.enemy_scaling().dmg_base,
                ));
            }
        } else {
            self.run.starfall_cd = 0.;
        }
    }

    pub(super) fn in_surge(&self) -> bool {
        let t = self.run.elapsed % 40.;
        t >= 30. || (rules(self.run.threat_tier).extra_surge && (14.0..19.0).contains(&t))
    }

    fn spawn_scheduled_boss(&mut self, events: &mut Vec<String>) {
        let idx = self.run.mini_boss_count as usize;
        if MINI_TIMES.get(idx).is_some_and(|t| self.run.elapsed >= *t) {
            self.spawn_encounter(Some(idx), events);
        }
        if self.run.elapsed >= self.run.next_boss_time && !self.run.enemies.iter().any(|e| e.boss) {
            self.spawn_encounter(None, events);
        }
    }

    fn spawn_encounter(&mut self, slot: Option<usize>, events: &mut Vec<String>) {
        if self.run.enemies.len() >= horde::ENTITY_LIMIT {
            return;
        }
        let mini = slot.is_some();
        // A mid-run schema 7 save without a draw started with the classic bosses.
        let draw = self
            .run
            .boss_lineup
            .filter(|ids| ids.iter().all(|&sp| sp < PARTNERS))
            .unwrap_or(CLASSIC);
        let sp = if let Some(idx) = slot {
            draw[idx]
        } else {
            region_species(draw, self.run.boss_kills as usize)
        };
        let (x, y) = self.find_spawn_pos().unwrap_or((
            (self.x + 7.5).clamp(2.5, data().maps[2].width() as f32 - 2.5),
            self.y,
        ));
        self.spawn_enemy_at(sp, x, y, true, mini, !mini);
        if mini {
            self.run.mini_boss_count += 1;
            self.run.mini_boss_spawned = true;
        }
        self.run.fx.push(FxEvent {
            kind: 13,
            element: creature_kind(sp),
            x,
            y,
            radius: slot.map_or(4.5, |idx| 3.5 + idx as f32 * 0.3),
            ..Default::default()
        });
        let mut announcement = format!("Boss {} appeared!", data().species[sp].name);
        if mini {
            announcement.push_str(" · ");
            announcement.push_str(&self.run.enemies.last().unwrap().affix_label());
        }
        events.push(announcement);
    }

    pub(super) fn roll_affixes(&mut self) -> (u8, u8) {
        let tier = self.run.threat_tier;
        let pool = match tier {
            0 if self.run.wave < 4 => 2,
            0 => 4,
            1 if self.run.wave < 2 => 4,
            _ => 5,
        };
        let first = 1 + roll(&mut self.seed, pool) as u8;
        if tier == 0 || randf(&mut self.seed) >= rules(tier).double_chance {
            return (first, 0);
        }
        let second = 1 + roll(&mut self.seed, pool - 1) as u8;
        (first, second + u8::from(second >= first))
    }

    pub(super) fn volatile_blast(&mut self, e: &Enemy) {
        self.run.hazards.push(warning(
            e.move_source(75),
            0,
            (e.x, e.y),
            2.,
            self.enemy_scaling().dmg_base * 1.25,
        ));
    }

    pub(super) fn tick_affixes(&mut self, dt: f32, target: (f32, f32)) {
        let mut summons = Vec::new();
        let damage = self.enemy_scaling().dmg_base;
        for e in &mut self.run.enemies {
            if !e.elite || e.hp <= 0. || e.boss {
                continue;
            }
            e.ward_t = (e.ward_t - dt).max(0.);
            if e.break_t > 0. || e.freeze_t > 0. {
                continue;
            }
            e.affix_cd -= dt;
            if e.affix_cd > 0. {
                continue;
            }
            e.affix_cd = 5.;
            if e.has_affix(BULWARK) && e.shield > 0 {
                e.ward_t = 2.;
                self.run.fx.push(FxEvent {
                    kind: 4,
                    element: 4,
                    x: e.x,
                    y: e.y,
                    radius: 1.5,
                    ..Default::default()
                });
            }
            if e.has_affix(STORMCALLER) {
                self.run
                    .hazards
                    .push(warning(e.move_source(75), 3, target, 1.4, damage));
            }
            if e.has_affix(SUMMONER) && self.run.threat_tier > 0 {
                summons.push((e.species, e.x, e.y));
            }
        }
        for (sp, x, y) in summons {
            for dx in [-0.55, 0.55] {
                if self.run.enemies.len() >= horde::ENTITY_LIMIT - 6 {
                    return;
                }
                self.spawn_enemy_at(sp, x + dx, y, false, false, false);
                let child = self.run.enemies.last_mut().unwrap();
                child.swarm = true;
                child.max_hp *= 0.32;
                child.hp = child.max_hp;
            }
        }
    }
}

pub(super) const SWIFT: u8 = 1;
const BULWARK: u8 = 2;
pub(super) const VOLATILE: u8 = 3;
const STORMCALLER: u8 = 4;
const SUMMONER: u8 = 5;

impl Enemy {
    fn affix_label(&self) -> String {
        let name = |id| match id {
            SWIFT => "Swift",
            BULWARK => "Bulwark",
            VOLATILE => "Volatile",
            STORMCALLER => "Stormcaller",
            SUMMONER => "Summoner",
            _ => "",
        };
        if self.second_affix == 0 {
            name(self.affix).into()
        } else {
            format!("{} + {}", name(self.affix), name(self.second_affix))
        }
    }

    pub(super) fn has_affix(&self, id: u8) -> bool {
        self.affix == id || self.second_affix == id
    }
    pub(super) fn break_damage(&self) -> f32 {
        if self.has_affix(SWIFT) {
            2.25
        } else {
            1.75
        }
    }
}

// Use the hostile circular slam projection. Its impact survives the caster's death.
fn warning(
    source: MoveSource,
    element: usize,
    (x, y): (f32, f32),
    radius: f32,
    damage: f32,
) -> Hazard {
    Hazard {
        source,
        element,
        kind: 2,
        x,
        y,
        x2: 0.,
        y2: 0.,
        radius,
        damage,
        age: 0.,
        duration: 0.9,
        tick_cd: 0.,
        triggered: false,
        clear_bullets: false,
    }
}

pub(super) fn rules(tier: u8) -> &'static ThreatTierDef {
    let tiers = &data().threat_tiers;
    &tiers[(tier as usize).min(tiers.len() - 1)]
}

const CLASSIC: [usize; 3] = [6, 4, 5];

// Each column draws from a distinct set of elements. Use a private RNG so
// unrelated loot and combat rolls cannot change the scheduled encounters.
pub(super) fn lineup(mut seed: u32, tier: u8, clears: u32) -> [usize; 3] {
    if tier == 0 && clears == 0 {
        return CLASSIC;
    }
    let pools: [&[usize]; 3] = match tier {
        0 => [
            &[2, 6, 10, 14],
            &[0, 4, 8, 12],
            &[1, 3, 5, 7, 9, 11, 13, 15],
        ],
        1 => [
            &[1, 2, 9, 10],
            &[3, 6, 11, 14],
            &[0, 4, 5, 7, 8, 12, 13, 15],
        ],
        _ => [
            &[0, 5, 8, 13],
            &[1, 4, 9, 12],
            &[2, 3, 6, 7, 10, 11, 14, 15],
        ],
    };
    seed ^= clears.wrapping_mul(0x9e3779b9);
    pools.map(|pool| pool[roll(&mut seed, pool.len() as u32) as usize])
}

fn region_species(draw: [usize; 3], kills: usize) -> usize {
    (0..PARTNERS)
        .map(|i| (draw[2] + i * 5) % PARTNERS)
        .filter(|sp| !draw[..2].contains(sp))
        .nth(kills % (PARTNERS - 2))
        .unwrap()
}

pub(super) fn spiral_step(elem: usize) -> f32 {
    match elem {
        0 | 3 => 0.46,
        1 | 6 => -0.28,
        2 | 4 => 0.24,
        7 => -0.42,
        _ => 0.34,
    }
}

// Keep all super-effective attacks. Fill teaching slots with neutral elements
// in a fixed order, including for Light which has no natural counter.
pub(super) fn boss_weakness(kind: usize) -> u8 {
    let mut mask = 0u8;
    for atk in 0..8 {
        if type_mult(atk, kind) > 1. {
            mask |= 1 << atk;
        }
    }
    for offset in 1..8 {
        if mask.count_ones() >= 3 {
            break;
        }
        let atk = (kind + offset) % 8;
        if type_mult(atk, kind) == 1. {
            mask |= 1 << atk;
        }
    }
    mask
}

#[cfg(test)]
mod tests {
    use super::*;
    fn arena(tier: u8) -> Game {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        g.meta.selected_threat = tier;
        g.meta.threat_unlocked = tier;
        g.enter_wild();
        g.run.enemies.clear();
        g
    }

    #[test]
    fn seeded_schedule_and_elemental_weaknesses() {
        assert_eq!(lineup(27, 0, 0), CLASSIC);
        for tier in 0..3 {
            let mut g = arena(tier);
            let mut seen = [false; PARTNERS];
            for seed in 0..128 {
                let draw = lineup(seed, tier, 1);
                assert_eq!(draw, lineup(seed, tier, 1));
                g.run.boss_lineup = Some(draw);
                g.run.enemies.clear();
                g.run.mini_boss_count = 0;
                for (i, time) in [150., 330., 480.].into_iter().enumerate() {
                    g.run.elapsed = time;
                    g.spawn_scheduled_boss(&mut vec![]);
                    let e = &g.run.enemies[i];
                    assert_eq!(e.species, draw[i]);
                    assert_eq!(e.boss, i == 2);
                    let kind = creature_kind(e.species);
                    assert!(!draw[..i].iter().any(|&sp| creature_kind(sp) == kind));
                    seen[e.species] = true;
                    assert!(e.weak_mask.count_ones() >= 3);
                    for atk in 0..8 {
                        let weak = e.weak_mask & (1 << atk) != 0;
                        assert!(!weak || (atk != kind && type_mult(atk, kind) >= 1.));
                        assert!(weak || type_mult(atk, kind) <= 1.);
                    }
                }
                let mut used = draw[..2].to_vec();
                for n in 0..PARTNERS - 2 {
                    let sp = region_species(draw, n);
                    assert!(!used.contains(&sp));
                    used.push(sp);
                }
            }
            assert!(seen.into_iter().all(|x| x));
        }
    }

    #[test]
    fn regional_phases_keep_hostile_sources() {
        for sp in 0..PARTNERS {
            for phase in 0..4 {
                let mut g = arena(2);
                g.spawn_enemy_at(sp, g.x + 5., g.y, true, false, true);
                let e = &mut g.run.enemies[0];
                e.boss_phase = (phase + 3) % 4;
                e.attack_cd = 0.;
                let uid = e.uid;
                let stats = g.stats();
                g.tick_enemies(0.05, &stats);
                g.tick_enemies(0.05, &stats);
                let mut frame = vec![];
                g.pack_moves(&mut frame, &stats);
                let expected = [88., 89., 91., 92.][phase as usize];
                assert!(frame.chunks_exact(16).any(|r| r[0] == expected
                    && r[2] == 1.
                    && r[3] == creature_kind(sp) as f32
                    && r[13] == uid as f32));
            }
        }
    }

    fn elite(affix: u8, second: u8) -> Game {
        let mut g = arena(2);
        g.spawn_enemy_at(0, g.x + 4., g.y, true, false, false);
        let e = &mut g.run.enemies[0];
        e.affix = affix;
        e.second_affix = second;
        e.affix_cd = 0.;
        e.attack_cd = 0.;
        g
    }

    #[test]
    fn swift_and_bulwark_counterplay() {
        let mut g = elite(SWIFT, BULWARK);
        let mut plain = elite(0, 0);
        g.tick_affixes(0.05, (0., 0.));
        for a in [&mut g, &mut plain] {
            a.tick_enemies(0.05, &a.stats());
        }
        let e = &g.run.enemies[0];
        assert_eq!(e.state, EnemyState::Windup);
        assert!(e.state_t < plain.run.enemies[0].state_t);
        assert!(e.x < plain.run.enemies[0].x);
        let hit = |a: &mut Game| {
            let hp = a.run.enemies[0].hp;
            a.apply_enemy_damage(0, 8., 0, true);
            hp - a.run.enemies[0].hp
        };
        assert!(hit(&mut g) < hit(&mut plain));
        for a in [&mut g, &mut plain] {
            a.damage_break_shield(0, 99, true);
        }
        assert_eq!(g.run.enemies[0].ward_t, 0.);
        assert!(hit(&mut g) > hit(&mut plain));
    }

    fn check_warning(g: &mut Game, owner: u32) {
        let mut frame = vec![];
        g.pack_moves(&mut frame, &g.stats());
        assert!(frame.chunks_exact(16).any(|r| r[0] == 75.
            && r[2] == 1.
            && r[4] == 1.
            && r[5] == 0.
            && r[13] == owner as f32));
    }

    #[test]
    fn storm_and_death_warning_survive_owner_and_reward_dash() {
        let mut g = elite(STORMCALLER, VOLATILE);
        let uid = g.run.enemies[0].uid;
        g.tick_affixes(0.05, (g.x + 1., g.y));
        assert_eq!(g.run.hazards[0].x, g.x + 1.);
        check_warning(&mut g, uid);
        g.run.hazards.clear();
        g.run.enemies[0].hp = 0.;
        g.run.enemies[0].x = g.x;
        g.cleanup_dead_enemies(&mut vec![]);
        check_warning(&mut g, uid);
        g.run.invuln = 0.;
        let hp = g.team[0].hp;
        g.tick_hazards(0.8, &g.stats());
        assert_eq!(g.team[0].hp, hp);
        g.run.dash_t = 0.1;
        g.tick_hazards(0.11, &g.stats());
        assert!(g.run.perfect_dash_cd > 0.);
        assert_eq!(g.team[0].hp, hp);
        assert!(g.run.hazards.is_empty());
    }

    #[test]
    fn summons_reserve_boss_slots() {
        let mut g = elite(SUMMONER, 0);
        g.tick_affixes(0.05, (0., 0.));
        assert_eq!(g.run.enemies.len(), 3);
        assert!(g.run.enemies[1..]
            .iter()
            .all(|e| e.swarm && !e.elite && e.hp < g.run.enemies[0].hp * 0.15));
        g.run
            .enemies
            .resize(horde::ENTITY_LIMIT - 7, g.run.enemies[1].clone());
        g.tick_affixes(5., (0., 0.));
        assert_eq!(g.run.enemies.len(), horde::ENTITY_LIMIT - 6);
        g.run
            .enemies
            .resize(horde::ENTITY_LIMIT, g.run.enemies[1].clone());
        g.tick_affixes(5., (0., 0.));
        g.spawn_treasure_wisp();
        assert_eq!(g.run.enemies.len(), horde::ENTITY_LIMIT);
    }

    #[test]
    fn surge_pressure_and_dual_affix_odds() {
        let mut doubles = [0; 3];
        for tier in 0..3 {
            let mut g = arena(tier);
            g.run.elapsed = 15.;
            assert_eq!(g.in_surge(), tier > 0);
            g.run.elapsed = 31.;
            g.tick_spawning(0.05, &mut vec![]);
            if tier == 2 {
                check_warning(&mut g, 0);
            } else {
                assert!(g.run.hazards.is_empty());
            }
            let mut seen = [false; 6];
            for _ in 0..500 {
                let (a, b) = g.roll_affixes();
                assert_ne!(a, b);
                seen[a as usize] = true;
                doubles[tier as usize] += usize::from(b > 0);
            }
            assert_eq!(seen[5], tier == 2);
        }
        assert!(doubles[0] == 0 && doubles[1] > 0 && doubles[2] > doubles[1]);
    }

    #[test]
    fn threat_increases_relic_quality_and_event_frequency() {
        let mut high = [0; 3];
        for tier in 0..3 {
            let mut g = arena(tier);
            g.run.event_cd = 0.;
            g.run.elite_cd = 0.;
            g.tick_spawning(0.05, &mut vec![]);
            assert_eq!(g.run.elite_cd, 40. - rules(tier).elite_advance);
            assert!((48.0..=58.0).contains(&(g.run.event_cd + rules(tier).event_advance)));
            g.seed = 1234;
            for _ in 0..1000 {
                g.open_relic_draft();
                high[tier as usize] += g
                    .run
                    .relic_choices
                    .iter()
                    .filter(|&&id| {
                        matches!(data().relics[id].rarity.as_str(), "rare" | "legendary")
                    })
                    .count();
            }
        }
        assert!(high[0] < high[1] && high[1] < high[2]);
    }

    #[test]
    fn missing_director_fields_resume_classic_schedule() {
        let g = elite(SWIFT, 0);
        let mut old = serde_json::to_value(&g.run).unwrap();
        for key in ["boss_lineup", "starfall_cd"] {
            old.as_object_mut().unwrap().remove(key);
        }
        for key in ["ward_t", "affix_cd", "second_affix"] {
            old["enemies"][0].as_object_mut().unwrap().remove(key);
        }
        let mut restored = arena(0);
        restored.run = serde_json::from_value(old).unwrap();
        assert_eq!(restored.run.enemies[0].second_affix, 0);
        restored.run.elapsed = 150.;
        restored.spawn_scheduled_boss(&mut vec![]);
        assert_eq!(restored.run.enemies[1].species, 6);
        assert_eq!(
            Game::load(&g.save()).unwrap().run.boss_lineup,
            g.run.boss_lineup
        );
    }
}
