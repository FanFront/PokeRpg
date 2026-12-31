//! A read-only projection of combat. Attack ownership is captured at creation,
//! not resolved against the currently equipped loadout when damage arrives.
use super::*;

type Row = [f32; 16];
const PROJECTILE: u8 = 0;
const CIRCLE: u8 = 1;
const SEGMENT: u8 = 2;
const SECTOR: u8 = 3;
const WARNING: u8 = 0;
const ACTIVE: u8 = 1;
const IMPACT: u8 = 2;

#[derive(Clone, Copy, Default, Debug, Serialize, Deserialize, PartialEq)]
pub struct MoveSource {
    id: u8,
    level: u8,
    owner: u32,
    flags: u8,
    // Local render identity only. Never consume the simulation serial or RNG.
    #[serde(skip)]
    instance: u32,
}

// IDs 66–96 are reserved for hostile moves and reactions in existing saves.
pub(super) fn spirit_offset(id: usize) -> Option<usize> {
    match id {
        18..=65 => Some(id - 18),
        97..=108 => Some(48 + id - 97),
        _ => None,
    }
}

impl MoveSource {
    pub(super) fn is_fault_lance(self) -> bool {
        self.id == 98
    }

    pub(super) fn is_resin(self) -> bool {
        matches!(self.id, 100..=102)
    }

    pub(super) fn skill(id: usize, level: u8) -> Self {
        Self {
            id: id as u8,
            level,
            ..Default::default()
        }
    }

    pub(super) fn spirit(species: usize, evo: u8, action: u8) -> Self {
        Self {
            owner: 1 + species as u32,
            ..Self::skill(if species < 16 { 18 + species * 3 } else { 97 + (species - 16) * 3 } + action as usize, evo + 1)
        }
    }

    pub(super) fn reaction() -> Self {
        Self::skill(95, 1)
    }
    pub(super) fn counter() -> Self {
        Self::skill(96, 1)
    }

    pub(super) fn shrapnel(self) -> Self {
        Self {
            id: if self.flags & 2 != 0 { 94 } else { 87 },
            ..self
        }
    }

    pub(super) fn hostile(self) -> bool {
        (66..=94).contains(&self.id)
    }

    pub(super) fn damage_source(self, active_species: usize) -> DamageSource {
        if (self.id as usize) < ACTIVE_SKILLS && self.owner == 0 && self.level > 0 {
            DamageSource::ActiveSkill(self.id as usize)
        } else if let Some(offset) = spirit_offset(self.id as usize) {
            DamageSource::Spirit(offset / 3)
        } else if self.id == 95 {
            DamageSource::Reaction
        } else if self.id == 96 {
            DamageSource::Other
        } else {
            DamageSource::Spirit(active_species.min(PARTNERS - 1))
        }
    }

    #[allow(clippy::too_many_arguments)]
    fn row(
        self,
        element: usize,
        shape: u8,
        stage: u8,
        origin: (f32, f32),
        vector: (f32, f32),
        radius: f32,
        age: f32,
        duration: f32,
        instance: f32,
    ) -> Row {
        [
            self.id as f32,
            self.level as f32,
            self.hostile() as u8 as f32,
            element as f32,
            shape as f32,
            stage as f32,
            origin.0,
            origin.1,
            vector.0,
            vector.1,
            radius,
            age,
            duration,
            self.owner as f32,
            self.flags as f32,
            instance,
        ]
    }

    pub(super) fn impact(self, element: usize, x: f32, y: f32, radius: f32) -> Row {
        self.row(
            element,
            CIRCLE,
            IMPACT,
            (x, y),
            (0., 0.),
            radius,
            0.,
            0.32,
            -(self.instance as f32),
        )
    }

    pub(super) fn beam(
        self,
        element: usize,
        start: (f32, f32),
        end: (f32, f32),
        radius: f32,
    ) -> Row {
        self.row(
            element,
            SEGMENT,
            IMPACT,
            start,
            end,
            radius,
            0.,
            0.23,
            -(self.instance as f32),
        )
    }

