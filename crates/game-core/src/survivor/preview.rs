//! Isolated fixtures for the move guide. Only the selected combat systems run.
//! No account, live Engine, spawning loop, rewards or persistent save is used.
use super::*;
use moves::spirit_offset;

const DT: f32 = 1. / 30.;
const TARGET: f32 = 56.;
const Y: f32 = 36.;
const IMPACT_FRAME: usize = 60;

fn opponent(id: usize, flags: u8) -> (usize, f32, u32) {
    // Enemy kind, initial range and UID (the real AI branches on parity/mod 3).
    match id {
        66 => (4, 0.5, 1),
        67 | 68 => (0, 3., 1),
        69 | 87 if flags & 4 == 0 => (0, 5., 1),
        70 => (1, 4., 1),
        71 => (2, 1.3, 1),
        72 => (2, 4., 1),
        73 => (3, 4., 3),
        74 => (3, 4., 1),
        75 => (4, 1.6, 1),
        76 => (5, 4., 1),
        77 | 87 => (6, 4., 2),
        78 => (6, 4., 1),
        79 => (7, 4., 3),
        80 => (7, 4., 2),
        81..=86 => (id - 81 + PARTNERS, if id == 84 { 0.95 } else { 4. }, 1),
        88..=94 => (5, 4., 1),
        _ => (2, 4., 1),
    }
}

fn fixture(id: usize, level: u8, flags: u8) -> Game {
    let enemy = (66..=94).contains(&id);
    let spirit = spirit_offset(id);
    let mut mon = Mon::new(spirit.unwrap_or_default() / 3, 1, 1, 0);
    if spirit.is_some() && !is_buddy(mon.id) {
        mon.evo = level.min(3) - 1;
        mon.heal();
    }
    let (species, distance, uid) = opponent(id, flags);
    let range = match id {
        0 => {
            if level == 6 {
                2.75
            } else {
                1.85 + 0.16 * level as f32
            }
        }
        1 | 9 => 2.7,
        4 => 1.3,
        14 | 16 => 1.65,
        17 | 19 | 25 | 31 | 37 | 43 | 51 | 52 | 96 => 2.,
        _ => 4.,
    };
    let mut g = Game {
        seed: 77,
        map: 2,
        x: if enemy { TARGET } else { TARGET - range },
        y: Y,
        team: vec![mon],
        serial: 100,
        ..Game::default()
    };
    if id >= 103 {
        let form = level.min(9) - 1;
        if id < 106 {
            g.meta.buddies.outfit = form;
        } else {
            g.run.shift.form = form;
            g.run.shift.remaining = 10.;
        }
    }
    g.run.status = RunStatus::Fighting;
    g.run.basic_cd = 99.;
    g.run.invuln = 0.;
    let boss = enemy && (id >= 88 || flags & 2 != 0);
    g.spawn_enemy_at(
        species,
        if enemy { TARGET - distance } else { TARGET },
        Y,
        enemy && flags & 1 != 0,
        enemy && flags & 4 != 0,
        boss,
    );
    let e = &mut g.run.enemies[0];
    e.uid = uid;
    e.attack_cd = if id == 66 { 99. } else { 0. };
    e.hp = 1_000_000.;
    e.max_hp = e.hp;
    e.enraged = flags & 8 != 0;
    if id == 88 {
        e.spiral_angle = -0.34;
    }
    e.boss_phase = match id {
        88 => 3,
        89 | 90 => 0,
        91 => 1,
        _ => 2,
    };
    if id < 18 {
        g.run.active_skills.push(SkillSlot {
            id,
            level,
            cd: 0.,
            phase: 0.,
        });
    } else if let Some(offset) = spirit {
        if offset % 3 == 2 {
            g.run.resonance = 100.;
        } else {
            g.run.basic_count = if offset % 3 == 1 { 2 } else { 0 };
            g.run.basic_cd = 0.;
        }
    }
    g
}

fn trigger(g: &mut Game, id: usize) {
    match id {
        _ if spirit_offset(id).is_some_and(|n| n % 3 == 2) => {
            g.trigger_ultimate();
        }
        82 => {
            g.run.basic_cd = 0.;
            g.tick_player_weapons(DT, &g.stats());
        }
        95 => {
            g.run.enemies[0].wet_t = 2.;
            g.apply_enemy_damage(0, 10., 0, false);
        }
        96 => {
            g.run.relics.push(21);
            g.run.shield_hp = 10.;
            g.damage_player(3.);
        }
        _ => {}
    }
}

fn accepts(id: usize, current: usize) -> bool {
    id == current
        || matches!(
            (id, current),
            (67, 68) | (69 | 77, 87) | (89, 90) | (93, 94)
        )
}

