use super::*;

#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub struct SpeciesRecord {
    pub unlocked: bool,
    pub evo: u8,
    pub stars: u8,
    pub cores: u32,
    pub kills: u32,
    #[serde(default)]
    pub star_progress: u32,
    #[serde(default)]
    pub practice: u32,
    #[serde(default)]
    pub paths: [u8; 3],
    #[serde(default)]
    pub equipped: usize,
    #[serde(default)]
    pub shiny_unlocked: bool,
    #[serde(default)]
    pub shiny_equipped: bool,
    #[serde(default)]
    pub natures_unlocked: u8,
    #[serde(default)]
    pub equipped_nature: Option<u8>,
}

impl Default for SpeciesRecord {
    fn default() -> Self {
        Self {
            unlocked: false,
            evo: 0,
            stars: 1,
            cores: 0,
            kills: 0,
            star_progress: 0,
            practice: 0,
            paths: [0; 3],
            equipped: 0,
            shiny_unlocked: false,
            shiny_equipped: false,
            natures_unlocked: 0,
            equipped_nature: None,
        }
    }
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct MetaState {
    #[serde(default)]
    pub buddies: Buddies,
    pub shards: u32,
    pub total_shards_earned: u32,
    pub eggs: [u32; PARTNERS],
    pub roster: [SpeciesRecord; PARTNERS],
    pub squad: Vec<usize>,
    pub upgrades: [u8; META_UPGRADES],
    pub threat_unlocked: u8,
    pub selected_threat: u8,
    pub runs_completed: u32,
    pub best_wave: u32,
    #[serde(default)]
    pub claimed_milestones: u32,
    #[serde(default)]
    pub ever_evolved_skill: bool,
    #[serde(default)]
    pub ever_activated_relic_set: bool,
    #[serde(default)]
    pub extractions_completed: u32,
    #[serde(default)]
    pub best_extraction_mult: f32,
    #[serde(default)]
    pub tier_clears: u8,
    #[serde(default)]
    pub discovered_awakenings: u64,
    #[serde(default)]
    pub discovered_keystones: u8,
    #[serde(default)]
    pub shrine_pacts_completed: u32,
    #[serde(default)]
    pub sigils: [u32; BIOME_COUNT],
    #[serde(default)]
    pub facilities: [u8; FACILITY_COUNT],
    #[serde(default)]
    pub crest_tiers: [u8; BIOME_COUNT],
    #[serde(default)]
    pub equipped_crest: Option<u8>,
    #[serde(default = "default_start_biome")]
    pub start_biome: usize,
    #[serde(default)]
    pub bounties: Vec<BountyState>,
    #[serde(default)]
    pub bounty_rerolls_used: u8,
    #[serde(default)]
    pub dispatches: Vec<DispatchSlot>,
    #[serde(default)]
    pub last_dispatch_report: Vec<DispatchReportItem>,
    #[serde(default)]
    pub apex_kills: [u32; BIOME_COUNT],
}

fn default_start_biome() -> usize {
    2
}

impl Default for MetaState {
    fn default() -> Self {
        Self {
            buddies: Buddies::default(),
            shards: 0,
            total_shards_earned: 0,
            eggs: [0; PARTNERS],
            roster: [SpeciesRecord::default(); PARTNERS],
            squad: vec![],
            upgrades: [0; META_UPGRADES],
            threat_unlocked: 0,
            selected_threat: 0,
            runs_completed: 0,
            best_wave: 0,
            claimed_milestones: 0,
            ever_evolved_skill: false,
            ever_activated_relic_set: false,
            extractions_completed: 0,
            best_extraction_mult: 0.0,
            tier_clears: 0,
            discovered_awakenings: 0,
            discovered_keystones: 0,
            shrine_pacts_completed: 0,
            sigils: [0; BIOME_COUNT],
            facilities: [0; FACILITY_COUNT],
            crest_tiers: [0; BIOME_COUNT],
            equipped_crest: None,
            start_biome: 2,
            bounties: vec![],
            bounty_rerolls_used: 0,
            dispatches: vec![],
            last_dispatch_report: vec![],
            apex_kills: [0; BIOME_COUNT],
        }
    }
}

#[derive(Serialize, Debug)]
pub struct MetaSnapshot {
    pub buddies: Buddies,
    pub shards: u32,
    pub total_shards_earned: u32,
    pub eggs: [u32; PARTNERS],
    pub roster: [SpeciesRecord; PARTNERS],
    pub squad: Vec<usize>,
    pub max_squad: usize,
    pub upgrades: [u8; META_UPGRADES],
    pub threat_unlocked: u8,
    pub selected_threat: u8,
    pub runs_completed: u32,
    pub best_wave: u32,
    pub extractions_completed: u32,
    pub best_extraction_mult: f32,
    pub discovered_awakenings: u64,
    pub discovered_keystones: u8,
    pub shrine_pacts_completed: u32,
    pub milestones: Vec<MilestoneView>,
    pub sigils: [u32; BIOME_COUNT],
    pub facilities: [u8; FACILITY_COUNT],
    pub crest_tiers: [u8; BIOME_COUNT],
    pub equipped_crest: Option<u8>,
    pub start_biome: usize,
    pub bounties: Vec<BountyState>,
    pub bounty_rerolls_used: u8,
    pub bounty_reroll_cost: u32,
    pub dispatches: Vec<DispatchSlot>,
    pub max_dispatches: usize,
    pub last_dispatch_report: Vec<DispatchReportItem>,
    pub apex_kills: [u32; BIOME_COUNT],
    pub tier_clears: u8,
}

pub fn meta_upgrade_cost(id: usize, lv: u8) -> u32 {
    let Some(def) = data().meta_upgrades.get(id) else {
        return 0;
    };
    def.base_cost + def.cost_step * (lv as u32)
}

pub fn evo_cost(current_evo: u8) -> Option<(u32, u32)> {
    data().progression.evolution.get(current_evo as usize).copied()
}

impl Game {
    pub fn specialize(&mut self, sp: usize, path: usize, train: bool) -> Vec<String> {
        if is_wild_map(self.map) || sp >= PARTNERS || path >= 3 { return vec![]; }
        let rec = &mut self.meta.roster[sp];
        if !rec.unlocked { return vec![]; }
        if train {
            let Some(&(points, cost)) = data().progression.training.get(rec.paths[path] as usize)
                else { return vec![]; };
            if rec.practice < points || self.meta.shards < cost { return vec![]; }
            rec.practice -= points;
            self.meta.shards -= cost;
            rec.paths[path] += 1;
        }
        if rec.paths[path] > 0 { rec.equipped = path; }
        vec![]
    }