    pub(super) fn arc(
        self,
        element: usize,
        start: (f32, f32),
        angle: f32,
        half_angle: f32,
        radius: f32,
    ) -> Row {
        self.row(
            element,
            SECTOR,
            IMPACT,
            start,
            (angle, half_angle),
            radius,
            0.,
            0.24,
            0.,
        )
    }
}

impl Enemy {
    pub(super) fn move_source(&self, id: u8) -> MoveSource {
        MoveSource {
            id,
            owner: self.uid,
            level: 1,
            flags: self.elite as u8
                | (self.boss as u8) << 1
                | (self.mini_boss as u8) << 2
                | (self.enraged as u8) << 3,
            instance: 0,
        }
    }

    pub(super) fn contact_id(&self) -> u8 {
        if self.state == EnemyState::Charge {
            if self.boss {
                89
            } else if self.species == BAT {
                85
            } else {
                67
            }
        } else if self.species == SLIME {
            84
        } else {
            66
        }
    }

    pub(super) fn contact_radius(&self) -> f32 {
        if self.boss {
            0.78
        } else if self.elite {
            0.48
        } else {
            0.36
        }
    }

    // A dash has no separate damage volume. Project the remaining contact path
    // from live state, even if the original warning timer expired while frozen.
    fn motion(&self, speed: f32, player: (f32, f32)) -> Option<Row> {
        if self.hp <= 0. || self.treasure || self.swarm || self.state == EnemyState::Chase {
            return None;
        }
        let elem = creature_kind(self.species);
        let active = self.state == EnemyState::Charge;
        let (id, windup, charge, rate) = match self.species {
            BAT => (85, 0.74, 0.48, 10.),
            _ if self.boss && self.boss_phase == 1 => (89, 0.6, 0.5, 11.5 * speed),
            _ if !self.boss && elem == 0 && self.species < PARTNERS => {
                (67, 0.45, 0.38, 8.2 * speed)
            }
            _ => {
                let (id, duration, radius, stage) = match self.species {
                    MIRROR if self.burst_left > 0 => (82, 1.6, 0.75, ACTIVE),
                    DRUM if self.freeze_t <= 0. => (83, 1.9, 4.5, ACTIVE),
                    SLIME => (84, 0.34, self.contact_radius(), WARNING),
                    _ if self.boss || self.species >= PARTNERS => return None,
                    _ => {
                        let (id, t) = match elem {
                            1 => (70, 0.55),
                            // The release branch checks current distance even after a slam.
                            2 if (player.0 - self.x).hypot(player.1 - self.y) >= 2. => (72, 0.42),
                            3 => (74, 0.48),
                            5 => (76, 0.48),
                            6 => (78, 0.48),
                            7 => (80, 0.48),
                            _ => return None,
                        };
                        (id, t, self.contact_radius(), WARNING)
                    }
                };
                return Some(self.move_source(id).row(
                    elem,
                    CIRCLE,
                    stage,
                    (self.x, self.y),
                    (self.aim_x, self.aim_y),
                    radius,
                    (duration - self.state_t).max(0.),
                    duration,
                    self.uid as f32,
                ));
            }
        };
        let (duration, travel, stage) = if active {
            (
                charge,
                self.state_t,
                if self.freeze_t > 0. || self.break_t > 0. {
                    WARNING
                } else {
                    ACTIVE
                },
            )
        } else {
            (windup, charge, WARNING)
        };
        let end = (
            self.x + self.aim_x * rate * travel,
            self.y + self.aim_y * rate * travel,
        );
        Some(self.move_source(id).row(
            elem,
            SEGMENT,
            stage,
            (self.x, self.y),
            end,
            self.contact_radius(),
            (duration - self.state_t).max(0.),
            duration,
            self.uid as f32,
        ))
    }
}

impl Bullet {
    pub(super) fn impact(&self, x: f32, y: f32) -> Row {
        let radius = if self.enemy {
            self.radius
        } else {
            self.splash.max(self.radius)
        };
        let mut row = self.source.impact(self.element, x, y, radius);
        row[15] = self.uid as f32;
        row
    }
}

impl Hazard {
    pub(super) fn impact(&self) -> Row {
        self.source
            .impact(self.element, self.x, self.y, self.radius)
    }

