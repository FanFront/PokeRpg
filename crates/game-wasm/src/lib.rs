#![cfg(target_arch = "wasm32")]
use game_core::*;
use std::f32::consts::TAU;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct Engine {
    world: Game,
    player_buf: [f32; 25],
    enemies_buf: Vec<f32>,
    bullets_buf: Vec<f32>,
    drops_buf: Vec<f32>,
    hazards_buf: Vec<f32>,
    fx_buf: Vec<f32>,
    moves_buf: Vec<f32>,
}

impl Engine {
    fn pack(&mut self) {
        let stats = self.world.stats();
        self.world.pack_moves(&mut self.moves_buf, &stats);
        let g = &self.world;
        let active_mon = g.active_mon();
        let active_species = active_mon.map(|m| m.id as f32).unwrap_or(-1.0);
        let active_evo = active_mon.map(|m| if is_buddy(m.id) { g.buddy_form(m.id) as f32 } else { m.evo as f32 }).unwrap_or(0.0);
        let active_shiny = if active_mon.map(|m| m.shiny).unwrap_or(false) {
            1.0
        } else {
            0.0
        };
        let hp_ratio = active_mon
            .map(|m| (m.hp as f32 / m.max.max(1) as f32).clamp(0.0, 1.0))
            .unwrap_or(1.0);
        let xp_ratio = (g.run.run_xp as f32 / g.xp_next().max(1) as f32).clamp(0.0, 1.0);
        let dash_ratio = (g.run.dash_cd / stats.dash_cd_max.max(0.01)).clamp(0.0, 1.0);
        let boss_hp_ratio = g
            .run
            .enemies
            .iter()
            .find(|e| e.boss)
            .map(|b| (b.hp / b.max_hp.max(1.0)).clamp(0.0, 1.0))
            .unwrap_or(-1.0);

        self.player_buf = [
            g.x,
            g.y,
            g.face as f32,
            if g.run.moving { 1.0 } else { 0.0 },
            g.minutes,
            g.map as f32,
            active_species,
            g.run.invuln,
            dash_ratio,
            hp_ratio,
            xp_ratio,
            stats.pickup_radius,
            if is_wild_map(g.map) && g.run.status == RunStatus::Fighting {
                1.0
            } else {
                0.0
            },
            boss_hp_ratio,
            g.run.hit_flash,
            g.run.elapsed,
            active_evo,
            (g.run.resonance / 100.0).clamp(0.0, 1.0),
            g.run.haste_t,
            g.run.shield_hp,
            g.run.dash_t,
            g.run.cast_pulse,
            g.run.dash_dx,
            g.run.dash_dy,
            active_shiny,
        ];

        // enemies_buf (stride 15)
        self.enemies_buf.clear();
        for e in &g.run.enemies {
            let capturable = e.roaming
                && e.hp > 0.0
                && (e.hp <= e.max_hp * 0.35 || e.break_t > 0.0 || (e.shield_max > 0 && e.shield == 0));
            let flags = (if e.elite { 1 } else { 0 })
                | (if e.boss { 2 } else { 0 })
                | (if e.freeze_t > 0.0 { 4 } else { 0 })
                | (if e.enraged { 8 } else { 0 })
                | (if e.burn_t > 0.0 { 16 } else { 0 })
                | (if e.poison_t > 0.0 { 32 } else { 0 })
                | (if e.shock_t > 0.0 { 64 } else { 0 })
                | (if e.wet_t > 0.0 { 128 } else { 0 })
                | (if e.mark_t > 0.0 { 256 } else { 0 })
                | (if e.fragment { 512 } else { 0 })
                | (if e.swarm { 1024 } else { 0 })
                | (if e.bounty { 2048 } else { 0 })
                | (if e.roaming { 4096 } else { 0 })
                | (if e.shiny { 8192 } else { 0 })
                | (if capturable { 16384 } else { 0 })
                | (if e.apex_lord.is_some() { 32768 } else { 0 })
                | (if e.apex_p2 { 65536 } else { 0 })
                | (if e.molten_armor { 131072 } else { 0 })
                | (if e.channel_t > 0.0 { 262144 } else { 0 })
                | (if e.vuln_t > 0.0 { 524288 } else { 0 });
            let state = match e.state {
                EnemyState::Chase => 0.0,
                EnemyState::Windup => 1.0,
                EnemyState::Charge => 2.0,
            };
            let extra = if e.break_t > 0.0 {
                1.0
            } else if e.treasure {
                2.0
            } else {
                0.0
            };
            self.enemies_buf.extend_from_slice(&[
                e.uid as f32,
                e.species as f32,
                e.x,
                e.y,
                (e.hp / e.max_hp.max(1.0)).clamp(0.0, 1.0),
                flags as f32,
                state,
                e.state_t,
                e.hit_flash,
                e.face,
                e.aim_x,
                e.aim_y,
                e.shield as f32,
                e.weak_mask as f32,
                extra,
            ]);
        }

        // bullets_buf (stride 9)
        self.bullets_buf.clear();
        for b in &g.run.bullets {
            self.bullets_buf.extend_from_slice(&[
                if b.enemy { 1.0 } else { 0.0 },
                b.style as f32,
                b.element as f32,
                b.x,
                b.y,
                b.vx,
                b.vy,
                b.radius,
                b.age,
            ]);
        }
        // Pack Flame Orbit / Solar Corona orbs
        if is_wild_map(g.map) {
            if let Some(orbit) = g.run.active_skills.iter().find(|s| s.id == 0) {
                let evolved = orbit.level >= 6;
                let orbs = if evolved {
                    8 + stats.extra_proj as usize
                } else {
                    (2 + orbit.level as i32 + stats.extra_proj) as usize
                };
                let radius =
                    (if evolved { 2.75 } else { 1.85 + 0.16 * orbit.level as f32 }) * stats.area_mult;
                for oi in 0..orbs {
                    let ang = orbit.phase + (oi as f32 * TAU) / orbs as f32;
                    let ox = g.x + ang.cos() * radius;
                    let oy = g.y + ang.sin() * radius;
                    self.bullets_buf.extend_from_slice(&[
                        0.0,
                        2.0,
                        if evolved { 7.0 } else { 0.0 },
                        ox,
                        oy,
                        -ang.sin() * 4.0,
                        ang.cos() * 4.0,
                        (if evolved { 0.42 } else { 0.34 }) * stats.area_mult,
                        orbit.phase,
                    ]);
                }
            }
            // Pack Crystal Aegis / Bastion Monolith orbiting shields
            if g.run.crystal_orbs > 0 {
                let evolved = g.run.crystal_max_orbs >= 4;
                let orb_r = 1.65 * stats.area_mult.min(1.35);
                for oi in 0..g.run.crystal_orbs as usize {
                    let ang = g.run.crystal_phase + (oi as f32 * TAU) / (g.run.crystal_orbs.max(1) as f32);
                    let ox = g.x + ang.cos() * orb_r;
                    let oy = g.y + ang.sin() * orb_r;
                    self.bullets_buf.extend_from_slice(&[
                        0.0,
                        9.0,
                        if evolved { 7.0 } else { 4.0 },
                        ox,
                        oy,
                        -ang.sin() * 3.0,
                        ang.cos() * 3.0,
                        if evolved { 0.42 } else { 0.34 },
                        g.run.crystal_phase,
                    ]);
                }
            }
        }

        // drops_buf (stride 6)
        self.drops_buf.clear();
        for d in &g.run.drops {
            self.drops_buf.extend_from_slice(&[
                d.kind as f32,
                d.value as f32,
                d.x,
                d.y,
                d.age,
                d.tier as f32,
            ]);
        }

        // hazards_buf (stride 7)
        self.hazards_buf.clear();
        for h in &g.run.hazards {
            let progress = (h.age / h.duration.max(0.01)).clamp(0.0, 1.0);
            if h.kind == 3 || h.kind == 6 {
                self.hazards_buf.extend_from_slice(&[
                    h.kind as f32,
                    h.element as f32,
                    h.x,
                    h.y,
                    h.x2,
                    h.y2,
                    progress,
                ]);
            } else {
                self.hazards_buf.extend_from_slice(&[
                    h.kind as f32,
                    h.element as f32,
                    h.x,
                    h.y,
                    h.radius,
                    progress,
                    h.radius,
                ]);
            }
        }

        if g.run.shrine_active {
            self.hazards_buf.extend_from_slice(&[
                9.0,
                g.run.shrine_elem as f32,
                g.run.shrine_x,
                g.run.shrine_y,
                2.2,
                g.run.shrine_prog,
                2.2,
            ]);
        }

        // Biome contraptions (kind 19)
        for c in &g.run.contraptions {
            let prog = if c.cd <= 0.0 {
                1.0
            } else {
                (1.0 - c.cd / c.max_cd.max(0.01)).clamp(0.0, 0.99)
            };
            self.hazards_buf.extend_from_slice(&[
                19.0,
                c.kind as f32,
                c.x,
                c.y,
                3.2,
                prog,
                3.2,
            ]);
        }

        // Bond companion echoes (kind 20)
        let b_len = g.run.bond_companions.len().max(1);
        for (i, bc) in g.run.bond_companions.iter().enumerate() {
            let ang = bc.angle + (i as f32 * TAU) / (b_len as f32);
            self.hazards_buf.extend_from_slice(&[
                20.0,
                bc.species as f32,
                g.x + ang.cos() * 1.45,
                g.y + ang.sin() * 1.45,
                0.6,
                if bc.shiny { 1.0 } else { 0.0 },
                0.6,
            ]);
        }

        // fx_buf (stride 8)
        self.fx_buf.clear();
        for f in &g.run.fx {
            self.fx_buf.extend_from_slice(&[
                f.kind as f32,
                f.element as f32,
                f.x,
                f.y,
                f.x2,
                f.y2,
                f.radius,
                f.value,
            ]);
        }
    }
}

