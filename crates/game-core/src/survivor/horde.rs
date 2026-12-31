use super::*;

// Leave slots above the normal cap for elites, bosses and split enemies.
pub(super) const NORMAL_LIMIT: usize = 120;
pub(super) const ENTITY_LIMIT: usize = 144;

impl Game {
    // Search a fan, changing sides when a formation would land in a lake or wall.
    pub(super) fn open_point(
        &mut self,
        heading: f32,
        distance: f32,
        spread: f32,
    ) -> Option<(f32, f32)> {
        let map = &data().maps[self.map];
        for attempt in 0..20 {
            let a = heading
                + (randf(&mut self.seed) - 0.5) * spread
                + if attempt < 6 {
                    0.
                } else {
                    attempt as f32 * 2.4
                };
            let r = distance + randf(&mut self.seed) * 2.6;
            let x = self.x + r * a.cos();
            let y = self.y + r * a.sin();
            if x < 1.5 || y < 1.5 || x > map.width() as f32 - 2.5 || y > map.height() as f32 - 2.5 {
                continue;
            }
            if [-0.4, 0.4].iter().all(|dx| {
                [-0.4, 0.4].iter().all(|dy| {
                    !enemy_solid_tile(
                        map.tile((x + dx).round() as isize, (y + dy).round() as isize),
                    )
                })
            }) {
                return Some((x, y));
            }
        }
        None
    }

    pub(super) fn spawn_pack(&mut self, count: usize, spread: f32, distance: f32) {
        let wave = self.run.wave;
        let heading = randf(&mut self.seed) * TAU;
        let mut specialists = self.run.enemies.iter().filter(|e| !e.swarm).count();
        let mut rare = self
            .run
            .enemies
            .iter()
            .filter(|e| e.species >= PARTNERS)
            .count();
        let limit = if self.run.endless {
            (12 + wave as usize + self.run.boss_kills as usize * 2).min(28)
        } else {
            (6 + wave as usize).min(16)
        };
        let rare_limit = if self.run.endless { 9 } else { 5 };
        for j in 0..count {
            if self.run.enemies.len() >= ENTITY_LIMIT - 6 {
                break;
            }
            let a = if spread >= TAU {
                heading + j as f32 * TAU / count as f32
            } else {
                heading
            };
            let Some((x, y)) =
                self.open_point(a, distance, if spread >= TAU { 0.35 } else { spread })
            else {
                continue;
            };
            // Contact-only packs create density without multiplying bullet patterns.
            let special = specialists < limit && j == 0;
            let id = if special && wave >= 2 && rare < rare_limit && roll(&mut self.seed, 3) == 0 {
                rare += 1;
                PARTNERS + roll(&mut self.seed, ((wave - 1) * 2).min(6)) as usize
            } else {
                self.pick_wave_species(wave)
            };
            self.spawn_enemy_at(id, x, y, false, false, false);
            if special {
                specialists += 1;
            } else {
                let e = self.run.enemies.last_mut().unwrap();
                e.swarm = true;
                e.max_hp *= 0.86;
                e.hp = e.max_hp;
            }
        }
    }

    pub(super) fn reinforce(&mut self, dt: f32) -> usize {
        let wave = self.run.wave as usize;
        let tier = self.run.threat_tier as usize;
        let surge = self.in_surge();
        let blood = self.run.phenomenon == 2 && self.run.phenomenon_t > 0.;
        let endless_bonus = if self.run.endless {
            (self.run.boss_kills as usize).min(6)
        } else {
            0
        };
        let cap =
            (38 + wave * 7 + tier * 6 + if surge || blood { 24 } else { 0 }).min(NORMAL_LIMIT);
        self.run.spawn_cd -= dt;
        if self.run.spawn_cd <= 0. {
            // Despawn stragglers silently. Running across the map must not exhaust the spawn pool.
            let (x, y) = (self.x, self.y);
            self.run.enemies.retain(|e| {
                e.hp <= 0. || e.elite || e.boss || e.treasure || (e.x - x).hypot(e.y - y) < 23.
            });
            let live = self
                .run
                .enemies
                .iter()
                .filter(|e| !e.elite && !e.treasure)
                .count();
            let sparse = live < cap / 2;
            let count = (4
                + wave / 2
                + tier
                + endless_bonus
                + if sparse { 4 } else { 0 }
                + if surge || blood { 5 } else { 0 })
            .min(cap.saturating_sub(live));
            self.run.spawn_cd = if self.run.endless {
                if sparse {
                    0.42
                } else if surge || blood {
                    0.55
                } else {
                    0.78
                }
            } else if sparse {
                0.56
            } else if surge || blood {
                0.68
            } else {
                1.05
            };
            if count > 0 {
                self.spawn_pack(count, if sparse { TAU } else { 1.15 }, 9.2);
            }
        }
        cap
    }
}