impl Game {
    /// 30 Hz snapshots. The combat clock is only translated, never time-scaled.
    /// Timed telegraphs retain their actual duration. Permanent auras are sampled.
    pub fn preview_moves(id: usize, level: u8, flags: u8) -> Vec<f32> {
        if id > 108 {
            return Vec::new();
        }
        let level = level.clamp(1, if id >= 103 { 9 } else { 6 });
        let mut game = fixture(id, level, flags);
        let enemy = (66..=94).contains(&id);
        let origin = if enemy { game.run.enemies[0].x } else { game.x };
        trigger(&mut game, id);
        let stats = game.stats();
        let mut frame = vec![];
        let mut timeline = Vec::<(usize, [f32; 16])>::new();
        let mut hit = None;
        let mut active = None;
        for i in 0..=90 {
            if i > 0 {
                game.run.moves.clear();
                game.run.fx.clear();
                game.run.elapsed += DT;
                game.tick_bullets(DT, &stats);
                game.tick_hazards(DT, &stats);
            }
            if enemy {
                game.tick_enemies(DT, &stats);
                game.run.enemies[0].attack_cd = 99.;
            } else if i == 0 || matches!(id, 0 | 14) {
                game.tick_player_weapons(DT, &stats);
                if id == 16 {
                    // Place a practice target on the mine after the actual random deployment.
                    let mine = &game.run.hazards[0];
                    game.run.enemies[0].x = mine.x;
                    game.run.enemies[0].y = mine.y;
                }
            }
            game.pack_moves(&mut frame, &stats);
            for row in frame.chunks_exact(16) {
                if !accepts(id, row[0] as usize) {
                    continue;
                }
                let mut row: [f32; 16] = row.try_into().unwrap();
                if row[0] == id as f32 {
                    if row[5] == 1. {
                        active.get_or_insert(i);
                    }
                    // Every ultimate also has an immediate 5.8 unit bullet purge.
                    let purge = spirit_offset(id).is_some_and(|n| n % 3 == 2) && row[10] == 5.8;
                    if row[5] == 2. && !purge {
                        hit.get_or_insert(i);
                    }
                }
                row[6] -= TARGET - 2.;
                row[7] -= Y;
                if row[4] == 2. {
                    row[8] -= TARGET - 2.;
                    row[9] -= Y;
                }
                timeline.push((i, row));
            }
            if hit.is_some_and(|t| i >= t + 30) {
                break;
            }
        }
        let Some(&(first, base)) = timeline.first() else {
            return vec![];
        };
        let focus = hit.or(active).unwrap_or(first).min(first + IMPACT_FRAME);
        let warmup = IMPACT_FRAME + first - focus;
        let mut result = Vec::with_capacity(17 * (timeline.len() + warmup));
        // The guide alone adds a casting cue for otherwise instantaneous casts.
        for i in 0..warmup {
            let time = i as f32 / 30.;
            result.extend_from_slice(&[
                time,
                id as f32,
                base[1],
                base[2],
                base[3],
                1.,
                0.,
                origin - (TARGET - 2.),
                0.,
                0.,
                0.,
                0.55,
                time,
                warmup as f32 / 30.,
                base[13],
                base[14],
                0.,
            ]);
        }
        for (index, row) in timeline {
            let frame = IMPACT_FRAME + index - focus;
            if frame > 90 {
                break;
            }
            result.push(frame as f32 / 30.);
            result.extend_from_slice(&row);
        }
        result
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn snapshots_cover_the_catalog_and_leave_live_game_alone() {
        let mut game = Game::default();
        game.act(Command::Choose(0));
        game.enter_wild();
        let save = game.save();
        for id in 0..=108 {
            let levels = if id < 18 {
                6
            } else if id >= 103 {
                9
            } else if spirit_offset(id).is_some() {
                3
            } else {
                1
            };
            let variants: &[u8] = match id {
                66 => &[0, 1, 3, 5, 11],
                75 | 77 | 78 | 87 => &[0, 1, 5],
                67..=80 => &[0, 1],
                88..=94 => &[3, 11],
                _ => &[0],
            };
            for level in 1..=levels {
                for &flags in variants {
                    let data = Game::preview_moves(id, level, flags);
                    assert_eq!(data.len() % 17, 0);
                    // Drumfrog's rally is a speed aura, not an impact.
                    let stage = if id == 83 { 1. } else { 2. };
                    assert!(data.iter().all(|x| x.is_finite()));
                    assert!(
                        data.chunks_exact(17)
                            .any(|r| r[0] == 2. && r[1] == id as f32 && r[6] == stage),
                        "no activation for id={id},level={level},flags={flags}"
                    );
                }
            }
        }
        assert_eq!(game.save(), save);
        assert_eq!(
            Game::preview_moves(88, 1, 11),
            Game::preview_moves(88, 1, 11)
        );
    }
}
