use super::*;

pub const MILESTONE_COUNT: usize = 16;

#[derive(Clone, Copy, Debug)]
pub struct MilestoneDef {
    pub id: usize,
    pub key: &'static str,
    pub category: &'static str,
    pub title: &'static str,
    pub desc: &'static str,
    pub target: u32,
    pub reward_shards: u32,
}

pub const MILESTONES: [MilestoneDef; MILESTONE_COUNT] = [
    MilestoneDef {
        id: 0,
        key: "dex_4",
        category: "collection",
        title: "Spirit Seeker",
        desc: "Unlock 4 spirits in the Sanctuary",
        target: 4,
        reward_shards: 30,
    },
    MilestoneDef {
        id: 1,
        key: "dex_8",
        category: "collection",
        title: "Vale Collector",
        desc: "Unlock 8 spirits in the Sanctuary",
        target: 8,
        reward_shards: 50,
    },
    MilestoneDef {
        id: 2,
        key: "dex_12",
        category: "collection",
        title: "Keeper of Forms",
        desc: "Unlock 12 spirits in the Sanctuary",
        target: 12,
        reward_shards: 80,
    },
    MilestoneDef {
        id: 3,
        key: "dex_16",
        category: "collection",
        title: "Complete Bestiary",
        desc: "Unlock all 18 spirits in the Sanctuary",
        target: WILD_PARTNERS as u32,
        reward_shards: 120,
    },
    MilestoneDef {
        id: 4,
        key: "evo_3",
        category: "growth",
        title: "Apex Awakening",
        desc: "Evolve any spirit to Stage 2",
        target: 2,
        reward_shards: 50,
    },
    MilestoneDef {
        id: 5,
        key: "mastery_5",
        category: "growth",
        title: "Grandmaster Path",
        desc: "Train any spirit mastery path to Lv.5",
        target: 5,
        reward_shards: 60,
    },
    MilestoneDef {
        id: 6,
        key: "stars_5",
        category: "growth",
        title: "Five-Star Bond",
        desc: "Raise any spirit to 5 stars",
        target: 5,
        reward_shards: 80,
    },
    MilestoneDef {
        id: 7,
        key: "super_weapon",
        category: "combat",
        title: "Super Evolution",
        desc: "Forge any Lv.6 evolved active skill",
        target: 1,
        reward_shards: 40,
    },
    MilestoneDef {
        id: 8,
        key: "relic_set_2",
        category: "combat",
        title: "Relic Resonance",
        desc: "Activate any 2-piece Relic Set in a run",
        target: 1,
        reward_shards: 40,
    },
    MilestoneDef {
        id: 9,
        key: "first_extract",
        category: "combat",
        title: "Safe Return",
        desc: "Complete an Endless Extraction via beacon",
        target: 1,
        reward_shards: 70,
    },
    MilestoneDef {
        id: 10,
        key: "clear_tier_1",
        category: "threat",
        title: "Rift Conqueror",
        desc: "Clear Twilight Rift",
        target: 1,
        reward_shards: 60,
    },
    MilestoneDef {
        id: 11,
        key: "clear_tier_2",
        category: "threat",
        title: "Abyss Sovereign",
        desc: "Clear Starfall Abyss",
        target: 1,
        reward_shards: 100,
    },
    MilestoneDef {
        id: 12,
        key: "first_awaken",
        category: "combat",
        title: "Spirit Awakened",
        desc: "Awaken any spirit during a run",
        target: 1,
        reward_shards: 40,
    },
    MilestoneDef {
        id: 13,
        key: "awaken_6",
        category: "collection",
        title: "Pathfinder",
        desc: "Discover 6 distinct Spirit Awakenings",
        target: 6,
        reward_shards: 70,
    },
    MilestoneDef {
        id: 14,
        key: "keystone_3",
        category: "combat",
        title: "Keystone Architect",
        desc: "Forge 3 distinct Build Keystones",
        target: 3,
        reward_shards: 60,
    },
    MilestoneDef {
        id: 15,
        key: "shrine_pact",
        category: "combat",
        title: "Pact Bearer",
        desc: "Complete a Pact Shrine bargain or trial",
        target: 1,
        reward_shards: 60,
    },
];

