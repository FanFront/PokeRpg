use super::*;

pub(super) const FAMILIAR: u8 = 10;
pub(super) const ICE_WALL: u8 = 11;
pub(super) const RETURN_BLADE: u8 = 7;
pub(super) const STAR: u8 = 8;

#[allow(clippy::too_many_arguments)]
pub(super) fn field(
    source: MoveSource,
    kind: u8,
    element: usize,
    x: f32,
    y: f32,
    radius: f32,
    damage: f32,
    duration: f32,
) -> Hazard {
    Hazard {
        source,
        kind,
        element,
        x,
        y,
        radius,
        damage,
        duration,
        ..Default::default()
    }
}

fn shot(x: f32, y: f32, a: f32, element: usize, damage: f32) -> Bullet {
    Bullet {
        x,
        y,
        vx: a.cos() * 11.,
        vy: a.sin() * 11.,
        element,
        damage,
        radius: 0.23,
        pierce: 1,
        max_age: 1.25,
        ..Default::default()
    }
}

impl Game {
    fn fan(
        &mut self,
        source: MoveSource,
        elem: usize,
        angle: f32,
        count: usize,
        spacing: f32,
        damage: f32,
    ) {
        for i in 0..count {
            let a = angle + (i as f32 - (count - 1) as f32 * 0.5) * spacing;
            let mut b = shot(self.x, self.y, a, elem, damage);
            b.source = source;
            match elem {
                0 => {
                    b.burn = true;
                    b.splash = 1.1;
                }
                1 => {
                    b.knockback = 1.1;
                    b.radius = 0.32;
                }
                2 => {
                    b.poison = true;
                    b.homing = true;
                }
                4 => {
                    b.pierce = 3;
                    b.style = 1;
                }
                5 => {
                    b.style = RETURN_BLADE;
                    b.boomerang = true;
                    b.max_age = 1.65;
                    b.pierce = 16;
                    b.radius = 0.38;
                }
                6 => {
                    b.style = 5;
                    b.chill = true;
                    b.pierce = 2;
                }
                7 => {
                    b.style = STAR;
                    b.homing = true;
                }
                _ => {}
            }
            self.push_bullet(b);
        }
    }

    pub(super) fn fire_trail(&mut self, dmg: f32, evo: u8) {
        let source = MoveSource::spirit(8, evo, 2);
        self.run.hazards.push(field(
            source,
            1,
            0,
            self.x,
            self.y,
            1.05 + 0.2 * evo as f32,
            dmg,
            0.26,
        ));
    }

