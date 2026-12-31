//! Firstlight Village RPG expansion: Bounty Board, idle Spirit Dispatch,
//! Village Facility upgrades, Biome Sigils & Biome Crests, and Starting Biome unlock.
use super::*;

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub struct BountyState {
    pub template_id: usize,
    #[serde(default)]
    pub biome: Option<u8>,
    pub progress: u32,
    pub target: u32,
    pub claimed: bool,
    pub reward_shards: u32,
    #[serde(default)]
    pub reward_egg: Option<usize>,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub struct DispatchSlot {
    pub species: usize,
    pub biome: usize,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub struct DispatchReportItem {
    pub species: usize,
    pub biome: usize,
    pub practice_gain: u32,
    pub shards_gain: u32,
    #[serde(default)]
    pub egg_species: Option<usize>,
    #[serde(default)]
    pub nature_unlocked: Option<u8>,
}

pub const CREST_SHARD_COSTS: [u32; 3] = [40, 90, 160];
pub const CREST_SIGIL_COSTS: [u32; 3] = [1, 2, 4];

fn biome_egg_pool(biome: usize) -> &'static [usize] {
    match biome {
        0 => &[2, 5, 10, 13],     // Breeze
        1 => &[0, 4, 8, 12, 16],  // Ember
        2 => &[1, 6, 9, 14, 17],  // Frost
        _ => &[3, 7, 11, 15],     // Storm
    }
}

impl Game {
    pub fn max_dispatch_slots(&self) -> usize {
        1 + usize::from(self.meta.facilities[2] >= 1) + usize::from(self.meta.facilities[2] >= 2)
    }

    pub fn bounty_reroll_cost(&self) -> u32 {
        if self.meta.facilities[1] >= 1 && self.meta.bounty_rerolls_used == 0 {
            0
        } else {
            15
        }
    }

    pub fn active_crest(&self) -> Option<(u8, u8)> {
        let id = self.meta.equipped_crest?;
        let tier = *self.meta.crest_tiers.get(id as usize)?;
        if tier > 0 { Some((id, tier)) } else { None }
    }

    pub fn crest_tier(&self, id: u8) -> u8 {
        if self.meta.equipped_crest == Some(id) {
            self.meta.crest_tiers.get(id as usize).copied().unwrap_or(0)
        } else {
            0
        }
    }

    pub fn camp_discount_mult(&self) -> f32 {
        match self.meta.facilities[0] {
            0 => 1.0,
            1 => 0.85,
            _ => 0.75,
        }
    }

    pub fn recall_dispatched_species(&mut self, sp: usize) -> bool {
        let before = self.meta.dispatches.len();
        self.meta.dispatches.retain(|d| d.species != sp);
        self.meta.dispatches.len() != before
    }

    pub fn set_start_biome(&mut self, map_id: usize) -> Vec<String> {
        if is_wild_map(self.map) || !(2..=5).contains(&map_id) {
            return vec![];
        }
        if map_id > 2 && (self.meta.tier_clears & 1) == 0 {
            return vec!["Clear Breeze Meadow first!".into()];
        }
        self.meta.start_biome = map_id;
        vec![format!("Start biome: {}", data().maps[map_id].name)]
    }

    pub fn upgrade_facility(&mut self, id: usize) -> Vec<String> {
        if is_wild_map(self.map) || id >= FACILITY_COUNT {
            return vec![];
        }
        let Some(def) = data().village_facilities.get(id) else {
            return vec![];
        };
        let lv = self.meta.facilities[id] as usize;
        if lv >= def.max_lv as usize {
            return vec![];
        }
        let shard_cost = def.shard_costs[lv];
        let sigil_cost = def.sigil_costs[lv];
        let biome = def.sigil_biome;
        if self.meta.shards < shard_cost || self.meta.sigils[biome] < sigil_cost {
            return vec![];
        }
        self.meta.shards -= shard_cost;
        self.meta.sigils[biome] -= sigil_cost;
        self.meta.facilities[id] = (lv + 1) as u8;
        vec![format!("{} Lv.{}!", def.name, lv + 1)]
    }

    pub fn forge_crest(&mut self, id: usize) -> Vec<String> {
        if is_wild_map(self.map) || id >= BIOME_COUNT {
            return vec![];
        }
        let tier = self.meta.crest_tiers[id] as usize;
        if tier >= 3 {
            return vec![];
        }
        let shard_cost = CREST_SHARD_COSTS[tier];
        let sigil_cost = CREST_SIGIL_COSTS[tier];
        if self.meta.shards < shard_cost || self.meta.sigils[id] < sigil_cost {
            return vec![];
        }
        if self.meta.apex_kills[id] == 0 && self.meta.sigils[id] < sigil_cost {
            return vec![];
        }
        self.meta.shards -= shard_cost;
        self.meta.sigils[id] -= sigil_cost;
        self.meta.crest_tiers[id] = (tier + 1) as u8;
        if self.meta.equipped_crest.is_none() {
            self.meta.equipped_crest = Some(id as u8);
        }
        let name = data()
            .apex_lords
            .get(id)
            .map(|l| l.crest_name.as_str())
            .unwrap_or("Crest");
        vec![format!("{name} Tier {}!", tier + 1)]
    }

    pub fn equip_crest(&mut self, opt: Option<usize>) -> Vec<String> {
        if is_wild_map(self.map) {
            return vec![];
        }
        match opt {
            None => {
                self.meta.equipped_crest = None;
                vec!["Crest unequipped".into()]
            }
            Some(id) if id < BIOME_COUNT && self.meta.crest_tiers[id] > 0 => {
                self.meta.equipped_crest = Some(id as u8);
                let name = data()
                    .apex_lords
                    .get(id)
                    .map(|l| l.crest_name.as_str())
                    .unwrap_or("Crest");
                vec![format!("Equipped {name}!")]
            }
            _ => vec![],
        }
    }

    fn make_bounty(&mut self, exclude: &[usize]) -> BountyState {
        let templates = &data().bounty_templates;
        let len = templates.len();
        let mut idx = roll(&mut self.seed, len as u32) as usize;
        for step in 0..len {
            let cand = (idx + step) % len;
            if !exclude.contains(&cand) {
                idx = cand;
                break;
            }
        }
        let tpl = &templates[idx];
        let tavern_lv = self.meta.facilities[1];
        let shard_mult = 1.0 + (tavern_lv as f32) * 0.20;
        let reward_shards = ((tpl.reward_shards as f32) * shard_mult).round() as u32;
        let reward_egg = tpl.reward_egg_biome.or_else(|| {
            if tavern_lv >= 2 {
                Some(roll(&mut self.seed, BIOME_COUNT as u32) as u8)
            } else {
                None
            }
        }).map(|b| {
            let pool = biome_egg_pool(b as usize);
            pool[roll(&mut self.seed, pool.len() as u32) as usize]
        });
        BountyState {
            template_id: tpl.id,
            biome: tpl.reward_egg_biome,
            progress: 0,
            target: tpl.target,
            claimed: false,
            reward_shards,
            reward_egg,
        }
    }

    pub fn ensure_bounties(&mut self) {
        if data().bounty_templates.is_empty() {
            return;
        }
        self.meta.bounties.retain(|b| b.template_id < data().bounty_templates.len());
        while self.meta.bounties.len() < BOUNTY_SLOTS {
            let used: Vec<usize> = self.meta.bounties.iter().map(|b| b.template_id).collect();
            let b = self.make_bounty(&used);
            self.meta.bounties.push(b);
        }
        self.meta.bounties.truncate(BOUNTY_SLOTS);
    }

    pub fn record_bounty_event(&mut self, kind: &str, amount: u32) {
        if amount == 0 {
            return;
        }
        let templates = &data().bounty_templates;
        for b in &mut self.meta.bounties {
            if b.claimed {
                continue;
            }
            if let Some(tpl) = templates.get(b.template_id) {
                if tpl.kind == kind && b.progress < b.target {
                    b.progress = (b.progress + amount).min(b.target);
                }
            }
        }
    }

    pub fn claim_bounty(&mut self, idx: usize) -> Vec<String> {
        if is_wild_map(self.map) || idx >= self.meta.bounties.len() {
            return vec![];
        }
        let b = self.meta.bounties[idx].clone();
        if b.claimed || b.progress < b.target {
            return vec![];
        }
        let mut msg = Vec::new();
        self.meta.shards += b.reward_shards;
        self.meta.total_shards_earned += b.reward_shards;
        msg.push(format!("Bounty claimed! +{} Shards", b.reward_shards));
        if let Some(sp) = b.reward_egg {
            if sp < PARTNERS {
                self.meta.eggs[sp] += 1;
                msg.push(format!("+1 {} Egg", data().species[sp].name));
            }
        }
        // Bounty Tavern Lv.3: 35% bonus Sigil on claim
        if self.meta.facilities[1] >= 3 && roll(&mut self.seed, 100) < 35 {
            let sig_b = b.biome.map(|x| x as usize).unwrap_or_else(|| roll(&mut self.seed, BIOME_COUNT as u32) as usize).min(BIOME_COUNT - 1);
            self.meta.sigils[sig_b] += 1;
            msg.push(format!("+1 {}", data().apex_lords[sig_b].sigil_name));
        }
        let used: Vec<usize> = self
            .meta
            .bounties
            .iter()
            .enumerate()
            .filter(|(i, _)| *i != idx)
            .map(|(_, x)| x.template_id)
            .collect();
        self.meta.bounties[idx] = self.make_bounty(&used);
        msg
    }

    pub fn reroll_bounties(&mut self) -> Vec<String> {
        if is_wild_map(self.map) {
            return vec![];
        }
        let cost = self.bounty_reroll_cost();
        if self.meta.shards < cost {
            return vec![];
        }
        self.meta.shards -= cost;
        self.meta.bounty_rerolls_used = self.meta.bounty_rerolls_used.saturating_add(1);
        let mut keep_ids: Vec<usize> = self
            .meta
            .bounties
            .iter()
            .filter(|b| b.progress >= b.target && !b.claimed)
            .map(|b| b.template_id)
            .collect();
        for i in 0..self.meta.bounties.len() {
            if self.meta.bounties[i].progress >= self.meta.bounties[i].target
                && !self.meta.bounties[i].claimed
            {
                continue;
            }
            let nb = self.make_bounty(&keep_ids);
            keep_ids.push(nb.template_id);
            self.meta.bounties[i] = nb;
        }
        vec![if cost == 0 {
            "Bounties refreshed (free)".into()
        } else {
            format!("Bounties refreshed (-{cost} Shards)")
        }]
    }

    pub fn assign_dispatch(&mut self, slot: usize, sp: usize, biome: usize) -> Vec<String> {
        if is_wild_map(self.map) || sp >= PARTNERS || biome >= BIOME_COUNT {
            return vec![];
        }
        if slot >= self.max_dispatch_slots() {
            return vec![];
        }
        if !self.meta.roster[sp].unlocked {
            return vec![];
        }
        if self.meta.squad.contains(&sp) {
            return vec!["Spirit is in active squad".into()];
        }
        if self.meta.dispatches.iter().enumerate().any(|(i, d)| i != slot && d.species == sp) {
            return vec!["Spirit already dispatched".into()];
        }
        if slot < self.meta.dispatches.len() {
            self.meta.dispatches[slot] = DispatchSlot { species: sp, biome };
        } else {
            self.meta.dispatches.push(DispatchSlot { species: sp, biome });
        }
        let sp_name = &data().species[sp].name;
        let b_name = &data().maps[2 + biome].name;
        vec![format!("Dispatched {sp_name} → {b_name}")]
    }

    pub fn recall_dispatch(&mut self, slot: usize) -> Vec<String> {
        if is_wild_map(self.map) || slot >= self.meta.dispatches.len() {
            return vec![];
        }
        let removed = self.meta.dispatches.remove(slot);
        vec![format!("Recalled {}", data().species[removed.species].name)]
    }

    pub(crate) fn resolve_dispatches_after_run(&mut self, valid_run: bool) {
        self.meta.bounty_rerolls_used = 0;
        self.meta.last_dispatch_report.clear();
        if !valid_run || self.meta.dispatches.is_empty() {
            return;
        }
        let pasture_lv = self.meta.facilities[2];
        let practice_gain = 3 + pasture_lv as u32;
        let shards_gain = 12 + (pasture_lv as u32) * 6;
        let egg_chance = 35 + (pasture_lv as u32) * 15;
        let active_slots = self.meta.dispatches.clone();
        let mut report = Vec::new();

        for d in active_slots {
            if d.species >= PARTNERS || !self.meta.roster[d.species].unlocked {
                continue;
            }
            self.meta.roster[d.species].practice += practice_gain;
            self.meta.shards += shards_gain;
            self.meta.total_shards_earned += shards_gain;

            let egg_species = if roll(&mut self.seed, 100) < egg_chance {
                let pool = biome_egg_pool(d.biome);
                let egg_sp = pool[roll(&mut self.seed, pool.len() as u32) as usize];
                self.meta.eggs[egg_sp] += 1;
                Some(egg_sp)
            } else {
                None
            };

            let nature_chance = if pasture_lv >= 3 {
                100
            } else if pasture_lv >= 2 {
                25
            } else {
                0
            };
            let mut nature_unlocked = None;
            if nature_chance > 0 && roll(&mut self.seed, 100) < nature_chance {
                let mask = self.meta.roster[d.species].natures_unlocked;
                let missing: Vec<u8> = (0..8u8).filter(|&b| (mask & (1u8 << b)) == 0).collect();
                if !missing.is_empty() {
                    let picked = missing[roll(&mut self.seed, missing.len() as u32) as usize];
                    self.meta.roster[d.species].natures_unlocked |= 1u8 << picked;
                    nature_unlocked = Some(picked);
                }
            }

            report.push(DispatchReportItem {
                species: d.species,
                biome: d.biome,
                practice_gain,
                shards_gain,
                egg_species,
                nature_unlocked,
            });
        }
        self.meta.last_dispatch_report = report;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn village_facilities_crests_and_start_biome() {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        // Cannot pick Ember before clearing Tier 0
        g.act(Command::SetStartBiome(3));
        assert_eq!(g.meta.start_biome, 2);

        // Clear Tier 0 -> unlock starting biome selector
        g.meta.tier_clears |= 1;
        g.act(Command::SetStartBiome(3));
        assert_eq!(g.meta.start_biome, 3);

        // Upgrade Camp Waystation (needs Breeze sigils)
        g.meta.shards = 500;
        g.meta.sigils = [4, 4, 4, 4];
        g.meta.apex_kills = [1, 1, 1, 1];
        g.act(Command::UpgradeFacility(0));
        assert_eq!(g.meta.facilities[0], 1);
        assert!((g.camp_discount_mult() - 0.85).abs() < 0.01);

        // Forge & equip Gale Crest
        g.act(Command::ForgeCrest(0));
        assert_eq!(g.meta.crest_tiers[0], 1);
        assert_eq!(g.meta.equipped_crest, Some(0));
        g.act(Command::ForgeCrest(1));
        assert_eq!(g.meta.crest_tiers[1], 1);
        g.act(Command::EquipCrest(Some(1)));
        assert_eq!(g.meta.equipped_crest, Some(1));
    }

    #[test]
    fn bounty_tracking_claim_and_dispatch_anti_cheese() {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        assert_eq!(g.meta.bounties.len(), BOUNTY_SLOTS);

        // Force bounty 0 to contraption_trigger
        g.meta.bounties[0] = BountyState {
            template_id: 0,
            biome: None,
            progress: 0,
            target: 3,
            claimed: false,
            reward_shards: 40,
            reward_egg: None,
        };
        g.record_bounty_event("contraption_trigger", 3);
        let before = g.meta.shards;
        g.act(Command::ClaimBounty(0));
        assert_eq!(g.meta.shards, before + 40);
        assert_eq!(g.meta.bounties[0].progress, 0);

        // Unlock second spirit and dispatch it
        g.meta.roster[1].unlocked = true;
        g.act(Command::AssignDispatch { slot: 0, sp: 1, biome: 1 });
        assert_eq!(g.meta.dispatches.len(), 1);
        // Squad exclusion: cannot dispatch active squad spirit
        assert!(!g.act(Command::AssignDispatch { slot: 0, sp: 0, biome: 0 }).is_empty());
        assert_eq!(g.meta.dispatches[0].species, 1);

        // Short run (<160s, no mini-boss) should NOT pay out dispatch
        g.enter_wild();
        g.run.elapsed = 30.0;
        g.return_village();
        assert_eq!(g.meta.roster[1].practice, 0);
        assert!(g.meta.last_dispatch_report.is_empty());

        // Valid run (>=160s) pays out practice & shards
        g.enter_wild();
        g.run.elapsed = 165.0;
        let shards_before = g.meta.shards;
        g.return_village();
        assert!(g.meta.roster[1].practice >= 3);
        assert!(g.meta.shards >= shards_before + 12);
        assert_eq!(g.meta.last_dispatch_report.len(), 1);

        // Adding dispatched spirit to squad auto-recalls it
        g.act(Command::ToggleSquad(1));
        assert!(g.meta.dispatches.is_empty());
        assert!(g.meta.squad.contains(&1));
    }
}