#[derive(Clone, Serialize, Debug, PartialEq, Eq)]
pub struct MilestoneView {
    pub id: usize,
    pub key: &'static str,
    pub category: &'static str,
    pub title: &'static str,
    pub desc: &'static str,
    pub progress: u32,
    pub target: u32,
    pub reward_shards: u32,
    pub done: bool,
    pub claimed: bool,
}

pub fn milestone_progress(meta: &MetaState, id: usize) -> u32 {
    match id {
        0..=3 => meta.roster[..WILD_PARTNERS].iter().filter(|r| r.unlocked).count() as u32,
        4 => meta
            .roster
            .iter()
            .filter(|r| r.unlocked)
            .map(|r| r.evo as u32)
            .max()
            .unwrap_or(0),
        5 => meta
            .roster
            .iter()
            .filter(|r| r.unlocked)
            .flat_map(|r| r.paths.iter().copied())
            .max()
            .unwrap_or(0) as u32,
        6 => meta
            .roster
            .iter()
            .filter(|r| r.unlocked)
            .map(|r| r.stars as u32)
            .max()
            .unwrap_or(0),
        7 => meta.ever_evolved_skill as u32,
        8 => meta.ever_activated_relic_set as u32,
        9 => (meta.extractions_completed > 0) as u32,
        10 => ((meta.tier_clears & (1 << 1)) != 0) as u32,
        11 => ((meta.tier_clears & (1 << 2)) != 0) as u32,
        12 => (meta.discovered_awakenings > 0) as u32,
        13 => meta.discovered_awakenings.count_ones(),
        14 => meta.discovered_keystones.count_ones(),
        15 => (meta.shrine_pacts_completed > 0) as u32,
        _ => 0,
    }
}

pub fn milestone_done(meta: &MetaState, id: usize) -> bool {
    MILESTONES
        .get(id)
        .is_some_and(|def| milestone_progress(meta, id) >= def.target)
}

pub fn milestone_views(meta: &MetaState) -> Vec<MilestoneView> {
    MILESTONES
        .iter()
        .map(|def| {
            let raw = milestone_progress(meta, def.id);
            let done = raw >= def.target;
            let claimed = (meta.claimed_milestones & (1u32 << def.id)) != 0;
            MilestoneView {
                id: def.id,
                key: def.key,
                category: def.category,
                title: def.title,
                desc: def.desc,
                progress: raw.min(def.target),
                target: def.target,
                reward_shards: def.reward_shards,
                done,
                claimed,
            }
        })
        .collect()
}

impl Game {
    pub fn claim_milestone(&mut self, id: usize) -> Vec<String> {
        let Some(def) = MILESTONES.get(id) else {
            return vec![];
        };
        let mask = 1u32 << id;
        if (self.meta.claimed_milestones & mask) != 0 || !milestone_done(&self.meta, id) {
            return vec![];
        }
        self.meta.claimed_milestones |= mask;
        self.meta.shards += def.reward_shards;
        self.meta.total_shards_earned += def.reward_shards;
        vec![format!(
            "Milestone claimed: {} (+{} Shards)",
            def.title, def.reward_shards
        )]
    }