    pub(super) fn signature(
        &mut self,
        sp: usize,
        evo: u8,
        a: f32,
        finisher: bool,
        dmg: f32,
        stats: &Stats,
    ) {
        let source = MoveSource::spirit(sp, evo, finisher as u8);
        let stage = evo as f32;
        let (x, y) = (self.x, self.y);
        let (dy, dx) = a.sin_cos();
        let n = 1 + stats.extra_proj.clamp(0, 2) as usize;
        let power = dmg * (1. + 0.09 * stage);
        let cd = match sp {
            8 => {
                self.fan(source, 0, a, n, 0.21, power * 0.94);
                if finisher {
                    self.fire_crescent_slash(
                        x,
                        y,
                        dx,
                        dy,
                        2.5 + stage * 0.3,
                        0.,
                        power * 1.6,
                        0,
                        false,
                        false,
                        source,
                    );
                }
                0.69
            }
            9 => {
                let pressure = std::mem::take(&mut self.run.pressure);
                self.fan(
                    source,
                    1,
                    a,
                    n + 1 + (pressure > 0.) as usize,
                    0.17,
                    power * 0.68 + pressure * (1. + stage * 0.3),
                );
                if finisher {
                    self.run.shield_hp = (self.run.shield_hp + 2.).min(80.);
                }
                0.76
            }
            10 => {
                self.fan(source, 2, a, n, 0.25, power * 0.65);
                if finisher {
                    self.run.hazards.push(field(
                        source,
                        FAMILIAR,
                        2,
                        x + dx,
                        y + dy,
                        5.5,
                        power * 0.35,
                        2.5 + stage * 0.4,
                    ));
                }
                0.78
            }
            11 => {
                self.fire_crescent_slash(
                    x,
                    y,
                    dx,
                    dy,
                    2.6,
                    -0.15,
                    power * 1.1,
                    3,
                    finisher,
                    false,
                    source,
                );
                if finisher {
                    self.fire_line_beam(
                        x,
                        y,
                        x + dx * 7.,
                        y + dy * 7.,
                        0.6,
                        power * 1.4,
                        3,
                        false,
                        source,
                    );
                    if evo == 2 {
                        self.run.hazards.push(field(
                            source,
                            1,
                            3,
                            x + dx * 1.5,
                            y + dy * 1.5,
                            2.,
                            power,
                            0.22,
                        ));
                    }
                }
                0.39
            }
            12 => {
                self.fan(source, 4, a, n, 0.24, power);
                if finisher {
                    self.run.shield_hp = (self.run.shield_hp + 3. + stage).min(80.);
                }
                0.75
            }
            13 => {
                self.fan(source, 5, a, n + finisher as usize, 0.38, power * 0.76);
                0.73
            }
            14 => {
                self.fan(source, 6, a, n, 0.18, power * 0.9);
                if finisher {
                    self.run.hazards.push(field(
                        source,
                        ICE_WALL,
                        6,
                        x + dx * 2.,
                        y + dy * 2.,
                        1.2 + stage * 0.12,
                        power,
                        1.3,
                    ));
                }
                0.77
            }
            15 => {
                self.fan(source, 7, a, n + 2 * finisher as usize, 0.42, power * 0.7);
                0.6
            }
            PIKACHU | EEVEE => {
                let form = self.buddy_form(sp);
                let rank = self.meta.buddies.rank(sp, form);
                let power = power * (1. + 0.15 * self.has_awaken(sp, 1) as f32);
                let (elem, extra, spread, scale, cd) = match (sp, form) {
                    (PIKACHU, 1) => (3, 0, 0.16, 1.05, 0.45),
                    (PIKACHU, 2) => (3, 0, 0.2, 1.12, 0.62),
                    (PIKACHU, 3) => (3, 2, 0.36, 0.61, 0.68),
                    (PIKACHU, 4) => (3, 1, 0.22, 0.79, 0.65),
                    (PIKACHU, 5) => (3, 0, 0.22, 1.32, 0.76),
                    (PIKACHU, 6) => (3, 0, 0.18, 0.88, 0.57),
                    (PIKACHU, 7) => (3, 0, 0.16, 1.12, 0.61),
                    (PIKACHU, 8) => (3, 0, 0.22, 1.18, 0.56),
                    (PIKACHU, _) => (3, 0, 0.2, 1.0, 0.52),
                    (EEVEE, 1) => (0, 0, 0.2, 1.48, 0.66),
                    (EEVEE, 2) => (1, 2, 0.26, 0.75, 0.61),
                    (EEVEE, 3) => (2, 1, 0.5, 0.84, 0.54),
                    (EEVEE, 4) => (3, 0, 0.18, 0.84, 0.29),
                    (EEVEE, 5) => (4, 0, 0.15, 1.85, 0.78),
                    (EEVEE, 6) => (5, 1, 0.29, 0.84, 0.72),
                    (EEVEE, 7) => (6, 0, 0.22, 1.26, 0.53),
                    (EEVEE, 8) => (7, 2, 0.38, 0.63, 0.66),
                    _ => (7, 0, 0.2, 1.0, 0.59),
                };
                let count = n + extra + usize::from(finisher);
                for i in 0..count {
                    let angle = a + (i as f32 - (count - 1) as f32 * 0.5) * spread;
                    let mut b = shot(x, y, angle, elem, power * scale * if rank == 2 { 1.2 } else { 1. });
                    b.source = source;
                    match (sp, form) {
                        (PIKACHU, 1) => b.burn = true,
                        (PIKACHU, 2) => b.knockback = 1.1,
                        (PIKACHU, 3) => b.homing = true,
                        (PIKACHU, 4) => b.poison = true,
                        (PIKACHU, 5) => b.splash = 1.5 * stats.area_mult,
                        (PIKACHU, 6) | (EEVEE, 6) => {
                            b.boomerang = true;
                            b.style = RETURN_BLADE;
                            b.max_age = 1.65;
                            b.pierce = 12;
                        }
                        (PIKACHU, 7) => b.chill = true,
                        (PIKACHU, 8) => { b.homing = true; b.style = STAR; }
                        (PIKACHU, _) => b.pierce = 2,
                        (EEVEE, 1) => { b.burn = true; b.splash = 1.65 * stats.area_mult; }
                        (EEVEE, 2) => { b.pierce = 4; b.knockback = 0.8; }
                        (EEVEE, 3) => { b.homing = true; b.poison = true; }
                        (EEVEE, 4) => { b.vx *= 1.6; b.vy *= 1.6; b.pierce = 2; }
                        (EEVEE, 5) => { b.knockback = 1.8; b.pierce = 5; b.radius = 0.46; }
                        (EEVEE, 7) => { b.chill = true; b.splash = 1.35 * stats.area_mult; }
                        (EEVEE, 8) => { b.style = STAR; b.homing = true; }
                        _ => b.homing = true,
                    }
                    self.push_bullet(b);
                }
                if sp == PIKACHU && form == 2 && finisher { self.add_shield(3.); }
                if finisher && form == 8 {
                    self.run.resonance = (self.run.resonance + 3.).min(100.);
                }
                cd * (1. - 0.1 * self.has_awaken(sp, 2) as f32)
            }
            16 | 17 => {
                let force = self.has_awaken(sp, 1) as f32;
                let haste = self.has_awaken(sp, 2) as f32;
                let stone = sp == 16;
                let count = n + if !stone && finisher { 2 } else { 0 };
                for i in 0..count {
                    let angle = a + (i as f32 - (count - 1) as f32 * 0.5) * 0.24;
                    let scale = match (stone, finisher) {
                        (true, true) => 1.55,
                        (true, false) => 1.0,
                        (false, true) => 0.62,
                        (false, false) => 0.85,
                    };
                    let mut b = shot(x, y, angle, if stone { 4 } else { 1 },
                        power * scale * (1. + 0.15 * force));
                    b.source = source;
                    if stone {
                        b.style = 1;
                        b.pierce = 2 + evo + if finisher { 3 } else { 0 };
                        b.radius = if finisher { 0.46 } else { 0.24 };
                    } else {
                        b.splash = (1.15 + stage * 0.15) * stats.area_mult;
                        b.homing = true;
                    }
                    self.push_bullet(b);
                }
                (if stone { 0.72 } else { 0.8 }) * (1. - 0.1 * haste)
            }
            _ => unreachable!(),
        };
        self.run.basic_cd = cd * stats.cdr;
    }