// Sort indices only. Enemy order is also used by projectile hits and must stay stable.
pub(super) fn separate(enemies: &mut [Enemy], dt: f32) {
    let mut indices: Vec<_> = (0..enemies.len()).collect();
    indices.sort_unstable_by(|&i, &j| enemies[i].x.total_cmp(&enemies[j].x));
    for (k, &i) in indices.iter().enumerate() {
        for &j in &indices[k + 1..] {
            let dx = enemies[j].x - enemies[i].x;
            if dx > 1.5 {
                break;
            }
            let dy = enemies[j].y - enemies[i].y;
            let gap = if enemies[i].boss || enemies[j].boss {
                1.4
            } else if enemies[i].swarm && enemies[j].swarm {
                0.67
            } else {
                0.82
            };
            let d2 = dx * dx + dy * dy;
            if d2 >= gap * gap || d2 < 1e-6 {
                continue;
            }
            let d = d2.sqrt();
            let factor = (gap - d) * 4. * dt / d;
            enemies[i].x -= dx * factor;
            enemies[i].y -= dy * factor;
            enemies[j].x += dx * factor;
            enemies[j].y += dy * factor;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fresh_run() -> Game {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        g.enter_wild();
        g
    }

    #[test]
    fn opening_surges_and_relocation() {
        let mut g = fresh_run();
        assert_eq!(g.run.enemies.len(), 20);
        assert!(g
            .run
            .enemies
            .iter()
            .all(|e| (e.x - g.x).hypot(e.y - g.y) >= 6.));
        assert_eq!(g.reinforce(0.), 45);
        g.run.elapsed = 32.;
        assert_eq!(g.reinforce(0.), 69);
        g.x = 3.;
        g.y = 12.;
        g.run.wave = 20;
        for _ in 0..30 {
            assert_eq!(g.reinforce(2.), NORMAL_LIMIT);
        }
        assert_eq!(g.run.enemies.len(), NORMAL_LIMIT);
        assert!(g
            .run
            .enemies
            .iter()
            .all(|e| (e.x - g.x).hypot(e.y - g.y) < 13.));
        assert!(g.run.enemies.iter().filter(|e| !e.swarm).count() <= 16);
        assert_eq!(g.run.kills, 0);
    }

    #[test]
    fn pack_rewards_are_fractional_and_cores_are_cumulative() {
        let mut g = fresh_run();
        g.run.enemies.clear();
        let before = g.meta.shards;
        for _ in 0..12 {
            g.spawn_pack(100, TAU, 9.);
            for e in &mut g.run.enemies {
                e.hp = 0.;
            }
            g.cleanup_dead_enemies(&mut vec![]);
            g.run.drops.clear();
        }
        assert_eq!(g.run.kills, 1200);
        assert_eq!(g.meta.roster[0].cores, 1);
        assert!((63..=64).contains(&g.run.earned_shards));
        assert_eq!(g.run.earned_shards, g.meta.shards - before);
    }

    #[test]
    fn mastery_costs_switching_and_wave_limit() {
        let mut g = fresh_run();
        for wave in 1..=14 {
            g.run.elapsed = wave as f32 * 40. - 0.02;
            g.tick(0.05, 0., 0., false);
            if g.run.status.is_draft() {
                g.act(Command::PickUpgrade(0));
            }
        }
        assert_eq!(g.meta.roster[0].practice, 12);
        g.meta.shards = 50;
        g.act(Command::Train { sp: 0, path: 1 });
        assert_eq!(g.meta.shards, 50);
        g.act(Command::ReturnVillage);
        for path in [1, 0, 0, 3] {
            g.act(Command::Train { sp: 0, path });
        }
        assert_eq!(g.meta.shards, 20);
        assert_eq!(g.meta.roster[0].practice, 10);
        assert_eq!(g.meta.roster[0].paths, [1, 1, 0]);
        g.act(Command::EquipPath { sp: 0, path: 1 });
        let mut g = Game::load(&g.save()).unwrap();
        assert_eq!(g.path_rank(1), 1);
        assert_eq!(g.path_rank(0), 0);
        g.enter_wild();
        g.tick(0.05, 1., 0., true);
        assert_eq!(g.run.shield_hp, 2.);
    }
}
