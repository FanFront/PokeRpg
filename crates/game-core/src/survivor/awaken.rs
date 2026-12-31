//! Spirit Awakenings (18 x 2 mutually exclusive branches, Tier 1 & Tier 2),
//! Build Keystones (6 rule-bending keystones + Overload), and Pact Shrine draft logic.
use super::*;

pub const KEYSTONE_COUNT: usize = 6;

#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub enum PendingDraft {
    AwakenInitial,
    Keystone,
    Ascendancy,
    EndlessMutate,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub struct AwakenOffer {
    pub kind: String, // "awaken_t1" | "awaken_t2" | "keystone_overload" | "bonus_stats"
    pub species: usize,
    pub branch: u8,
    pub tier: u8,
    pub keystone_id: usize,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub struct ShrineOffer {
    pub kind: String, // "blood_awaken" | "transmute_relic" | "frenzy_trial"
    pub species: usize,
    pub branch: u8,
    pub tier: u8,
    pub sacrifice_relic: Option<usize>,
}

impl Game {
    pub(crate) fn spirit_awaken(&self, sp: usize) -> (u8, u8) {
        if sp >= PARTNERS {
            return (0, 0);
        }
        (self.run.awakenings[sp], self.run.awaken_tiers[sp])
    }

    #[allow(dead_code)]
    pub(crate) fn active_awaken(&self) -> (usize, u8, u8) {
        let Some(m) = self.active_mon() else {
            return (0, 0, 0);
        };
        let (b, t) = self.spirit_awaken(m.id);
        (m.id, b, t)
    }

    pub(crate) fn has_awaken(&self, sp: usize, branch: u8) -> u8 {
        if sp < PARTNERS && self.run.awakenings[sp] == branch {
            self.run.awaken_tiers[sp]
        } else {
            0
        }
    }

    pub(crate) fn has_keystone(&self, id: usize) -> bool {
        self.run.keystone == Some(id as u8)
    }

    pub(crate) fn keystone_overloaded(&self) -> bool {
        self.run.keystone.is_some() && self.run.keystone_overloaded
    }

    pub(crate) fn max_active_slots(&self) -> usize {
        if self.has_keystone(0) { 3 } else { 6 }
    }

    pub(crate) fn record_awakening(&mut self, sp: usize, branch: u8, tier: u8) {
        if sp >= PARTNERS || !(1..=2).contains(&branch) {
            return;
        }
        self.run.awakenings[sp] = branch;
        self.run.awaken_tiers[sp] = self.run.awaken_tiers[sp].max(tier).min(2);
        let bit = sp * 2 + (branch as usize - 1);
        if bit < 64 {
            self.meta.discovered_awakenings |= 1u64 << bit;
        }
    }

    pub(crate) fn apply_keystone(&mut self, id: usize) {
        if id >= KEYSTONE_COUNT {
            return;
        }
        self.run.keystone = Some(id as u8);
        self.run.keystone_overloaded = false;
        self.run.damage_recap.keystone_id = id;
        self.meta.discovered_keystones |= 1u8 << id;
        // Lone Mastery: lock active slots to 3, keeping top 3 by level, bumping lowest kept +1
        if id == 0 && self.run.active_skills.len() > 3 {
            self.run.active_skills.sort_by(|a, b| b.level.cmp(&a.level).then_with(|| a.id.cmp(&b.id)));
            self.run.active_skills.truncate(3);
            if let Some(last) = self.run.active_skills.last_mut() {
                if last.level < 5 {
                    last.level += 1;
                }
            }
        }
        // Aegis Pact: clamp HP immediately if max HP dropped
        if id == 3 {
            let new_shield = 30.0;
            self.add_shield(new_shield);
        }
    }

    pub(crate) fn flush_pending_draft(&mut self) {
        if self.run.status != RunStatus::Fighting || self.run.pending_drafts.is_empty() {
            return;
        }
        let next = self.run.pending_drafts.remove(0);
        match next {
            PendingDraft::AwakenInitial => self.open_awaken_initial_draft(),
            PendingDraft::Keystone => self.open_keystone_draft(),
            PendingDraft::Ascendancy => self.open_ascendancy_draft(),
            PendingDraft::EndlessMutate => self.open_endless_mutate_draft(),
        }
    }

    pub fn open_awaken_initial_draft(&mut self) {
        let active_sp = self.active_mon().map(|m| m.id).unwrap_or(0);
        let mut choices = vec![
            AwakenOffer {
                kind: "awaken_t1".into(),
                species: active_sp,
                branch: 1,
                tier: 1,
                keystone_id: 0,
            },
            AwakenOffer {
                kind: "awaken_t1".into(),
                species: active_sp,
                branch: 2,
                tier: 1,
                keystone_id: 0,
            },
        ];
        if let Some(m) = self.team.iter().find(|m| m.hp > 0 && m.id != active_sp && self.run.awakenings[m.id] == 0) {
            let br = 1 + (roll(&mut self.seed, 2) as u8);
            choices.push(AwakenOffer {
                kind: "awaken_t1".into(),
                species: m.id,
                branch: br,
                tier: 1,
                keystone_id: 0,
            });
        }
        self.run.awaken_choices = choices;
        self.run.status = RunStatus::AwakenDraft;
    }

    pub fn open_keystone_draft(&mut self) {
        let mut pool: Vec<(usize, u32)> = (0..KEYSTONE_COUNT)
            .map(|id| {
                let w = match id {
                    0 => if self.run.active_skills.len() <= 3 { 5 } else { 2 },
                    1 => if self.run.passive_skills.iter().any(|p| p.id == 6 || p.id == 8) { 5 } else { 3 },
                    2 => if self.team.len() >= 2 { 5 } else { 1 },
                    3 => if self.run.passive_skills.iter().any(|p| p.id == 10) || self.relic_tag_counts()[2] >= 2 { 5 } else { 3 },
                    4 => if self.team.iter().any(|m| m.id == 10) || self.relic_tag_counts()[5] >= 2 { 5 } else { 3 },
                    _ => if self.run.passive_skills.iter().any(|p| p.id == 9) || self.relic_tag_counts()[1] >= 2 { 5 } else { 3 },
                };
                (id, w)
            })
            .collect();
        let mut picks = Vec::with_capacity(3);
        while picks.len() < 3 && !pool.is_empty() {
            let total: u32 = pool.iter().map(|x| x.1).sum();
            let mut ticket = roll(&mut self.seed, total.max(1));
            let mut idx = pool.len() - 1;
            for (i, &(_, w)) in pool.iter().enumerate() {
                if ticket < w {
                    idx = i;
                    break;
                }
                ticket -= w;
            }
            picks.push(pool.swap_remove(idx).0);
        }
        self.run.keystone_choices = picks;
        self.run.status = RunStatus::KeystoneDraft;
    }

    pub fn open_ascendancy_draft(&mut self) {
        let active_sp = self.active_mon().map(|m| m.id).unwrap_or(0);
        let mut choices = Vec::with_capacity(3);
        // Offer 1: Active spirit T2 (or T1 if unawakened)
        let (ab, at) = self.spirit_awaken(active_sp);
        if ab > 0 && at == 1 {
            choices.push(AwakenOffer {
                kind: "awaken_t2".into(),
                species: active_sp,
                branch: ab,
                tier: 2,
                keystone_id: 0,
            });
        } else if let Some(sp) = (0..PARTNERS).find(|&s| self.run.awakenings[s] > 0 && self.run.awaken_tiers[s] == 1) {
            choices.push(AwakenOffer {
                kind: "awaken_t2".into(),
                species: sp,
                branch: self.run.awakenings[sp],
                tier: 2,
                keystone_id: 0,
            });
        } else if ab == 0 {
            choices.push(AwakenOffer {
                kind: "awaken_t1".into(),
                species: active_sp,
                branch: 1 + (roll(&mut self.seed, 2) as u8),
                tier: 1,
                keystone_id: 0,
            });
        } else {
            choices.push(AwakenOffer {
                kind: "bonus_stats".into(),
                species: active_sp,
                branch: ab,
                tier: 2,
                keystone_id: 0,
            });
        }
        // Offer 2: Another living squad spirit
        let other = self
            .team
            .iter()
            .find(|m| m.hp > 0 && m.id != active_sp && self.run.awaken_tiers[m.id] < 2)
            .map(|m| m.id);
        if let Some(sp) = other {
            let (b, t) = self.spirit_awaken(sp);
            if b == 0 {
                choices.push(AwakenOffer {
                    kind: "awaken_t1".into(),
                    species: sp,
                    branch: 1 + (roll(&mut self.seed, 2) as u8),
                    tier: 1,
                    keystone_id: 0,
                });
            } else if t == 1 && !choices.iter().any(|c| c.species == sp && c.kind == "awaken_t2") {
                choices.push(AwakenOffer {
                    kind: "awaken_t2".into(),
                    species: sp,
                    branch: b,
                    tier: 2,
                    keystone_id: 0,
                });
            } else {
                choices.push(AwakenOffer {
                    kind: "bonus_stats".into(),
                    species: active_sp,
                    branch: 0,
                    tier: 0,
                    keystone_id: 0,
                });
            }
        } else {
            choices.push(AwakenOffer {
                kind: "bonus_stats".into(),
                species: active_sp,
                branch: 0,
                tier: 0,
                keystone_id: 0,
            });
        }
        // Offer 3: Keystone Overload if applicable, else bonus stats
        if let Some(kid) = self.run.keystone {
            if !self.run.keystone_overloaded {
                choices.push(AwakenOffer {
                    kind: "keystone_overload".into(),
                    species: active_sp,
                    branch: 0,
                    tier: 0,
                    keystone_id: kid as usize,
                });
            } else {
                choices.push(AwakenOffer {
                    kind: "bonus_stats".into(),
                    species: active_sp,
                    branch: 0,
                    tier: 0,
                    keystone_id: 0,
                });
            }
        } else {
            choices.push(AwakenOffer {
                kind: "bonus_stats".into(),
                species: active_sp,
                branch: 0,
                tier: 0,
                keystone_id: 0,
            });
        }
        self.run.awaken_choices = choices;
        self.run.status = RunStatus::AwakenDraft;
    }

    pub fn open_endless_mutate_draft(&mut self) {
        self.open_ascendancy_draft();
    }

    pub fn open_shrine_draft(&mut self) {
        let active_sp = self.active_mon().map(|m| m.id).unwrap_or(0);
        // Offer 0: Blood tribute -> awaken teammate or upgrade active
        let blood_target = self
            .team
            .iter()
            .find(|m| m.hp > 0 && self.run.awaken_tiers[m.id] < 2)
            .map(|m| m.id)
            .unwrap_or(active_sp);
        let (bb, bt) = self.spirit_awaken(blood_target);
        let (b_branch, b_tier) = if bb == 0 {
            (1 + (roll(&mut self.seed, 2) as u8), 1)
        } else if bt == 1 {
            (bb, 2)
        } else {
            (bb, 2)
        };
        // Offer 1: Transmute non-cursed relic (or 30 Shards if none)
        let db = data();
        let sacrifice_candidates: Vec<usize> = self
            .run
            .relics
            .iter()
            .copied()
            .filter(|&rid| db.relics.get(rid).is_some_and(|r| r.rarity != "cursed"))
            .collect();
        let sacrifice_relic = if !sacrifice_candidates.is_empty() {
            Some(sacrifice_candidates[roll(&mut self.seed, sacrifice_candidates.len() as u32) as usize])
        } else {
            None
        };
        // Offer 2: Frenzy trial (25s, enemy speed +25%)
        self.run.shrine_choices = vec![
            ShrineOffer {
                kind: "blood_awaken".into(),
                species: blood_target,
                branch: b_branch,
                tier: b_tier,
                sacrifice_relic: None,
            },
            ShrineOffer {
                kind: "transmute_relic".into(),
                species: active_sp,
                branch: 0,
                tier: 0,
                sacrifice_relic,
            },
            ShrineOffer {
                kind: "frenzy_trial".into(),
                species: active_sp,
                branch: 0,
                tier: 0,
                sacrifice_relic: None,
            },
        ];
        self.run.status = RunStatus::ShrineDraft;
    }

    pub fn pick_awaken_choice(&mut self, idx: usize) -> Vec<String> {
        if self.run.status != RunStatus::AwakenDraft {
            return vec![];
        }
        let Some(ch) = self.run.awaken_choices.get(idx).cloned() else {
            return vec![];
        };
        let db = data();
        let msg = match ch.kind.as_str() {
            "awaken_t1" | "awaken_t2" => {
                self.record_awakening(ch.species, ch.branch, ch.tier);
                let idx = ch.species * 2 + (ch.branch.saturating_sub(1) as usize);
                let name = db.awakenings.get(idx).map(|a| a.name.as_str()).unwrap_or("Awakening");
                format!("Awakened: {name} (T{})", ch.tier)
            }
            "keystone_overload" => {
                self.run.keystone_overloaded = true;
                let name = db.keystones.get(ch.keystone_id).map(|k| k.name.as_str()).unwrap_or("Keystone");
                format!("Keystone Overloaded: {name}!")
            }
            _ => {
                self.run.bonus_dmg += 0.25;
                self.add_shield(20.0);
                "Pact Power · +25% DMG · +20 Shield".into()
            }
        };
        self.run.awaken_choices.clear();
        self.run.status = RunStatus::Fighting;
        self.run.invuln = self.run.invuln.max(0.85);
        self.flush_pending_draft();
        vec![msg]
    }

    pub fn pick_keystone_choice(&mut self, idx: usize) -> Vec<String> {
        if self.run.status != RunStatus::KeystoneDraft {
            return vec![];
        }
        let Some(&kid) = self.run.keystone_choices.get(idx) else {
            return vec![];
        };
        self.apply_keystone(kid);
        let name = data().keystones.get(kid).map(|k| k.name.as_str()).unwrap_or("Keystone");
        self.run.keystone_choices.clear();
        self.run.status = RunStatus::Fighting;
        self.run.invuln = self.run.invuln.max(0.85);
        self.flush_pending_draft();
        vec![format!("Keystone Forged: {name}!")]
    }

    pub fn pick_shrine_choice(&mut self, idx: usize) -> Vec<String> {
        if self.run.status != RunStatus::ShrineDraft {
            return vec![];
        }
        let Some(ch) = self.run.shrine_choices.get(idx).cloned() else {
            return vec![];
        };
        self.run.shrine_choices.clear();
        self.run.status = RunStatus::Fighting;
        self.run.invuln = self.run.invuln.max(0.85);
        let msg = match ch.kind.as_str() {
            "blood_awaken" => {
                if let Some(m) = self.team.get_mut(self.active) {
                    if m.hp > 1 {
                        let cost = ((m.hp as f32) * 0.25).ceil() as i32;
                        m.hp = (m.hp - cost).max(1);
                    }
                }
                self.meta.shrine_pacts_completed = self.meta.shrine_pacts_completed.saturating_add(1);
                if self.run.awaken_tiers[ch.species] < ch.tier || self.run.awakenings[ch.species] == 0 {
                    self.record_awakening(ch.species, ch.branch, ch.tier);
                    let ai = ch.species * 2 + (ch.branch.saturating_sub(1) as usize);
                    let name = data().awakenings.get(ai).map(|a| a.name.as_str()).unwrap_or("Awakening");
                    format!("Blood Pact · {name} (T{})", ch.tier)
                } else {
                    self.run.bonus_dmg += 0.25;
                    "Blood Pact · +25% DMG".into()
                }
            }
            "transmute_relic" => {
                self.meta.shrine_pacts_completed = self.meta.shrine_pacts_completed.saturating_add(1);
                if let Some(rid) = ch.sacrifice_relic {
                    if let Some(pos) = self.run.relics.iter().position(|&x| x == rid) {
                        self.run.relics.remove(pos);
                    }
                } else {
                    let take = self.meta.shards.min(30);
                    self.meta.shards -= take;
                }
                if self.run.keystone.is_some() && !self.run.keystone_overloaded {
                    self.run.keystone_overloaded = true;
                    "Relic Transmuted · Keystone Overloaded!".into()
                } else {
                    self.run.bonus_dmg += 0.20;
                    self.open_relic_draft_tier(2);
                    "Relic Transmuted · +20% DMG & Legendary Draft!".into()
                }
            }
            _ => {
                self.run.frenzy_trial_t = 25.0;
                "Frenzy Trial begun · Survive 25s!".into()
            }
        };
        if self.run.status == RunStatus::Fighting {
            self.flush_pending_draft();
        }
        vec![msg]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wave_drafts_keystone_trim_skip_and_codex_tracking() {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        g.meta.eggs[1] = 1;
        g.act(Command::HatchEgg(1));
        g.enter_wild();

        // Trigger Wave 3 Awakening Draft
        g.run.elapsed = 79.98;
        g.run.wave = 2;
        g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.run.status, RunStatus::AwakenDraft);
        assert!(g.run.awaken_choices.len() >= 2);
        let msg = g.act(Command::PickUpgrade(0));
        assert!(msg[0].contains("Awakened:"));
        assert_eq!(g.run.awakenings[0], 1);
        assert_eq!(g.run.awaken_tiers[0], 1);
        assert_eq!(g.meta.discovered_awakenings & 1, 1);

        // Trigger Wave 6 Keystone Draft and decline
        g.run.elapsed = 199.98;
        g.run.wave = 5;
        g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.run.status, RunStatus::KeystoneDraft);
        assert_eq!(g.run.keystone_choices.len(), 3);
        let s_before = g.meta.shards;
        let skip_msg = g.act(Command::SkipRelic);
        assert!(skip_msg[0].contains("Declined Keystone"));
        assert_eq!(g.meta.shards, s_before + 15);
        assert!(g.run.keystone.is_none());

        // Lone Mastery locks active slots to 3 and trims extras
        g.run.active_skills = vec![
            SkillSlot { id: 0, level: 2, cd: 0.0, phase: 0.0 },
            SkillSlot { id: 1, level: 4, cd: 0.0, phase: 0.0 },
            SkillSlot { id: 2, level: 1, cd: 0.0, phase: 0.0 },
            SkillSlot { id: 3, level: 3, cd: 0.0, phase: 0.0 },
        ];
        g.apply_keystone(0);
        assert_eq!(g.max_active_slots(), 3);
        assert_eq!(g.run.active_skills.len(), 3);
        assert_eq!(g.meta.discovered_keystones & 1, 1);
        assert_eq!(g.run.active_skills[2].level, 3); // bumped from 2 -> 3

        // Wave 10 Ascendancy offers 3 strategic choices including T2 & Keystone Overload
        g.run.elapsed = 359.98;
        g.run.wave = 9;
        g.tick(0.05, 0.0, 0.0, false);
        assert_eq!(g.run.status, RunStatus::AwakenDraft);
        assert_eq!(g.run.awaken_choices.len(), 3);
        assert_eq!(g.run.awaken_choices[0].kind, "awaken_t2");
        assert_eq!(g.run.awaken_choices[2].kind, "keystone_overload");
        g.act(Command::PickUpgrade(2));
        assert!(g.keystone_overloaded());
    }
}