    pub(super) fn roster_ultimate(&mut self, sp: usize, evo: u8, dmg: f32) {
        let (x, y) = (self.x, self.y);
        let source = MoveSource::spirit(sp, evo, 2);
        let a = self
            .nearest_enemy(14.)
            .map_or(0., |(_, tx, ty)| (ty - y).atan2(tx - x));
        match sp {
            8 => {
                self.run.dash_t = 0.39;
                self.run.dash_dx = a.cos();
                self.run.dash_dy = a.sin();
                self.fire_trail(dmg, evo);
                self.fan(source, 0, a, 5, 0.22, dmg * 0.85);
            }
            9 => {
                self.run.shield_hp = (self.run.shield_hp + 22.).min(80.);
                self.fan(source, 1, a, 13, 0.18, dmg);
            }
            10 => {
                for j in 0..3 {
                    let angle = a + j as f32 * TAU / 3.;
                    self.run.hazards.push(field(
                        source,
                        FAMILIAR,
                        2,
                        x + angle.cos() * 2.,
                        y + angle.sin() * 2.,
                        7.,
                        dmg * 0.48,
                        5.,
                    ));
                }
            }
            11 => {
                self.fire_crescent_slash(
                    x,
                    y,
                    a.cos(),
                    a.sin(),
                    6.,
                    -0.75,
                    dmg * 1.6,
                    3,
                    true,
                    false,
                    source,
                );
                for e in self
                    .run
                    .enemies
                    .iter()
                    .filter(|e| (e.x - x).hypot(e.y - y) < 8.)
                    .take(8)
                {
                    self.run
                        .hazards
                        .push(field(source, 1, 3, e.x, e.y, 1.25, dmg, 0.28));
                }
            }
            12 => {
                self.run.shield_hp = (self.run.shield_hp + 32.).min(80.);
                self.fan(source, 4, a, 18, TAU / 18., dmg);
            }
            13 => self.fan(source, 5, a, 8, TAU / 8., dmg),
            14 => {
                for j in 0..4 {
                    let angle = a + j as f32 * TAU / 4.;
                    self.run.hazards.push(field(
                        source,
                        ICE_WALL,
                        6,
                        x + angle.cos() * 2.,
                        y + angle.sin() * 2.,
                        1.6,
                        dmg * 1.4,
                        1.55,
                    ));
                }
            }
            15 => {
                self.run.switch_cd = 0.;
                for i in 0..self.run.enemies.len() {
                    let e = &mut self.run.enemies[i];
                    if (e.x - x).hypot(e.y - y) < 9. {
                        e.mark_t = 6.;
                        self.run.moves.push(source.impact(7, e.x, e.y, 0.8));
                        self.apply_enemy_damage_from(i, dmg, 7, false, source.damage_source(15));
                    }
                }
            }
            PIKACHU | EEVEE => {
                self.fan(source, self.buddy_element(sp), a, 12, TAU / 12., dmg);
                if sp == PIKACHU { self.add_shield(10.); }
                else { self.run.shift.cooldown = self.run.shift.remaining; }
            }
            16 => {
                self.fan(source, 4, a, 12, TAU / 12., dmg);
                self.add_shield(14.);
            }
            17 => {
                for i in 0..8 {
                    let mut b = shot(x, y, a + i as f32 * TAU / 8., 1, dmg);
                    b.source = source;
                    b.splash = 2.2;
                    self.push_bullet(b);
                }
            }
            _ => unreachable!(),
        }
    }