    pub(crate) fn path_rank(&self, path: usize) -> u8 {
        self.active_mon().map_or(0, |m| {
            let rec = &self.meta.roster[m.id];
            if rec.equipped == path { rec.paths[path] } else { 0 }
        })
    }

    pub fn max_squad_slots(&self) -> usize {
        (3 + self.meta.upgrades[5] as usize).min(5)
    }

    pub fn meta_snapshot(&self) -> MetaSnapshot {
        MetaSnapshot {
            buddies: self.meta.buddies,
            shards: self.meta.shards,
            total_shards_earned: self.meta.total_shards_earned,
            eggs: self.meta.eggs,
            roster: self.meta.roster,
            squad: self.meta.squad.clone(),
            max_squad: self.max_squad_slots(),
            upgrades: self.meta.upgrades,
            threat_unlocked: self.meta.threat_unlocked,
            selected_threat: self.meta.selected_threat,
            runs_completed: self.meta.runs_completed,
            best_wave: self.meta.best_wave,
            extractions_completed: self.meta.extractions_completed,
            best_extraction_mult: self.meta.best_extraction_mult,
            discovered_awakenings: self.meta.discovered_awakenings,
            discovered_keystones: self.meta.discovered_keystones,
            shrine_pacts_completed: self.meta.shrine_pacts_completed,
            milestones: milestone_views(&self.meta),
            sigils: self.meta.sigils,
            facilities: self.meta.facilities,
            crest_tiers: self.meta.crest_tiers,
            equipped_crest: self.meta.equipped_crest,
            start_biome: self.meta.start_biome,
            bounties: self.meta.bounties.clone(),
            bounty_rerolls_used: self.meta.bounty_rerolls_used,
            bounty_reroll_cost: self.bounty_reroll_cost(),
            dispatches: self.meta.dispatches.clone(),
            max_dispatches: self.max_dispatch_slots(),
            last_dispatch_report: self.meta.last_dispatch_report.clone(),
            apex_kills: self.meta.apex_kills,
            tier_clears: self.meta.tier_clears,
        }
    }

