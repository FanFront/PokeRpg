use super::*;

// Ranks are per look. 0 = missing, 1 = owned, 2 = mastered.
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq)]
pub struct Buddies {
    pub outfit: u8,
    pub costumes: [u8; 8],
    pub stones: [u8; 8],
}

impl Default for Buddies {
    fn default() -> Self {
        Self {
            outfit: 0,
            costumes: [0; 8],
            stones: [1, 1, 1, 0, 0, 0, 0, 0],
        }
    }
}

impl Buddies {
    pub(crate) fn rank(&self, sp: usize, form: u8) -> u8 {
        if !(1..=8).contains(&form) {
            return 0;
        }
        let ranks = if sp == PIKACHU {
            self.costumes
        } else {
            self.stones
        };
        ranks[form as usize - 1]
    }
    pub(crate) fn valid(&self) -> bool {
        (self.outfit == 0 || self.rank(PIKACHU, self.outfit) > 0)
            && self.costumes.iter().all(|&n| n <= 2)
            && self.stones.iter().all(|&n| n <= 2)
            && self.stones[..3].iter().all(|&n| n > 0)
    }
}

#[derive(Default, Clone, Copy, Serialize, Deserialize, Debug, PartialEq)]
pub struct Shift {
    pub form: u8,
    pub remaining: f32,
    pub cooldown: f32,
}

impl Shift {
    pub(crate) fn tick(&mut self, dt: f32) {
        self.remaining = (self.remaining - dt).max(0.);
        self.cooldown = (self.cooldown - dt).max(0.);
        if self.remaining == 0. {
            self.form = 0;
        }
    }
    pub(crate) fn valid(&self) -> bool {
        self.form <= 8
            && (self.form == 0) == (self.remaining == 0.)
            && (0.0..=14.).contains(&self.remaining)
            && (self.remaining..=22.).contains(&self.cooldown)
    }
}

impl Game {
    pub(crate) fn unlock_buddies(&mut self) {
        for id in [PIKACHU, EEVEE] {
            self.meta.roster[id].unlocked = true;
            self.seen[id] = 2;
        }
    }

    pub fn buddy_form(&self, sp: usize) -> u8 {
        match sp {
            PIKACHU => self.meta.buddies.outfit,
            EEVEE if is_wild_map(self.map) => self.run.shift.form,
            _ => 0,
        }
    }

    pub(crate) fn buddy_element(&self, sp: usize) -> usize {
        if sp == EEVEE {
            [7, 0, 1, 2, 3, 4, 5, 6, 7][self.buddy_form(sp) as usize]
        } else {
            creature_kind(sp)
        }
    }

    pub(crate) fn wear(&mut self, form: u8) -> Vec<String> {
        if !is_wild_map(self.map)
            && self.meta.roster[PIKACHU].unlocked
            && (form == 0 || self.meta.buddies.rank(PIKACHU, form) > 0)
        {
            self.meta.buddies.outfit = form;
        }
        vec![]
    }

    pub(crate) fn bond(&mut self, sp: usize, form: u8) -> Vec<String> {
        if !is_buddy(sp)
            || is_wild_map(self.map)
            || !self.meta.roster[sp].unlocked
            || !(1..=8).contains(&form)
        {
            return vec![];
        }
        let rank = self.meta.buddies.rank(sp, form);
        let (shards, cores) = match rank {
            0 => (20 * form as u32, 0),
            1 => (30, 1),
            _ => return vec![],
        };
        if self.meta.shards < shards || self.meta.roster[sp].cores < cores {
            return vec![];
        }
        self.meta.shards -= shards;
        self.meta.roster[sp].cores -= cores;
        let slot = form as usize - 1;
        if sp == PIKACHU {
            self.meta.buddies.costumes[slot] += 1;
            if rank == 0 {
                self.meta.buddies.outfit = form;
            }
        } else {
            self.meta.buddies.stones[slot] += 1;
        }
        vec![]
    }