    pub(super) fn relay(&mut self) {
        let power = (22. + self.team[self.active].evo as f32 * 8.) * self.stats().dmg_mult;
        for i in 0..self.run.enemies.len() {
            let e = &mut self.run.enemies[i];
            if e.mark_t > 0. {
                e.mark_t = 0.;
                self.run
                    .moves
                    .push(MoveSource::spirit(15, self.team[self.active].evo, 1).beam(
                        7,
                        (self.x, self.y),
                        (e.x, e.y),
                        0.15,
                    ));
                self.run.fx.push(FxEvent {
                    kind: 1,
                    element: 7,
                    x: self.x,
                    y: self.y,
                    x2: e.x,
                    y2: e.y,
                    ..Default::default()
                });
                self.apply_enemy_damage_from(i, power, 7, false, DamageSource::Spirit(15));
            }
        }
    }

    pub(super) fn shatter_armor(&mut self, stats: &Stats) {
        let source = MoveSource::spirit(12, self.team[self.active].evo, 1);
        self.fan(source, 4, 0., 12, TAU / 12., 16. * stats.dmg_mult);
        self.run.fx.push(FxEvent {
            kind: 4,
            element: 4,
            x: self.x,
            y: self.y,
            radius: 2.,
            ..Default::default()
        });
    }