    pub fn claim_all_milestones(&mut self) -> Vec<String> {
        let mut count = 0u32;
        let mut total_shards = 0u32;
        for def in &MILESTONES {
            let mask = 1u32 << def.id;
            if (self.meta.claimed_milestones & mask) == 0 && milestone_done(&self.meta, def.id) {
                self.meta.claimed_milestones |= mask;
                self.meta.shards += def.reward_shards;
                self.meta.total_shards_earned += def.reward_shards;
                count += 1;
                total_shards += def.reward_shards;
            }
        }
        if count == 0 {
            return vec![];
        }
        vec![format!(
            "Claimed {} milestones (+{} Shards)",
            count, total_shards
        )]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn all_sixteen_milestones_track_claim_and_prevent_duplicates() {
        assert_eq!(MILESTONES.len(), 16);
        let total: u32 = MILESTONES.iter().map(|m| m.reward_shards).sum();
        assert_eq!(total, 1010);

        let mut g = Game::default();
        g.act(Command::Choose(0));

        // Cannot claim incomplete milestones
        assert!(g.act(Command::ClaimMilestone(0)).is_empty());
        assert!(g.act(Command::ClaimMilestone(99)).is_empty());
        assert!(g.act(Command::ClaimAllMilestones).is_empty());
        assert_eq!(g.meta.shards, 20);

        // Unlock 4 spirits -> milestone 0 ready
        for sp in 0..4 {
            g.meta.roster[sp].unlocked = true;
        }
        let views = g.meta_snapshot().milestones;
        assert!(views[0].done && !views[0].claimed && views[0].progress == 4);
        assert!(!views[1].done && views[1].progress == 4);

        // Single claim grants reward and blocks duplicate claim
        let before = g.meta.shards;
        let msg = g.act(Command::ClaimMilestone(0));
        assert_eq!(msg, vec!["Milestone claimed: Spirit Seeker (+30 Shards)".to_string()]);
        assert_eq!(g.meta.shards, before + 30);
        assert_eq!(g.meta.total_shards_earned, before + 30);
        assert!(g.act(Command::ClaimMilestone(0)).is_empty());
        assert_eq!(g.meta.shards, before + 30);

        // Progress remaining collection + growth milestones
        for sp in 0..PARTNERS {
            g.meta.roster[sp].unlocked = true;
        }
        g.meta.roster[0].evo = 2;
        g.meta.roster[0].paths[1] = 5;
        g.meta.roster[2].stars = 5;

        // Combat milestone 7 via EvolveActive PickUpgrade
        g.enter_wild();
        g.run.active_skills[0].level = 5;
        g.run.level_choices = vec![UpgradeChoice {
            kind: UpgradeKind::EvolveActive,
            id: g.run.active_skills[0].id,
            next_level: 6,
        }];
        g.run.status = RunStatus::LevelUp;
        g.act(Command::PickUpgrade(0));
        assert!(g.meta.ever_evolved_skill);

        // Combat milestone 8 via 2pc relic set during RelicDraft
        g.run.relics = vec![8]; // Iron Bastion tag 2
        g.run.relic_choices = vec![12]; // Iron Bastion tag 2
        g.run.status = RunStatus::RelicDraft;
        g.act(Command::PickUpgrade(0));
        assert!(g.meta.ever_activated_relic_set);

        // Extraction + Threat clears (1 & 2) + new codex milestones
        g.meta.extractions_completed = 1;
        g.meta.tier_clears = (1 << 1) | (1 << 2);
        g.meta.discovered_awakenings = 0b11_1111;
        g.meta.discovered_keystones = 0b111;
        g.meta.shrine_pacts_completed = 1;

        let all_views = g.meta_snapshot().milestones;
        assert!(all_views.iter().all(|v| v.done));
        assert!(all_views[0].claimed);
        assert!(all_views[1..].iter().all(|v| !v.claimed));

        // Batch claim remaining 15 milestones -> +980 Shards
        let s_before = g.meta.shards;
        let msg_all = g.act(Command::ClaimAllMilestones);
        assert_eq!(msg_all, vec!["Claimed 15 milestones (+980 Shards)".to_string()]);
        assert_eq!(g.meta.shards, s_before + 980);
        assert!(g.meta_snapshot().milestones.iter().all(|v| v.claimed));

        // Duplicate batch claim does nothing
        assert!(g.act(Command::ClaimAllMilestones).is_empty());
        assert_eq!(g.meta.shards, s_before + 980);
    }
}