#[wasm_bindgen]
impl Engine {
    #[wasm_bindgen(constructor)]
    pub fn new(seed: u32) -> Self {
        let mut e = Self {
            world: Game {
                seed,
                ..Default::default()
            },
            player_buf: [0.0; 25],
            enemies_buf: vec![],
            bullets_buf: vec![],
            drops_buf: vec![],
            hazards_buf: vec![],
            fx_buf: vec![],
            moves_buf: vec![],
        };
        e.pack();
        e
    }

    pub fn tick(&mut self, dt: f32, mx: f32, my: f32, dash: bool) -> Vec<String> {
        let ev = self.world.tick(dt, mx, my, dash);
        self.pack();
        ev
    }

    pub fn send(&mut self, c: Command) -> Vec<String> {
        self.world.run.fx.clear();
        self.world.run.moves.clear();
        let ev = self.world.act(c);
        self.pack();
        ev
    }

    pub fn hud(&self) -> String {
        serde_json::to_string(&self.world.hud()).unwrap()
    }

    pub fn quest(&self) -> usize {
        self.world.quest()
    }

    pub fn save(&self) -> String {
        self.world.save()
    }

    pub fn load(&mut self, s: &str) -> bool {
        if let Some(g) = Game::load(s) {
            self.world = g;
            self.pack();
            true
        } else {
            false
        }
    }