    pub(super) fn tick_field(&mut self, h: &mut Hazard, dt: f32) {
        if h.kind == FAMILIAR {
            h.tick_cd -= dt;
            if h.tick_cd <= 0. {
                if let Some(e) = self
                    .run
                    .enemies
                    .iter()
                    .filter(|e| e.hp > 0. && (e.x - h.x).hypot(e.y - h.y) <= h.radius)
                    .min_by(|a, b| {
                        (a.x - h.x)
                            .hypot(a.y - h.y)
                            .total_cmp(&(b.x - h.x).hypot(b.y - h.y))
                    })
                {
                    let mut b = shot(h.x, h.y, (e.y - h.y).atan2(e.x - h.x), 2, h.damage);
                    b.source = h.source;
                    b.poison = true;
                    b.homing = true;
                    self.push_bullet(b);
                    h.tick_cd = 0.59;
                }
            }
        } else if h.age >= h.duration {
            let radius = h.radius * 1.8;
            let active_sp = self.active_mon().map(|m| m.id).unwrap_or(0);
            self.run.moves.push(h.source.impact(6, h.x, h.y, radius));
            self.run.fx.push(FxEvent {
                kind: 3,
                element: 6,
                x: h.x,
                y: h.y,
                radius,
                ..Default::default()
            });
            for i in 0..self.run.enemies.len() {
                let e = &mut self.run.enemies[i];
                if (e.x - h.x).hypot(e.y - h.y) < radius {
                    e.freeze_t = e.freeze_t.max(1.1);
                    self.apply_enemy_damage_from(i, h.damage, 6, false, h.source.damage_source(active_sp));
                }
            }
        }
    }
}

pub(super) const MOLE: usize = PARTNERS;
pub(super) const MIRROR: usize = PARTNERS + 1;
pub(super) const DRUM: usize = PARTNERS + 2;
pub(super) const SLIME: usize = PARTNERS + 3;
pub(super) const BAT: usize = PARTNERS + 4;
pub(super) const JELLY: usize = PARTNERS + 5;