    pub(crate) fn transform(&mut self, form: u8) -> Vec<String> {
        if !is_wild_map(self.map)
            || self.run.status != RunStatus::Fighting
            || !self.active_mon().is_some_and(|m| m.id == EEVEE && m.hp > 0)
            || self.run.shift.cooldown > 0.
            || !(1..=8).contains(&form)
        {
            return vec![];
        }
        let rank = self.meta.buddies.rank(EEVEE, form);
        if rank == 0 {
            return vec![];
        }
        let mastered = rank == 2;
        self.run.shift = Shift {
            form,
            remaining: if mastered { 14. } else { 10. },
            cooldown: 22.,
        };
        self.run.basic_cd = 0.;
        vec![]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn started() -> Game {
        let mut game = Game::default();
        game.act(Command::Choose(1));
        game
    }

    #[test]
    fn buddies_are_free_and_cannot_spawn_or_evolve() {
        let mut game = started();
        game.meta.shards = 1000;
        for sp in [PIKACHU, EEVEE] {
            assert!(game.meta.roster[sp].unlocked);
            game.meta.roster[sp].cores = 50;
            game.act(Command::EvolveSpirit(sp));
            assert_eq!(game.meta.roster[sp].evo, 0);
            game.act(Command::SetLead(sp));
            assert_eq!(game.team[0].id, sp);
            for boss in [false, true] {
                game.spawn_enemy_at(sp, 5., 5., true, false, boss);
            }
        }
        assert!(game.run.enemies.is_empty());
        assert_eq!(game.meta.shards, 1000);
    }

    #[test]
    fn wardrobe_is_persistent_and_checks_resources_and_location() {
        let mut game = started();
        game.act(Command::Wear(8));
        game.act(Command::Bond {
            sp: PIKACHU,
            form: 8,
        });
        assert_eq!(game.meta.buddies.outfit, 0);
        game.act(Command::Bond {
            sp: PIKACHU,
            form: 1,
        });
        assert_eq!(game.meta.buddies.outfit, 1);
        assert_eq!(game.meta.shards, 0);
        game.meta.shards = 30;
        game.meta.roster[PIKACHU].cores = 1;
        game.act(Command::Bond {
            sp: PIKACHU,
            form: 1,
        });
        assert_eq!(game.meta.buddies.costumes[0], 2);
        assert_eq!(game.meta.roster[PIKACHU].cores, 0);
        let mut game = Game::load(&game.save()).unwrap();
        game.act(Command::SetLead(PIKACHU));
        game.enter_wild();
        game.act(Command::Wear(0));
        assert_eq!(game.buddy_form(PIKACHU), 1);
        game.act(Command::Transform(1));
        assert_eq!(game.run.shift.form, 0);
    }

    #[test]
    fn all_elements_unlock_and_expire_without_permanent_evolution() {
        for form in 1..=8 {
            let mut game = started();
            game.act(Command::SetLead(EEVEE));
            game.meta.shards = 500;
            game.meta.roster[EEVEE].cores = 1;
            if form > 3 {
                let mut locked = game.clone();
                locked.enter_wild();
                locked.act(Command::Transform(form));
                assert_eq!(locked.run.shift.form, 0);
                game.act(Command::Bond { sp: EEVEE, form });
            }
            game.act(Command::Bond { sp: EEVEE, form });
            game.enter_wild();
            game.act(Command::Transform(form));
            assert_eq!(game.buddy_element(EEVEE), form as usize - 1);
            assert_eq!(game.run.shift.remaining, 14.);
            let mut game = Game::load(&game.save()).unwrap();
            game.act(Command::Transform(1));
            assert_eq!(game.run.shift.form, form);
            game.run.shift.tick(14.);
            assert_eq!(game.buddy_form(EEVEE), 0);
            assert_eq!(game.run.shift.cooldown, 8.);
            assert_eq!(game.team[0].evo, 0);
            game.run.resonance = 100.;
            game.trigger_ultimate();
            assert_eq!(game.run.shift.cooldown, 0.);
        }
    }
}