    fn frame(&self) -> Option<Row> {
        // Dash markers are purely decorative and may outlive the attacker.
        if self.kind == 3 || self.age < 0. {
            return None;
        }
        let (shape, radius) = if self.kind == 6 {
            (SEGMENT, self.radius * 0.5)
        } else {
            (CIRCLE, self.radius)
        };
        let (stage, duration) = match self.kind {
            1 | 2 | 6 | 8 | 12 => (WARNING, self.duration),
            15 if self.tick_cd > 0. => (WARNING, 0.35),
            _ => (ACTIVE, self.duration),
        };
        Some(self.source.row(
            self.element,
            shape,
            stage,
            (self.x, self.y),
            (self.x2, self.y2),
            radius,
            self.age,
            duration,
            -(self.source.instance as f32),
        ))
    }
}

impl Game {
    pub(super) fn skill_source(&self, id: usize) -> MoveSource {
        MoveSource::skill(
            id,
            self.run
                .active_skills
                .iter()
                .find(|s| s.id == id)
                .map_or(1, |s| s.level),
        )
    }

    // Old saves do not contain source information. Prefer the recorded hazard kind and
    // bullet allegiance to guessing the current caster. Leave all collision data alone.
    pub(crate) fn restore_move_sources(&mut self) {
        for h in &mut self.run.hazards {
            if h.source.level == 0
                || h.source.level > 6
                || h.source.id > 108
                || h.source.hostile() != matches!(h.kind, 2 | 3 | 6 | 8)
            {
                let id = match h.kind {
                    0 | 5 => 2,
                    1 => 7,
                    2 => 75,
                    3 => 67,
                    4 => 1,
                    6 => 73,
                    7 => 11,
                    8 => 69,
                    10 => 49,
                    11 => 61,
                    12 => 12,
                    13 => 13,
                    14 => 15,
                    15 => 16,
                    16 => 17,
                    _ => 96,
                };
                h.source = MoveSource::skill(id, 1);
            }
        }
        for b in &mut self.run.bullets {
            if b.source.level == 0
                || b.source.level > 6
                || b.source.id > 108
                || b.source.hostile() != b.enemy
            {
                b.source = MoveSource::skill(if b.enemy { 87 } else { 96 }, 1);
            }
        }
    }