    pub fn sync_team_from_squad(&mut self) {
        let max_slots = self.max_squad_slots();
        self.meta.squad.retain(|&sp| sp < PARTNERS && self.meta.roster[sp].unlocked);
        let mut dedup = vec![];
        for &sp in &self.meta.squad {
            if !dedup.contains(&sp) && dedup.len() < max_slots {
                dedup.push(sp);
            }
        }
        if dedup.is_empty() {
            if let Some(first) = self.meta.roster.iter().position(|r| r.unlocked) {
                dedup.push(first);
            }
        }
        self.meta.squad = dedup;

        let mut next_team = vec![];
        for &sp in &self.meta.squad {
            let rec = self.meta.roster[sp];
            let lv = 3 + (rec.evo as i32) * 3;
            let existing = self.team.iter().find(|m| m.id == sp);
            let uid = existing.map(|m| m.uid).unwrap_or_else(|| {
                self.serial += 1;
                self.serial
            });
            let mut m = Mon::new(sp, lv, uid, existing.map(|x| x.origin).unwrap_or(self.map));
            m.stars = rec.stars.clamp(1, 5);
            m.evo = rec.evo.min(2);
            m.shiny = rec.shiny_unlocked && rec.shiny_equipped;
            m.max = Mon::expected_max(sp, lv, m.stars, m.evo);
            m.hp = m.max;
            next_team.push(m);
        }
        self.team = next_team;
        if self.team.is_empty() {
            self.active = 0;
        } else if self.active >= self.team.len() {
            self.active = 0;
        }
    }

    pub fn hatch_egg(&mut self, sp: usize) -> Vec<String> {
        if sp >= WILD_PARTNERS || self.meta.eggs[sp] == 0 {
            return vec![];
        }
        self.meta.eggs[sp] -= 1;
        self.eggs_hatched += 1;
        self.seen[sp] = 2;
        let rec = &mut self.meta.roster[sp];
        let name = &data().species[sp].name;
        if !rec.unlocked {
            rec.unlocked = true;
            rec.evo = 0;
            rec.stars = 1;
            let max_slots = self.max_squad_slots();
            if self.meta.squad.len() < max_slots && !self.meta.squad.contains(&sp) {
                self.meta.squad.push(sp);
            }
            if !is_wild_map(self.map) {
                self.sync_team_from_squad();
            }
            vec![format!("Hatched {name}! New spirit unlocked!")]
        } else {
            rec.cores += 1;
            if rec.stars < 5 {
                rec.star_progress += 1;
                if rec.star_progress >= data().progression.star_copies[rec.stars as usize - 1] {
                    rec.stars += 1;
                    rec.star_progress = 0;
                }
            }
            self.meta.shards += 5;
            self.meta.total_shards_earned += 5;
            if !is_wild_map(self.map) {
                self.sync_team_from_squad();
            }
            vec![format!("{name} egg hatched! +1 Core · +5 Shards")]
        }
    }

    pub fn hatch_all_eggs(&mut self) -> Vec<String> {
        let mut unlocked_n = 0u32;
        let mut dup_n = 0u32;
        for sp in 0..PARTNERS {
            while self.meta.eggs[sp] > 0 {
                let was_unlocked = self.meta.roster[sp].unlocked;
                self.hatch_egg(sp);
                if was_unlocked {
                    dup_n += 1;
                } else {
                    unlocked_n += 1;
                }
            }
        }
        if unlocked_n == 0 && dup_n == 0 {
            return vec![];
        }
        vec![format!(
            "Hatched {unlocked_n} new · {dup_n} bonus (+{} Shards)",
            dup_n * 5
        )]
    }

    pub fn evolve_spirit(&mut self, sp: usize) -> Vec<String> {
        if sp >= WILD_PARTNERS || !self.meta.roster[sp].unlocked {
            return vec![];
        }
        let evo = self.meta.roster[sp].evo;
        let Some((req_cores, req_shards)) = evo_cost(evo) else {
            return vec![];
        };
        if self.meta.roster[sp].cores < req_cores || self.meta.shards < req_shards {
            return vec![];
        }
        let old_name = &data().species[sp].evolutions[evo as usize];
        self.meta.roster[sp].cores -= req_cores;
        self.meta.shards -= req_shards;
        self.meta.roster[sp].evo = evo + 1;
        let new_name = &data().species[sp].evolutions[(evo + 1) as usize];
        if !is_wild_map(self.map) {
            self.sync_team_from_squad();
        } else if let Some(m) = self.team.iter_mut().find(|x| x.id == sp) {
            m.evo = evo + 1;
            m.max = Mon::expected_max(sp, m.level, m.stars, m.evo);
            m.hp = m.max;
        }
        vec![format!("{old_name} evolved into {new_name}!")]
    }

