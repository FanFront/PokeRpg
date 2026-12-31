//! In-run upgrade Banish mechanics and post-run damage attribution recap.
use super::*;

pub const ACTIVE_SKILLS: usize = 18;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DamageSource {
    Spirit(usize),
    ActiveSkill(usize),
    Awakening(usize),
    Keystone(usize),
    Reaction,
    Other,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub struct DamageAccumulator {
    #[serde(default)]
    pub spirits: [u64; PARTNERS],
    #[serde(default)]
    pub skills: [u64; ACTIVE_SKILLS],
    #[serde(default)]
    pub awakening: u64,
    #[serde(default)]
    pub keystone: u64,
    #[serde(default)]
    pub keystone_id: usize,
    #[serde(default)]
    pub reaction: u64,
    #[serde(default)]
    pub other: u64,
    #[serde(default)]
    pub breaks: u32,
    #[serde(default)]
    pub reactions: u32,
}

impl Default for DamageAccumulator {
    fn default() -> Self {
        Self {
            spirits: [0; PARTNERS],
            skills: [0; ACTIVE_SKILLS],
            awakening: 0,
            keystone: 0,
            keystone_id: 0,
            reaction: 0,
            other: 0,
            breaks: 0,
            reactions: 0,
        }
    }
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub struct DamageEntry {
    pub kind: String,
    pub id: usize,
    pub elem: usize,
    pub damage: u64,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Eq, Default)]
pub struct DamageRecap {
    pub total: u64,
    pub breaks: u32,
    pub reactions: u32,
    pub entries: Vec<DamageEntry>,
}

impl DamageAccumulator {
    pub fn record(&mut self, source: DamageSource, dealt: f32) {
        if !dealt.is_finite() || dealt <= 0.0 {
            return;
        }
        let amt = dealt.round() as u64;
        if amt == 0 {
            return;
        }
        match source {
            DamageSource::Spirit(sp) if sp < PARTNERS => {
                self.spirits[sp] = self.spirits[sp].saturating_add(amt);
            }
            DamageSource::ActiveSkill(id) if id < ACTIVE_SKILLS => {
                self.skills[id] = self.skills[id].saturating_add(amt);
            }
            DamageSource::Awakening(_) => {
                self.awakening = self.awakening.saturating_add(amt);
            }
            DamageSource::Keystone(kid) => {
                self.keystone_id = kid;
                self.keystone = self.keystone.saturating_add(amt);
            }
            DamageSource::Reaction => {
                self.reaction = self.reaction.saturating_add(amt);
            }
            _ => {
                self.other = self.other.saturating_add(amt);
            }
        }
    }

    pub fn build_recap(&self) -> Option<DamageRecap> {
        let db = data();
        let mut entries = Vec::new();
        let mut total = 0u64;

        for (sp, &dmg) in self.spirits.iter().enumerate() {
            if dmg > 0 {
                total = total.saturating_add(dmg);
                entries.push(DamageEntry {
                    kind: "spirit".into(),
                    id: sp,
                    elem: db.species.get(sp).map(|s| s.kind).unwrap_or(0),
                    damage: dmg,
                });
            }
        }
        for (id, &dmg) in self.skills.iter().enumerate() {
            if dmg > 0 {
                total = total.saturating_add(dmg);
                entries.push(DamageEntry {
                    kind: "skill".into(),
                    id,
                    elem: db.active_skills.get(id).map(|s| s.kind).unwrap_or(0),
                    damage: dmg,
                });
            }
        }
        if self.awakening > 0 {
            total = total.saturating_add(self.awakening);
            entries.push(DamageEntry {
                kind: "awakening".into(),
                id: 0,
                elem: 7,
                damage: self.awakening,
            });
        }
        if self.keystone > 0 {
            total = total.saturating_add(self.keystone);
            let elem = db.keystones.get(self.keystone_id).map(|k| k.kind).unwrap_or(0);
            entries.push(DamageEntry {
                kind: "keystone".into(),
                id: self.keystone_id,
                elem,
                damage: self.keystone,
            });
        }
        if self.reaction > 0 {
            total = total.saturating_add(self.reaction);
            entries.push(DamageEntry {
                kind: "reaction".into(),
                id: 0,
                elem: 7,
                damage: self.reaction,
            });
        }
        if self.other > 0 {
            total = total.saturating_add(self.other);
            entries.push(DamageEntry {
                kind: "other".into(),
                id: 0,
                elem: 5,
                damage: self.other,
            });
        }

        if total == 0 && self.breaks == 0 && self.reactions == 0 {
            return None;
        }
        entries.sort_by(|a, b| {
            b.damage
                .cmp(&a.damage)
                .then_with(|| a.kind.cmp(&b.kind))
                .then_with(|| a.id.cmp(&b.id))
        });
        Some(DamageRecap {
            total,
            breaks: self.breaks,
            reactions: self.reactions,
            entries,
        })
    }
}

impl Game {
    pub(super) fn is_active_banished(&self, id: usize) -> bool {
        id < 32 && (self.run.banished_actives & (1u32 << id)) != 0
    }

    pub(super) fn is_passive_banished(&self, id: usize) -> bool {
        id < 32 && (self.run.banished_passives & (1u32 << id)) != 0
    }

    pub fn banish_upgrade(&mut self, idx: usize) -> Vec<String> {
        if self.run.status != RunStatus::LevelUp || self.run.banishes_left == 0 {
            return vec![];
        }
        let Some(choice) = self.run.level_choices.get(idx).cloned() else {
            return vec![];
        };
        let db = data();
        let name = match choice.kind {
            UpgradeKind::Active if choice.id < db.active_skills.len() && choice.id < 32 => {
                self.run.banished_actives |= 1u32 << choice.id;
                db.active_skills[choice.id].name.clone()
            }
            UpgradeKind::Passive if choice.id < db.passive_skills.len() && choice.id < 32 => {
                self.run.banished_passives |= 1u32 << choice.id;
                db.passive_skills[choice.id].name.clone()
            }
            UpgradeKind::EvolveActive | UpgradeKind::HealBonus => return vec![],
            _ => return vec![],
        };
        self.run.banishes_left -= 1;
        self.roll_level_choices();
        vec![format!("Banished {name}!")]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn banish_filters_choices_respects_cap_and_falls_back_safely() {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        g.enter_wild();
        assert_eq!(g.run.banishes_left, 1);

        // Astral Reforge Lv.3 gives 1 + 3 = 4 (capped at 4)
        g.meta.upgrades[9] = 3;
        g.enter_wild();
        assert_eq!(g.run.banishes_left, 4);

        g.run.status = RunStatus::LevelUp;
        g.run.level_choices = vec![
            UpgradeChoice {
                kind: UpgradeKind::EvolveActive,
                id: 0,
                next_level: 6,
            },
            UpgradeChoice {
                kind: UpgradeKind::HealBonus,
                id: 0,
                next_level: 1,
            },
            UpgradeChoice {
                kind: UpgradeKind::Active,
                id: 2,
                next_level: 1,
            },
        ];
        // EvolveActive and HealBonus cannot be banished
        assert!(g.act(Command::BanishUpgrade(0)).is_empty());
        assert!(g.act(Command::BanishUpgrade(1)).is_empty());
        assert_eq!(g.run.banishes_left, 4);

        // Banish Active skill #2
        let msg = g.act(Command::BanishUpgrade(2));
        assert!(msg.iter().any(|m| m.contains("Banished")));
        assert_eq!(g.run.banishes_left, 3);
        assert!(g.is_active_banished(2));

        // Banish a Passive skill (#4)
        g.run.level_choices[0] = UpgradeChoice {
            kind: UpgradeKind::Passive,
            id: 4,
            next_level: 1,
        };
        let pmsg = g.act(Command::BanishUpgrade(0));
        assert!(pmsg.iter().any(|m| m.contains("Banished")));
        assert_eq!(g.run.banishes_left, 2);
        assert!(g.is_passive_banished(4));

        // Neither banished skill ever reappears across 50 rerolls
        for _ in 0..50 {
            g.roll_level_choices();
            assert!(!g
                .run
                .level_choices
                .iter()
                .any(|c| c.kind == UpgradeKind::Active && c.id == 2));
            assert!(!g
                .run
                .level_choices
                .iter()
                .any(|c| c.kind == UpgradeKind::Passive && c.id == 4));
        }

        // Pool exhaustion safely falls back to 3 HealBonus choices with no panic
        g.run.banished_actives = u32::MAX;
        g.run.banished_passives = u32::MAX;
        g.roll_level_choices();
        assert_eq!(g.run.level_choices.len(), 3);
        assert!(g
            .run
            .level_choices
            .iter()
            .all(|c| c.kind == UpgradeKind::HealBonus));
    }

    #[test]
    fn damage_recap_attributes_sources_breaks_and_reactions() {
        let mut g = Game::default();
        g.act(Command::Choose(0));
        g.enter_wild();
        g.run.enemies.clear();

        g.spawn_enemy_at(4, g.x + 2.0, g.y, true, false, false);
        g.run.enemies[0].hp = 500.0;
        g.run.enemies[0].max_hp = 500.0;
        g.run.enemies[0].shield = 2;
        g.run.enemies[0].shield_max = 2;
        g.run.enemies[0].wet_t = 3.0;

        // Spirit damage triggers Vaporize reaction
        g.apply_enemy_damage_from(0, 30.0, 0, false, DamageSource::Spirit(0));
        // Active skill damage
        g.apply_enemy_damage_from(0, 45.0, 1, false, DamageSource::ActiveSkill(1));
        // Force shield break
        g.damage_break_shield(0, 10, true);

        g.run.status = RunStatus::Victory;
        let recap = g.hud().report.unwrap().recap.unwrap();
        assert!(recap.total > 0);
        assert!(recap.reactions >= 1);
        assert!(recap.breaks >= 1);
        assert!(recap.entries.iter().any(|e| e.kind == "spirit" && e.id == 0 && e.damage > 0));
        assert!(recap.entries.iter().any(|e| e.kind == "skill" && e.id == 1 && e.damage > 0));
        assert!(recap.entries.iter().any(|e| e.kind == "reaction" && e.damage > 0));
        // Sorted descending by damage
        for win in recap.entries.windows(2) {
            assert!(win[0].damage >= win[1].damage);
        }
    }
}