impl Enemy {
    pub(super) fn tick_special(
        &mut self,
        dt: f32,
        player: (f32, f32),
        speed: f32,
        dmg: f32,
        hazards: &mut Vec<Hazard>,
        fx: &mut Vec<FxEvent>,
    ) {
        let (px, py) = player;
        let (dx, dy) = (px - self.x, py - self.y);
        let dist = dx.hypot(dy).max(0.01);
        let (nx, ny) = (dx / dist, dy / dist);
        self.attack_cd -= dt;
        self.state_t -= dt;
        if self.state == EnemyState::Charge {
            self.x += self.aim_x * 10. * dt;
            self.y += self.aim_y * 10. * dt;
            if self.state_t <= 0. {
                self.state = EnemyState::Chase;
            }
            return;
        }
        if self.state == EnemyState::Windup {
            if self.species == MIRROR {
                self.face = self.aim_x.signum();
            }
            if self.state_t <= 0. {
                self.state = EnemyState::Chase;
                match self.species {
                    MOLE => {
                        self.x = self.aim_x;
                        self.y = self.aim_y;
                    }
                    BAT => {
                        self.state = EnemyState::Charge;
                        self.state_t = 0.48;
                    }
                    SLIME => {
                        self.vx = nx * 6.;
                        self.vy = ny * 6.;
                    }
                    _ => {}
                }
            }
            return;
        }
        let (pace, range) = match self.species {
            DRUM => (1.8, 4.5),
            JELLY => (1.7, 5.8),
            BAT => (3.2, 3.4),
            SLIME if self.fragment => (3.6, 0.),
            _ => (2.05, 0.),
        };
        let step = if dist > range { pace * speed * dt } else { 0. };
        self.x += nx * step;
        self.y += ny * step;
        if self.attack_cd > 0. || dist > 10. {
            return;
        }
        self.state = EnemyState::Windup;
        self.attack_cd = 3.8;
        self.state_t = 0.8;
        self.aim_x = nx;
        self.aim_y = ny;
        match self.species {
            MOLE => {
                self.aim_x = px;
                self.aim_y = py;
                hazards.push(field(self.move_source(81), 2, 4, px, py, 1.35, dmg, 0.8));
            }
            MIRROR => {
                self.state_t = 1.6;
                self.burst_left = 2;
                fx.push(FxEvent {
                    kind: 4,
                    element: 7,
                    x: self.x,
                    y: self.y,
                    radius: 1.1,
                    ..Default::default()
                });
            }
            DRUM => {
                self.state_t = 1.9;
                self.attack_cd = 4.5;
                fx.push(FxEvent {
                    kind: 4,
                    element: 2,
                    x: self.x,
                    y: self.y,
                    radius: 4.5,
                    ..Default::default()
                });
            }
            SLIME => {
                self.state_t = 0.34;
                self.attack_cd = 1.65;
            }
            BAT => {
                self.state_t = 0.74;
                let mut line = field(
                    self.move_source(85),
                    3,
                    5,
                    self.x,
                    self.y,
                    0.5,
                    0.,
                    self.state_t,
                );
                line.x2 = self.x + nx * 4.8;
                line.y2 = self.y + ny * 4.8;
                hazards.push(line);
            }
            JELLY => {
                self.attack_cd = 4.6;
                for (ax, ay) in [(3.4, 0.), (0., 3.4)] {
                    let mut line = field(
                        self.move_source(86),
                        6,
                        3,
                        px - ax,
                        py - ay,
                        0.42,
                        dmg,
                        1.05,
                    );
                    line.x2 = px + ax;
                    line.y2 = py + ay;
                    hazards.push(line);
                }
            }
            _ => unreachable!(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn arena(id: usize) -> Game {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        g.meta.eggs[id] = 1;
        g.hatch_egg(id);
        g.set_lead(id);
        g.enter_wild();
        g.run.enemies.clear();
        g.run.active_skills.clear();
        g.run.invuln = 0.;
        g.spawn_enemy_at(2, g.x + 2., g.y, false, false, false);
        g.run.enemies[0].hp = 5000.;
        g
    }

    #[test]
    fn all_partners_hatch_evolve_and_cast() {
        for id in 8..WILD_PARTNERS {
            let mut g = arena(id);
            assert_eq!(g.team[0].id, id);
            g.meta.roster[id].cores = 12;
            g.meta.shards = 540;
            for stage in 0..3 {
                if stage > 0 {
                    g.evolve_spirit(id);
                }
                assert_eq!(g.team[0].evo, stage);
                g.run.basic_cd = 0.;
                g.run.basic_count = 2;
                g.tick_player_weapons(0.016, &g.stats());
                assert!(g.run.basic_cd > 0.);
                g.run.resonance = 100.;
                assert!(!g.trigger_ultimate().is_empty());
                assert_eq!(g.run.resonance, 0.);
                assert!(Game::load(&g.save()).is_some());
                for _ in 0..30 {
                    g.tick(0.03, 0., 0., false);
                }
                assert!(g.run.bullets.len() <= 300);
            }
        }
    }

    #[test]
    fn hostile_species_cannot_hatch_or_drop_eggs() {
        let mut g = arena(9);
        g.run.enemies.clear();
        for id in PARTNERS..CREATURES {
            g.spawn_enemy_at(id, g.x + 3., g.y, false, false, false);
            assert!(g.hatch_egg(id).is_empty());
        }
        for e in &mut g.run.enemies {
            e.attack_cd = 0.;
        }
        g.tick_enemies(0.03, &g.stats());
        assert!(g.run.enemies.iter().all(|e| e.state == EnemyState::Windup));
        assert_eq!(g.run.hazards.iter().filter(|h| h.kind == 6).count(), 2);
        assert!(g.run.hazards.iter().any(|h| h.kind == 2));
        for e in &mut g.run.enemies {
            e.hp = 0.;
        }
        g.cleanup_dead_enemies(&mut vec![]);
        assert_eq!(g.run.enemies.len(), 2);
        assert!(g.run.enemies.iter().all(|e| e.fragment));
        for e in &mut g.run.enemies {
            e.hp = 0.;
        }
        g.cleanup_dead_enemies(&mut vec![]);
        assert!(g.run.enemies.is_empty());
        assert!(!g.run.drops.iter().any(|d| d.kind == 1));
        assert!(g.seen[PARTNERS..].iter().all(|&n| n == 1));
    }

    #[test]
    fn ice_blocks_bullets_and_armor_counters() {
        let mut g = arena(14);
        g.run.hazards.push(field(
            MoveSource::default(),
            ICE_WALL,
            6,
            g.x + 2.,
            g.y,
            1.,
            15.,
            0.5,
        ));
        let mut b = shot(g.x + 2., g.y, 0., 0, 4.);
        b.enemy = true;
        g.push_bullet(b);
        g.tick_bullets(0.01, &g.stats());
        assert!(g.run.bullets.is_empty());
        g.tick_hazards(0.51, &g.stats());
        assert!(g.run.enemies[0].freeze_t > 0.);
        let mut turtle = arena(12);
        turtle.run.shield_hp = 2.;
        turtle.damage_player(3.);
        assert_eq!(turtle.run.bullets.len(), 12);
        let mut crab = arena(9);
        crab.damage_player(8.);
        assert!(crab.run.pressure > 0.);
        crab.run.basic_cd = 0.;
        crab.tick_player_weapons(0.01, &crab.stats());
        assert_eq!(crab.run.pressure, 0.);
    }

    #[test]
    fn blades_return_and_marks_trigger_on_switch() {
        let mut g = arena(13);
        g.fan(MoveSource::default(), 5, 0., 1, 0., 10.);
        for _ in 0..20 {
            g.tick_bullets(0.02, &g.stats());
        }
        let first = g.run.enemies[0].hp;
        assert!(first < 5000.);
        for _ in 0..35 {
            g.tick_bullets(0.02, &g.stats());
        }
        assert!(g.run.enemies[0].hp < first);
        let mut rabbit = arena(15);
        rabbit.fan(MoveSource::default(), 7, 0., 1, 0., 10.);
        for _ in 0..12 {
            rabbit.tick_bullets(0.02, &rabbit.stats());
        }
        assert!(rabbit.run.enemies[0].mark_t > 0.);
        let hp = rabbit.run.enemies[0].hp;
        rabbit.switch_spirit(1);
        assert_eq!(rabbit.run.enemies[0].mark_t, 0.);
        assert!(hp - rabbit.run.enemies[0].hp > 20.);
    }

    #[test]
    fn mirror_guard_only_reflects_frontal_shots() {
        let mut g = arena(8);
        let e = &mut g.run.enemies[0];
        e.species = MIRROR;
        e.state = EnemyState::Windup;
        e.aim_x = -1.;
        e.aim_y = 0.;
        e.burst_left = 2;
        let (x, y) = (e.x, e.y);
        g.push_bullet(shot(x - 0.2, y, 0., 0, 8.));
        g.push_bullet(shot(x + 0.2, y, TAU / 2., 0, 8.));
        g.tick_bullets(0.01, &g.stats());
        assert_eq!(g.run.bullets.len(), 1);
        assert!(g.run.bullets[0].enemy && g.run.bullets[0].vx < 0.);
        assert!(g.run.enemies[0].hp < 5000.);
    }

    #[test]
    fn wave_pool_and_egg_pickups_keep_new_ids() {
        let mut g = arena(8);
        let mut seen = [false; WILD_PARTNERS];
        for _ in 0..1024 {
            seen[g.pick_wave_species(4)] = true;
        }
        assert!(seen.iter().all(|found| *found));
        for id in 8..WILD_PARTNERS {
            g.spawn_drop(1, id as u32, g.x, g.y, 0);
        }
        g.tick_drops(0.01, &g.stats(), &mut vec![]);
        assert_eq!(g.meta.eggs[8..WILD_PARTNERS], [1; WILD_PARTNERS - 8]);
        assert_eq!(g.run.collected_eggs[8..WILD_PARTNERS], [1; WILD_PARTNERS - 8]);
    }

    #[test]
    fn dragon_third_strikes_shred_and_slow() {
        for sp in [16, 17] {
            let mut g = arena(sp);
            g.run.enemies[0].shield_max = 8;
            g.run.enemies[0].shield = 8;
            g.run.enemies[0].shield_icd = 1.;
            g.run.basic_count = 2;
            g.run.basic_cd = 0.;
            let stats = g.stats();
            g.tick_player_weapons(0.01, &stats);
            assert_eq!(g.run.bullets.len(), if sp == 16 { 1 } else { 3 });
            let mut g = Game::load(&g.save()).unwrap();
            for _ in 0..12 {
                g.tick_bullets(0.02, &stats);
            }
            assert!(g.run.damage_recap.spirits[sp] > 0);
            if sp == 16 {
                assert_eq!(g.run.enemies[0].shield, 7);
            } else {
                assert!(g.run.enemies[0].slow_t >= 1.2);
            }
        }
    }
}