    pub fn player_ptr(&self) -> *const f32 {
        self.player_buf.as_ptr()
    }
    pub fn player_len(&self) -> usize {
        self.player_buf.len()
    }
    pub fn enemies_ptr(&self) -> *const f32 {
        self.enemies_buf.as_ptr()
    }
    pub fn enemies_len(&self) -> usize {
        self.enemies_buf.len()
    }
    pub fn bullets_ptr(&self) -> *const f32 {
        self.bullets_buf.as_ptr()
    }
    pub fn bullets_len(&self) -> usize {
        self.bullets_buf.len()
    }
    pub fn drops_ptr(&self) -> *const f32 {
        self.drops_buf.as_ptr()
    }
    pub fn drops_len(&self) -> usize {
        self.drops_buf.len()
    }
    pub fn hazards_ptr(&self) -> *const f32 {
        self.hazards_buf.as_ptr()
    }
    pub fn hazards_len(&self) -> usize {
        self.hazards_buf.len()
    }
    pub fn moves_ptr(&self) -> *const f32 {
        self.moves_buf.as_ptr()
    }
    pub fn moves_len(&self) -> usize {
        self.moves_buf.len()
    }
    pub fn fx_ptr(&self) -> *const f32 {
        self.fx_buf.as_ptr()
    }
    pub fn fx_len(&self) -> usize {
        self.fx_buf.len()
    }
}

/// Each record contains a timestamp followed by a 16-float move. No live Engine access.
#[wasm_bindgen]
pub fn preview_moves(id: usize, level: u8, flags: u8) -> Vec<f32> {
    Game::preview_moves(id, level, flags)
}
