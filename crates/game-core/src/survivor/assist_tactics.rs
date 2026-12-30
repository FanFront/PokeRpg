use super::*;

pub(super) const RANGE: f32 = 5.5;
pub(super) const CLEAR: f32 = 4.2;
pub(super) const SHRED: u8 = 2;
const COOLDOWN: f32 = 6.;
const CROWD: usize = 5;
const DAMAGE: f32 = 1.4;
const PER_SHOT: f32 = 2.;
const MAX_GAIN: f32 = 10.;
const HEAL_PERCENT: i32 = 8;

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub enum Tactic {
    Breakout,
    Escort,
    Breach,
    Relief,
}
use Tactic::*;
fn tactic(kind: usize) -> Tactic {
    match kind {
        0 | 5 => Breakout,
        1 | 6 => Escort,
        3 | 4 => Breach,
        2 | 7 => Relief,
        _ => unreachable!(),
    }
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Record {
    pub cooldown: f32,
    pub counts: [u32; 4],
    pub gains: [f32; 4],
    #[cfg(test)]
    #[serde(skip)]
    pub disabled: bool,
    #[cfg(test)]
    #[serde(skip)]
    pub immediate: bool,
}
#[derive(Debug, Serialize, PartialEq)]
pub struct Preview {
    pub tactic: Tactic,
    pub reason: &'static str,
    pub amount: f32,
}
#[derive(Default)]
pub(super) struct Field {
    nearby: usize,
    ordinary: usize,
    target: Option<(usize, f32)>,
    pub shots: usize,
}
fn ordinary(e: &Enemy) -> bool {
    !(e.elite || e.treasure || e.boss || e.mini_boss || e.burrowed())
}
impl Field {
    pub fn hit(&mut self, i: usize, e: &Enemy, d: f32) {
        self.nearby += 1;
        self.ordinary += ordinary(e) as usize;
        if (e.boss || e.mini_boss)
            && e.shield_max > 0
            && e.shield > SHRED
            && e.break_t <= 0.
            && self.target.is_none_or(|(_, best)| d < best)
        {
            self.target = Some((i, d));
        }
    }
}
fn evaluate(
    kind: usize,
    hp: i32,
    max: i32,
    charged: bool,
    cd: f32,
    room: f32,
    f: &Field,
) -> Preview {
    let tactic = tactic(kind);
    let (reason, amount) = if !charged || hp <= 0 {
        ("waiting", 0.)
    } else if cd > 0. {
        ("cooldown", cd)
    } else {
        match tactic {
            Breakout if f.nearby < CROWD => ("crowd", f.nearby as f32),
            Breakout if f.ordinary == 0 => ("ordinary", 0.),
            Breakout => ("ready", f.ordinary as f32),
            Escort if room <= 0. => ("full", 0.),
            Escort if f.shots == 0 => ("shots", 0.),
            Escort => ("ready", (f.shots as f32 * PER_SHOT).min(MAX_GAIN).min(room)),
            Breach if f.target.is_none() => ("boss", 0.),
            Breach => ("ready", 1.),
            Relief if hp > max / 2 => ("health", 0.),
            Relief => (
                "ready",
                ((max * HEAL_PERCENT / 100).max(1).min(max - hp)) as f32,
            ),
        }
    };
    Preview {
        tactic,
        reason,
        amount,
    }
}

pub(super) struct Effect {
    tactic: Tactic,
    target: Option<usize>,
    amount: f32,
}
impl Effect {
    pub fn boost(&mut self, i: usize, e: &Enemy) -> (u8, f32) {
        if e.hp > 0. {
            if self.tactic == Breakout && ordinary(e) {
                self.amount += 1.;
                return (0, DAMAGE);
            }
            if self.target == Some(i) && e.break_t <= 0. && e.shield > SHRED {
                self.amount += 1.;
                return (1, 1.);
            }
        }
        (0, 1.)
    }
    pub fn finish(self, record: &mut Record) -> String {
        if self.amount <= 0. {
            return String::new();
        }
        record.cooldown = COOLDOWN;
        record.counts[self.tactic as usize] += 1;
        record.gains[self.tactic as usize] += self.amount;
        let unit = match self.tactic {
            Breakout => "hits",
            Escort => "shield",
            Breach => "shred",
            Relief => "HP",
        };
        let amount = (self.amount * 100.).round() / 100.;
        format!(" · {:?} +{} {}", self.tactic, amount, unit)
    }
}
const MAX_WAIT: f32 = 0.6;
const OUTER: f32 = 1.0;
impl Game {
    // Re-entered only after the usual health, threat and weakness checks.
    pub(super) fn wait_for_tactic(&mut self, idx: usize, dt: f32) -> bool {
        #[cfg(test)]
        if self.run.tactics.disabled || self.run.tactics.immediate {
            return false;
        }
        let remaining = match self.run.assist_wait {
            Some((target, left)) if target == idx => left - dt,
            Some(_) => return false,
            None => MAX_WAIT,
        };
        if remaining <= 1e-5 || self.run.tactics.cooldown > 0. {
            return false;
        }
        let Some(p) = self.tactic_preview() else {
            return false;
        };
        let near = match p.reason {
            "crowd" => p.amount as usize + 1 == CROWD,
            "shots" => self.run.bullets.iter().any(|b| {
                let dx = b.x - self.x;
                let dy = b.y - self.y;
                b.enemy && dx * b.vx + dy * b.vy < 0. && dx.hypot(dy) <= CLEAR + OUTER
            }),
            _ => false,
        };
        if near {
            self.run.assist_wait = Some((idx, remaining));
        }
        near
    }

    pub(super) fn tactic_preview(&self) -> Option<Preview> {
        if self.map != 2 || self.run.status != RunStatus::Fighting || self.team.len() < 2 {
            return None;
        }
        let m = self.team.get(self.active)?;
        let kind = data().species[m.id].kind;
        let charged = self
            .team
            .iter()
            .zip(self.run.assist_charge)
            .enumerate()
            .any(|(i, (m, c))| i != self.active && m.hp > 0 && c >= 100.);
        let mut f = Field::default();
        let mut room = 0.;
        if charged && self.run.tactics.cooldown <= 0. {
            match tactic(kind) {
                Breakout | Breach => {
                    for (i, e) in self.run.enemies.iter().enumerate() {
                        let d = (e.x - self.x).hypot(e.y - self.y);
                        if d <= RANGE && e.hp > 0. {
                            f.hit(i, e, d)
                        }
                    }
                }
                Escort => {
                    f.shots = self
                        .run
                        .bullets
                        .iter()
                        .filter(|b| b.enemy && (b.x - self.x).hypot(b.y - self.y) <= CLEAR)
                        .count();
                    room = self.max_shield_cap()
                        - self.run.shield_hp
                        - if self.relic_count(2) > 0 { 15. } else { 0. };
                }
                Relief => (),
            }
        }
        Some(evaluate(
            kind,
            m.hp,
            m.max,
            charged,
            self.run.tactics.cooldown,
            room,
            &f,
        ))
    }
    pub(super) fn start_tactic(&mut self, out: usize, f: &Field) -> Option<Effect> {
        #[cfg(test)]
        if self.run.tactics.disabled {
            return None;
        }
        let m = &self.team[out];
        let p = evaluate(
            data().species[m.id].kind,
            m.hp,
            m.max,
            true,
            self.run.tactics.cooldown,
            self.max_shield_cap() - self.run.shield_hp,
            f,
        );
        if p.reason != "ready" {
            return None;
        }
        let mut effect = Effect {
            tactic: p.tactic,
            target: None,
            amount: 0.,
        };
        match p.tactic {
            Breakout => (),
            Breach => effect.target = f.target.map(|x| x.0),
            Escort => {
                let before = self.run.shield_hp;
                self.add_shield(p.amount);
                effect.amount = self.run.shield_hp - before
            }
            Relief => {
                self.team[out].hp += p.amount as i32;
                effect.amount = p.amount
            }
        }
        Some(effect)
    }
}

#[cfg(test)]
mod tests;