    /// Frame ABI in f32s: id, level, hostile, element, shape, stage, x, y,
    /// dx/endX/angle, dy/endY/halfAngle, radius, age, duration, owner, flags, object.
    pub fn pack_moves(&mut self, out: &mut Vec<f32>, stats: &Stats) {
        out.clear();
        if !is_wild_map(self.map) {
            return;
        }
        for b in &self.run.bullets {
            let rate = if b.enemy {
                stats.enemy_bullet_spd_mult
            } else {
                1.
            };
            out.extend_from_slice(&b.source.row(
                b.element,
                PROJECTILE,
                ACTIVE,
                (b.x, b.y),
                (b.vx * rate, b.vy * rate),
                b.radius,
                b.age,
                b.max_age,
                b.uid as f32,
            ));
        }
        for h in &mut self.run.hazards {
            if h.source.instance == 0 {
                self.run.visual_serial = self.run.visual_serial % 8_000_000 + 1;
                h.source.instance = self.run.visual_serial;
            }
            if let Some(row) = h.frame() {
                out.extend_from_slice(&row);
            }
        }
        let speed = self.enemy_scaling().spd_mult;
        for e in &self.run.enemies {
            if let Some(row) = e.motion(speed, (self.x, self.y)) {
                out.extend_from_slice(&row);
            }
        }
        for s in &self.run.active_skills {
            let evolved = s.level >= 6;
            let (count, phase, distance, hit_r, elem, omega) = match s.id {
                0 => (
                    (if evolved { 8 } else { 2 + s.level as i32 } + stats.extra_proj) as usize,
                    s.phase,
                    (if evolved {
                        2.75
                    } else {
                        1.85 + 0.16 * s.level as f32
                    }) * stats.area_mult,
                    0.65 * stats.area_mult,
                    0,
                    if evolved {
                        4.2
                    } else {
                        3.1 + 0.25 * s.level as f32
                    },
                ),
                14 => (
                    self.run.crystal_orbs as usize,
                    self.run.crystal_phase,
                    1.65 * stats.area_mult.min(1.35),
                    0.65,
                    4,
                    if evolved { 3.2 } else { 2.4 },
                ),
                _ => continue,
            };
            for i in 0..count {
                let angle = phase + i as f32 * TAU / count as f32;
                let (sin, cos) = angle.sin_cos();
                out.extend_from_slice(&MoveSource::skill(s.id, s.level).row(
                    elem,
                    PROJECTILE,
                    ACTIVE,
                    (self.x + cos * distance, self.y + sin * distance),
                    (-sin * distance * omega, cos * distance * omega),
                    hit_r,
                    self.run.elapsed,
                    0.,
                    -((8_000_001 + s.id * 32 + i) as f32),
                ));
            }
        }
        for row in &self.run.moves {
            out.extend_from_slice(row);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn arena(species: usize) -> Game {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        g.enter_wild();
        g.team[0] = Mon::new(species, 1, 1, 0);
        g.run.enemies.clear();
        g.run.active_skills.clear();
        g.run.basic_cd = 99.;
        g.run.spawn_cd = 99.;
        g.run.invuln = 0.;
        g
    }

    fn rows(g: &mut Game) -> Vec<Row> {
        let mut buffer = vec![];
        g.pack_moves(&mut buffer, &g.stats());
        assert_eq!(buffer.len() % 16, 0);
        buffer
            .chunks_exact(16)
            .map(|r| {
                assert!(r.iter().all(|x| x.is_finite()));
                assert!((0.0..=108.0).contains(&r[0]));
                assert!((1.0..=6.0).contains(&r[1]));
                assert_eq!(r[2] == 1., (66.0..=94.0).contains(&r[0]));
                r.try_into().unwrap()
            })
            .collect()
    }

    #[test]
    fn every_skill_level_and_spirit_action_reaches_the_buffer() {
        for id in 0..data().active_skills.len() {
            for level in 1..=6 {
                let mut g = arena(0);
                g.spawn_enemy_at(1, g.x + 2., g.y, false, false, false);
                g.run.active_skills.push(SkillSlot {
                    id,
                    level,
                    cd: 0.,
                    phase: 0.,
                });
                g.tick_player_weapons(0.01, &g.stats());
                assert!(
                    rows(&mut g)
                        .iter()
                        .any(|r| r[0] == id as f32 && r[1] == level as f32),
                    "skill {id} level {level}"
                );
            }
        }
        for sp in 0..PARTNERS {
            for action in 0..=2 {
                let mut g = arena(sp);
                g.spawn_enemy_at(1, g.x + 2., g.y, false, false, false);
                if action == 2 {
                    g.run.resonance = 100.;
                    g.trigger_ultimate();
                } else {
                    g.run.basic_cd = 0.;
                    g.run.basic_count = action as u32 * 2;
                    g.tick_player_weapons(0.01, &g.stats());
                }
                let id = if sp < 16 { 18 + sp * 3 } else { 97 + (sp - 16) * 3 } + action;
                assert!(
                    rows(&mut g)
                        .iter()
                        .any(|r| r[0] == id as f32 && r[13] == (sp + 1) as f32),
                    "spirit {sp} action {action}"
                );
            }
        }
    }

    #[test]
    fn enemy_branches_have_unique_sources() {
        // species, distance, uid (selects the laser/mine branch), boss phase, expected ids
        let cases: &[(usize, f32, u32, u8, &[u8])] = &[
            (4, 0.1, 1, 0, &[66, 75]),
            (0, 3., 1, 0, &[67, 68]),
            (0, 6., 1, 0, &[69, 87]),
            (1, 5., 1, 0, &[70]),
            (2, 1., 1, 0, &[71]),
            (2, 4., 1, 0, &[72]),
            (3, 5., 3, 0, &[73]),
            (3, 5., 1, 0, &[74]),
            (5, 5., 1, 0, &[76]),
            (6, 5., 2, 0, &[77, 87]),
            (6, 5., 1, 0, &[78]),
            (7, 5., 3, 0, &[79]),
            (7, 5., 1, 0, &[80]),
            (MOLE, 5., 1, 0, &[81]),
            (MIRROR, 5., 1, 0, &[82]),
            (DRUM, 5., 1, 0, &[83]),
            (SLIME, 5., 1, 0, &[84]),
            (BAT, 5., 1, 0, &[85]),
            (JELLY, 5., 1, 0, &[86]),
            (0, 5., 1, 4, &[88]),
            (0, 5., 1, 1, &[89, 90]),
            (0, 5., 1, 2, &[91]),
            (0, 5., 1, 3, &[92, 93, 94]),
        ];
        for &(sp, d, uid, phase, expected) in cases {
            for elite in [false, true] {
                let mut g = arena(1);
                g.spawn_enemy_at(sp, g.x + d, g.y, elite, false, phase > 0);
                let e = &mut g.run.enemies[0];
                e.uid = uid;
                e.attack_cd = 0.;
                e.boss_phase = phase.saturating_sub(1);
                let mut seen = vec![];
                let stats = g.stats();
                for _ in 0..23 {
                    g.run.moves.clear();
                    g.tick_hazards(0.05, &stats);
                    g.tick_enemies(0.05, &stats);
                    for r in rows(&mut g) {
                        if r[2] == 1. {
                            assert_eq!(r[13], uid as f32);
                            assert_eq!(r[14] as u8 & 3, elite as u8 | ((phase > 0) as u8) << 1);
                            seen.push(r[0] as u8);
                        }
                    }
                }
                for id in expected {
                    assert!(
                        seen.contains(id),
                        "missing attack {id} for {sp}, elite={elite}"
                    );
                }
            }
        }
    }

    #[test]
    fn beam_detonates_after_owner_death_but_dash_warning_is_cancelled() {
        let mut g = arena(0);
        g.spawn_enemy_at(3, g.x + 3., g.y, false, false, false);
        g.spawn_enemy_at(0, g.x + 3., g.y, false, false, false);
        for (i, e) in g.run.enemies.iter_mut().enumerate() {
            e.uid = 3 + i as u32;
            e.attack_cd = 0.;
        }
        g.tick_enemies(0.01, &g.stats());
        let frame = rows(&mut g);
        let beam = frame.iter().find(|r| r[0] == 73.).unwrap();
        assert_eq!(&beam[4..6], &[2., 0.]);
        assert_eq!(beam[10], 0.26);
        assert!(frame.iter().any(|r| r[0] == 67. && r[10] == 0.36));
        g.run.enemies.clear();
        assert!(!rows(&mut g).iter().any(|r| r[0] == 67.));
        g.tick_hazards(0.73, &g.stats());
        let frame = rows(&mut g);
        let blast = frame.iter().find(|r| r[0] == 73.).unwrap();
        assert_eq!(blast[5], 2.);
        assert_eq!(&blast[6..11], &beam[6..11]);
        assert_eq!(blast[15], beam[15]);
        g.tick(0., 0., 0., false);
        assert!(rows(&mut g).is_empty());
    }

    #[test]
    fn projectiles_keep_cast_level_and_owner_across_upgrades_and_saves() {
        let mut g = arena(0);
        g.spawn_enemy_at(2, g.x + 4., g.y, false, false, false);
        g.run.active_skills.push(SkillSlot {
            id: 5,
            level: 5,
            cd: 0.,
            phase: 0.,
        });
        g.tick_player_weapons(0.01, &g.stats());
        g.run.active_skills[0].level = 6;
        let mut loaded = Game::load(&g.save()).unwrap();
        let frame = rows(&mut loaded);
        assert!(!frame.is_empty());
        assert!(frame.iter().all(|r| r[0] == 5. && r[1] == 5. && r[2] == 0.));
    }

    #[test]
    fn triggered_attacks_keep_their_own_identity() {
        let mut g = arena(0);
        g.spawn_enemy_at(2, g.x + 2., g.y, false, false, false);
        g.run.relics = vec![7, 21];
        g.run.enemies[0].freeze_t = 2.;
        g.apply_enemy_damage(0, 3., 4, false);
        g.run.shield_hp = 10.;
        g.damage_player(4.);
        let frame = rows(&mut g);
        for id in [95., 96.] {
            assert_eq!(
                frame
                    .iter()
                    .filter(|r| r[0] == id && r[4] == 0. && r[2] == 0.)
                    .count(),
                6
            );
        }
    }
}