    pub fn buy_meta(&mut self, id: usize) -> Vec<String> {
        let Some(def) = data().meta_upgrades.get(id) else {
            return vec![];
        };
        let lv = self.meta.upgrades[id];
        if lv >= def.max_lv {
            return vec![];
        }
        let cost = meta_upgrade_cost(id, lv);
        if self.meta.shards < cost {
            return vec![];
        }
        self.meta.shards -= cost;
        self.meta.upgrades[id] = lv + 1;
        if id == 5 && !is_wild_map(self.map) {
            self.sync_team_from_squad();
        }
        vec![format!("{} Lv.{}", def.name, lv + 1)]
    }

    pub fn refund_meta(&mut self) -> Vec<String> {
        let mut refunded = 0u32;
        for id in 0..META_UPGRADES {
            let lv = self.meta.upgrades[id];
            for r in 0..lv {
                refunded += meta_upgrade_cost(id, r);
            }
            self.meta.upgrades[id] = 0;
        }
        if refunded == 0 {
            return vec![];
        }
        self.meta.shards += refunded;
        let max_slots = self.max_squad_slots();
        self.meta.squad.truncate(max_slots);
        if !is_wild_map(self.map) {
            self.sync_team_from_squad();
        }
        vec![format!("Refunded {refunded} Shards")]
    }

    pub fn toggle_squad(&mut self, sp: usize) -> Vec<String> {
        if sp >= PARTNERS || !self.meta.roster[sp].unlocked || is_wild_map(self.map) {
            return vec![];
        }
        let mut msg = vec![];
        if let Some(pos) = self.meta.squad.iter().position(|&x| x == sp) {
            if self.meta.squad.len() <= 1 {
                return vec![];
            }
            self.meta.squad.remove(pos);
        } else {
            if self.meta.squad.len() >= self.max_squad_slots() {
                return vec![];
            }
            if self.recall_dispatched_species(sp) {
                msg.push(format!("{} recalled from dispatch", data().species[sp].name));
            }
            self.meta.squad.push(sp);
        }
        self.sync_team_from_squad();
        msg
    }

    pub fn set_lead(&mut self, sp: usize) -> Vec<String> {
        if sp >= PARTNERS || !self.meta.roster[sp].unlocked || is_wild_map(self.map) {
            return vec![];
        }
        let mut msg = vec![];
        if let Some(pos) = self.meta.squad.iter().position(|&x| x == sp) {
            self.meta.squad.remove(pos);
            self.meta.squad.insert(0, sp);
        } else {
            if self.recall_dispatched_species(sp) {
                msg.push(format!("{} recalled from dispatch", data().species[sp].name));
            }
            self.meta.squad.insert(0, sp);
            self.meta.squad.truncate(self.max_squad_slots());
        }
        self.active = 0;
        self.sync_team_from_squad();
        msg.push(format!("Go, {}!", self.team[0].display_name()));
        msg
    }

    pub fn set_threat(&mut self, tier: u8) -> Vec<String> {
        if tier > self.meta.threat_unlocked || tier >= data().threat_tiers.len() as u8 {
            return vec![];
        }
        self.meta.selected_threat = tier;
        vec![data().threat_tiers[tier as usize].name.clone()]
    }

    pub fn equip_nature(&mut self, sp: usize, nature: Option<u8>) -> Vec<String> {
        if is_wild_map(self.map) || sp >= PARTNERS {
            return vec![];
        }
        let rec = &mut self.meta.roster[sp];
        if !rec.unlocked {
            return vec![];
        }
        if let Some(n) = nature {
            if n >= 8 || (rec.natures_unlocked & (1u8 << n)) == 0 {
                return vec![];
            }
            rec.equipped_nature = Some(n);
            let n_name = data().natures.get(n as usize).map(|d| d.name.as_str()).unwrap_or("Nature");
            let sp_name = data().species[sp].name.clone();
            self.sync_team_from_squad();
            vec![format!("{sp_name}: {n_name}")]
        } else {
            rec.equipped_nature = None;
            let sp_name = data().species[sp].name.clone();
            self.sync_team_from_squad();
            vec![format!("{sp_name}: Neutral")]
        }
    }

    pub fn toggle_shiny(&mut self, sp: usize) -> Vec<String> {
        if is_wild_map(self.map) || sp >= PARTNERS {
            return vec![];
        }
        let rec = &mut self.meta.roster[sp];
        if !rec.unlocked || !rec.shiny_unlocked {
            return vec![];
        }
        rec.shiny_equipped = !rec.shiny_equipped;
        let on = rec.shiny_equipped;
        let sp_name = data().species[sp].name.clone();
        self.sync_team_from_squad();
        vec![format!(
            "{sp_name}: {}",
            if on { "Shiny ON" } else { "Shiny OFF" }
        )]
    }
}
