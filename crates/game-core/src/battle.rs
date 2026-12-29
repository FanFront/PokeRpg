use super::*;
fn strike(
    a: &mut Mon,
    b: &mut Mon,
    index: usize,
    boost: bool,
    seed: &mut u32,
    log: &mut Vec<String>,
) {
    if a.hp == 0 || b.hp == 0 {
        return;
    }
    let db = data();
    let atk = &db.species[a.id];
    let def = &db.species[b.id];
    if ["sleep", "freeze", "shock"].contains(&a.status.as_str()) {
        let skip = a.status != "shock" || roll(seed, 3) == 0;
        a.status.clear();
        if skip {
            log.push(format!("{} missed a turn.", a.name()));
            return;
        }
    }
    let id = if a.pp[index] > 0 {
        a.pp[index] -= 1;
        a.skills[index]
    } else {
        18
    };
    let s = &db.moves[id];
    if roll(seed, 100) >= s.3 {
        log.push(format!("{} missed!", a.name()));
        return;
    }
    let eff = db.chart[s.1][def.kind];
    let crit = roll(seed, 12) == 0;
    let physical = matches!(s.1, 2 | 4 | 7);
    let power = s.2 + atk.stats[if physical { 1 } else { 3 }] + a.level * 2
        - def.stats[if physical { 2 } else { 4 }]
        - b.level;
    let damage = ((power.max(4) as f32
        * 0.65
        * eff
        * if boost { 1.8 } else { 1. }
        * if crit { 1.5 } else { 1. }) as i32)
        .max(0);
    b.hp = (b.hp - damage).max(0);
    if damage > 0 && !s.6.is_empty() && roll(seed, 100) < 28 {
        b.status = s.6.clone()
    }
    log.push(format!(
        "{} · {}   −{} HP{}{}",
        a.name(),
        s.0,
        damage,
        if crit { "  Critical!" } else { "" },
        if eff > 1. {
            "  Super effective!"
        } else if eff == 0. {
            "  Immune"
        } else {
            ""
        }
    ));
}
impl Game {
    pub(super) fn turn(&mut self, c: Command) -> Vec<String> {
        use Command::*;
        let mut log = vec![];
        let mut player = None;
        match c {
            Run if !self.trainer => {
                self.foe = None;
                return vec!["Escaped safely.".into()];
            }
            Item(i @ 0..=1) if !self.trainer && self.bag[i] > 0 => {
                let f = self.foe.as_ref().unwrap();
                self.bag[i] -= 1;
                let chance = data().species[f.id].rate
                    + ((f.max - f.hp) * 55 / f.max) as u32
                    + 35 * i as u32;
                if roll(&mut self.seed, 100) < chance {
                    let mut f = self.foe.take().unwrap();
                    self.seen[f.id] = 2;
                    log.push(format!(
                        "Caught {}! Sent to {}.",
                        f.name(),
                        if self.team.len() < 6 {
                            "party"
                        } else {
                            "storage"
                        }
                    ));
                    f.heal();
                    self.team.push(f);
                    self.team[0].gain(&mut log);
                    return log;
                }
                log.push("It broke free!".into())
            }
            Item(i) => {
                if let Some(s) = self.use_item(i) {
                    log.push(s.into())
                } else {
                    return vec!["Cannot use that now.".into()];
                }
            }
            Switch(i) if i > 0 && i < self.team.len().min(6) && self.team[i].hp > 0 => {
                self.team.swap(i, 0);
                log.push(format!("Go, {}!", self.team[0].name()))
            }
            Move(i) | Boost(i) if i < self.team[0].skills.len() => {
                let boost = matches!(c, Boost(_));
                if boost && self.resonance < 3 {
                    return vec![];
                }
                if boost {
                    self.resonance = 0
                }
                if self.team[0].pp[i] == 0 && self.team[0].pp.iter().any(|&p| p > 0) {
                    return vec!["Out of PP.".into()];
                }
                player = Some((i, boost))
            }
            _ => return vec![],
        }
        let a = &mut self.team[0];
        let b = self.foe.as_mut().unwrap();
        let db = data();
        let j = roll(&mut self.seed, b.skills.len() as u32) as usize;
        let speed = |m: &Mon, i: usize| {
            db.moves[m.skills[i]].5 * 1000 + db.species[m.id].stats[5] + m.level
        };
        let first = player.is_some_and(|(i, _)| speed(a, i) >= speed(b, j));
        if !first {
            strike(b, a, j, false, &mut self.seed, &mut log)
        }
        if let Some((i, boost)) = player {
            strike(a, b, i, boost, &mut self.seed, &mut log)
        }
        if first {
            strike(b, a, j, false, &mut self.seed, &mut log)
        }
        self.resonance = (self.resonance + 1).min(3);
        for m in [&mut *a, &mut *b] {
            if matches!(m.status.as_str(), "burn" | "poison") {
                m.hp = (m.hp - 3).max(0)
            }
        }
        if a.hp == 0 {
            if let Some(i) = self.team.iter().take(6).position(|m| m.hp > 0) {
                self.team.swap(0, i);
                log.push(format!("Go, {}!", self.team[0].name()))
            } else {
                self.foe = None;
                self.trainer = false;
                self.map = 1;
                self.x = 5;
                self.y = 5;
                self.rest();
                log.push("Defeated · Aster brought you back to the lab.".into());
                return log;
            }
        }
        if b.hp == 0 {
            self.foe = None;
            self.team[0].gain(&mut log);
            if self.trainer {
                self.won = true;
                self.trainer = false;
                self.bag[1] += 3;
                log.push("Wind crest won! Return to the lab.".into())
            } else {
                log.push("Victory · +15 XP".into())
            }
        }
        log
    }
}
