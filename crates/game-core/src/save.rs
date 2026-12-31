use super::*;

#[derive(Serialize, Deserialize)]
struct Envelope {
    schema_version: u32,
    checksum: u32,
    payload: String,
}

fn checksum(s: &str) -> u32 {
    s.bytes()
        .fold(2166136261, |a, b| (a ^ b as u32).wrapping_mul(16777619))
}

impl Game {
    pub fn save(&self) -> String {
        let payload = serde_json::to_string(self).unwrap();
        serde_json::to_string(&Envelope {
            schema_version: 13,
            checksum: checksum(&payload),
            payload,
        })
        .unwrap()
    }

    pub fn load(s: &str) -> Option<Self> {
        let env: Envelope = serde_json::from_str(s).ok()?;
        if checksum(&env.payload) != env.checksum {
            return None;
        }
        let mut v: serde_json::Value = serde_json::from_str(&env.payload).ok()?;
        if !v.is_object() {
            return None;
        }
        match env.schema_version {
            1 | 2 | 3 => {
                let obj = v.as_object_mut()?;
                obj.entry("active").or_insert(0.into());
                obj.entry("best_time").or_insert(0.0.into());
                obj.entry("total_kills").or_insert(0.into());
                obj.entry("eggs_hatched").or_insert(0.into());
                if let Some(m) = obj.get("map").and_then(|v| v.as_u64()) {
                    if m == 2 {
                        obj.insert("x".into(), 2.5.into());
                        obj.insert("y".into(), 12.0.into());
                    }
                }
                // Pad seen from 6 -> 8
                if let Some(seen) = obj.get_mut("seen").and_then(|s| s.as_array_mut()) {
                    while seen.len() < 8 {
                        seen.push(0.into());
                    }
                }
                // Initialize meta from existing team
                let mut meta = MetaState::default();
                let won = obj.get("won").and_then(|x| x.as_bool()).unwrap_or(false);
                if won {
                    meta.shards = 80;
                    meta.total_shards_earned = 80;
                    meta.threat_unlocked = 1;
                }
                if let Some(team) = obj.get_mut("team").and_then(|v| v.as_array_mut()) {
                    for mon in team {
                        if let Some(mo) = mon.as_object_mut() {
                            mo.entry("stars").or_insert(1.into());
                            mo.entry("evo").or_insert(0.into());
                            let id = mo.get("id").and_then(|x| x.as_u64()).unwrap_or(0) as usize;
                            let stars = mo.get("stars").and_then(|x| x.as_u64()).unwrap_or(1) as u8;
                            if id < 8 {
                                meta.roster[id].unlocked = true;
                                meta.roster[id].stars = stars.clamp(1, 5);
                                if !meta.squad.contains(&id) && meta.squad.len() < 3 {
                                    meta.squad.push(id);
                                }
                            }
                        }
                    }
                }
                obj.entry("meta")
                    .or_insert_with(|| serde_json::to_value(&meta).unwrap());
                // Clear legacy run state incompatible with v4 fields
                obj.remove("run");
            }
            4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 => (),
            _ => return None,
        }
        if env.schema_version < 5 {
            // Keep all legacy IDs and in-flight run rewards at their original indices.
            for (path, len) in [
                ("/seen", CREATURES), ("/meta/eggs", PARTNERS),
                ("/run/collected_eggs", PARTNERS), ("/run/earned_cores", PARTNERS),
                ("/meta/roster", PARTNERS),
            ] {
                if let Some(items) = v.pointer_mut(path).and_then(|x| x.as_array_mut()) {
                    let fill = if path == "/meta/roster" {
                        serde_json::to_value(SpeciesRecord::default()).ok()?
                    } else { 0.into() };
                    if items.len() == 8 { items.resize(len, fill); }
                }
            }
        }
        if env.schema_version < 7 {
            if let Some(upgrades) = v.pointer_mut("/meta/upgrades").and_then(|x| x.as_array_mut()) {
                if upgrades.len() == 8 {
                    upgrades.resize(META_UPGRADES, 0.into());
                }
            }
        }
        if env.schema_version < 13 {
            // Insert partners before the six foes, preserving their discovery and combat state.
            if let Some(seen) = v.get_mut("seen").and_then(|s| s.as_array_mut()) {
                if matches!(seen.len(), 22 | 24) {
                    let old = seen.len() - 6;
                    let added = PARTNERS - old;
                    seen.splice(old..old, vec![0.into(); added]);
                    if let Some(enemies) = v.pointer_mut("/run/enemies").and_then(|a| a.as_array_mut()) {
                        for enemy in enemies {
                            if let Some(id) = enemy["species"].as_u64().filter(|&v| v >= old as u64) {
                                enemy["species"] = id.checked_add(added as u64)?.into();
                            }
                        }
                    }
                }
            }
            for path in [
                "/meta/roster", "/meta/eggs", "/run/collected_eggs", "/run/earned_cores",
                "/run/earned_practice", "/run/awakenings", "/run/awaken_tiers",
                "/run/damage_recap/spirits",
            ] {
                if let Some(items) = v.pointer_mut(path).and_then(|a| a.as_array_mut()) {
                    if matches!(items.len(), 16 | 18) {
                        let fill = if path == "/meta/roster" {
                            serde_json::to_value(SpeciesRecord::default()).ok()?
                        } else { 0.into() };
                        items.resize(PARTNERS, fill);
                    }
                }
            }
        }
        let mut g: Game = serde_json::from_value(v).ok()?;
        if !g.meta.best_extraction_mult.is_finite()
            || g.meta.best_extraction_mult < 0.0
            || !g.run.extraction_mult.is_finite()
            || g.run.extraction_mult < 0.0
            || !g.run.frenzy_trial_t.is_finite()
        {
            return None;
        }
        if g.run.awakenings.iter().any(|&b| b > 2)
            || g.run.awaken_tiers.iter().any(|&t| t > 2)
            || g.run.keystone.is_some_and(|k| k as usize >= KEYSTONE_COUNT)
        {
            return None;
        }
        if env.schema_version < 8 {
            if g.meta.threat_unlocked >= 1 || g.won {
                g.meta.tier_clears |= 1 << 0;
            }
            if g.meta.threat_unlocked >= 2 {
                g.meta.tier_clears |= 1 << 1;
            }
            if g.run.endless && g.run.extraction_mult < EXTRACTION_MULT_START {
                g.run.extraction_mult = EXTRACTION_MULT_START;
                g.run.extraction_cd = EXTRACTION_INTERVAL;
                g.run.endless_start_shards = g.run.earned_shards;
            }
        }
        if g.run.enemies.iter().any(|e| is_buddy(e.species) || e.species >= CREATURES || (e.boss && e.species >= PARTNERS))
            || g.run.drops.iter().any(|d| d.kind == 1 && d.value as usize >= WILD_PARTNERS) {
            return None;
        }
        let db = data();
        let map = db.maps.get(g.map)?;
        if !g.x.is_finite()
            || !g.y.is_finite()
            || g.x < 0.0
            || g.y < 0.0
            || g.x >= map.width() as f32
            || g.y >= map.height() as f32
            || g.face > 3
            || !g.minutes.is_finite()
            || g.minutes < 0.0
            || g.minutes >= 1440.0
            || g.serial > 100_000_000
            || (is_wild_map(g.map) && g.team.is_empty())
            || (!g.team.is_empty() && g.active >= g.team.len())
            || g.meta.threat_unlocked >= db.threat_tiers.len() as u8
            || g.meta.selected_threat > g.meta.threat_unlocked
        {
            return None;
        }
        for (i, r) in g.meta.roster.iter().enumerate() {
            if r.equipped >= r.paths.len()
                || r.paths.iter().any(|&v| v as usize > db.progression.training.len())
                || r.star_progress >= 10 { return None; }
            if i >= db.species.len() || r.evo > 2 || !(1..=5).contains(&r.stars) {
                return None;
            }
            if let Some(n) = r.equipped_nature {
                if n >= 8 || (r.natures_unlocked & (1u8 << n)) == 0 {
                    return None;
                }
            }
            if r.shiny_equipped && !r.shiny_unlocked {
                return None;
            }
        }
        for (i, &lv) in g.meta.upgrades.iter().enumerate() {
            if lv > db.meta_upgrades.get(i)?.max_lv {
                return None;
            }
        }
        for &sp in &g.meta.squad {
            if sp >= db.species.len() || !g.meta.roster[sp].unlocked {
                return None;
            }
        }
        for m in &g.team {
            if m.id >= db.species.len()
                || !(1..=99).contains(&m.level)
                || !(1..=5).contains(&m.stars)
                || m.evo > 2
                || m.max != Mon::expected_max(m.id, m.level, m.stars, m.evo)
                || !(0..=m.max).contains(&m.hp)
                || !(0..=1_000_000).contains(&m.xp)
            {
                return None;
            }
        }
        for s in &g.run.active_skills {
            if s.id >= db.active_skills.len() || !(1..=6).contains(&s.level) {
                return None;
            }
        }
        for p in &g.run.passive_skills {
            if p.id >= db.passive_skills.len() || !(1..=5).contains(&p.level) {
                return None;
            }
        }
        if g.run.relics.iter().any(|&r| r >= db.relics.len())
            || g.run.relic_choices.iter().any(|&r| r >= db.relics.len())
        {
            return None;
        }
        if !g.meta.buddies.valid() || !g.run.shift.valid()
            || (g.run.shift.form > 0 && g.meta.buddies.rank(EEVEE, g.run.shift.form) == 0)
            || (PIKACHU..=EEVEE).any(|id| g.meta.roster[id].evo != 0 || g.meta.eggs[id] != 0)
            || g.team.iter().any(|m| is_buddy(m.id) && m.evo != 0) { return None; }
        if !g.team.is_empty() { g.unlock_buddies(); }
        if g.meta.facilities.iter().any(|&lv| lv > 3)
            || g.meta.crest_tiers.iter().any(|&t| t > 3)
        {
            return None;
        }
        if let Some(c) = g.meta.equipped_crest {
            if c as usize >= BIOME_COUNT || g.meta.crest_tiers[c as usize] == 0 {
                return None;
            }
        }
        if g.meta.start_biome == 0 {
            g.meta.start_biome = 2;
        }
        if !(2..=5).contains(&g.meta.start_biome) {
            return None;
        }
        if g.meta.bounties.iter().any(|b| b.template_id >= db.bounty_templates.len()) {
            return None;
        }
        let mut seen_dispatch = Vec::new();
        for d in &g.meta.dispatches {
            if d.species >= PARTNERS
                || d.biome >= BIOME_COUNT
                || !g.meta.roster[d.species].unlocked
                || g.meta.squad.contains(&d.species)
                || seen_dispatch.contains(&d.species)
            {
                return None;
            }
            seen_dispatch.push(d.species);
        }
        if g.meta.bounties.is_empty() {
            g.ensure_bounties();
        }
        g.restore_move_sources();
        Some(g)
    }
}

#[test]
fn migrate_v1_v2_v3() {
    let payload = serde_json::json!({
        "map": 0,
        "x": 9,
        "y": 8,
        "face": 0,
        "minutes": 540,
        "seed": 77,
        "team": [{
            "id": 0,
            "uid": 1,
            "level": 3,
            "xp": 0,
            "hp": 35,
            "max": 35,
            "skills": [0, 18],
            "pp": [20, 25],
            "status": "",
            "shiny": false,
            "origin": 1
        }],
        "bag": [8, 2, 5, 3, 1, 0],
        "seen": [2, 0, 0, 0, 0, 0],
        "foe": null,
        "trainer": false,
        "won": true,
        "done": false,
        "serial": 1
    })
    .to_string();
    let e = Envelope {
        schema_version: 1,
        checksum: checksum(&payload),
        payload,
    };
    let loaded = Game::load(&serde_json::to_string(&e).unwrap()).unwrap();
    assert_eq!(loaded.team.len(), 1);
    assert_eq!(loaded.team[0].stars, 1);
    assert_eq!(loaded.team[0].evo, 0);
    assert!(loaded.meta.roster[0].unlocked);
    assert_eq!(loaded.meta.squad, vec![0]);
    assert_eq!(loaded.meta.shards, 80);
    assert_eq!(loaded.meta.threat_unlocked, 1);
    assert_eq!(loaded.seen.len(), CREATURES);
}

#[test]
fn migrate_v4_preserves_incubator_team_and_run() {
    let mut g = Game::default();
    g.act(Command::Choose(0));
    g.meta.eggs[7] = 3;
    g.enter_wild();
    g.run.collected_eggs[7] = 2;
    g.run.earned_cores[5] = 4;
    let mut old = serde_json::to_value(&g).unwrap();
    for path in ["/seen", "/meta/eggs", "/meta/roster", "/run/collected_eggs", "/run/earned_cores"] {
        old.pointer_mut(path).unwrap().as_array_mut().unwrap().truncate(8);
    }
    old["run"].as_object_mut().unwrap().remove("pressure");
    for enemy in old["run"]["enemies"].as_array_mut().unwrap() {
        enemy.as_object_mut().unwrap().remove("fragment");
        enemy.as_object_mut().unwrap().remove("mark_t");
    }
    let payload = old.to_string();
    let file = serde_json::to_string(&Envelope {
        schema_version: 4,
        checksum: checksum(&payload),
        payload,
    }).unwrap();
    let loaded = Game::load(&file).unwrap();
    assert_eq!(loaded, g);
}

#[test]
fn migrate_v5_keeps_investments_and_defaults_mastery() {
    let mut g = Game::default();
    g.act(Command::Choose(0));
    g.meta.roster[0].stars = 4;
    g.meta.shards = 987;
    g.enter_wild();
    let mut old = serde_json::to_value(g).unwrap();
    for rec in old["meta"]["roster"].as_array_mut().unwrap() {
        for key in ["practice", "equipped", "paths", "star_progress"] {
            rec.as_object_mut().unwrap().remove(key);
        }
    }
    old["run"].as_object_mut().unwrap().remove("shard_fraction");
    for enemy in old["run"]["enemies"].as_array_mut().unwrap() {
        enemy.as_object_mut().unwrap().remove("swarm");
    }
    let payload = old.to_string();
    let env = Envelope { schema_version: 5, checksum: checksum(&payload), payload };
    let loaded = Game::load(&serde_json::to_string(&env).unwrap()).unwrap();
    assert_eq!(loaded.meta.roster[0].stars, 4);
    assert_eq!(loaded.meta.shards, 987);
    assert_eq!(loaded.meta.roster[0].paths, [0; 3]);
    assert_eq!(loaded.run.shard_fraction, 0.);
}

#[test]
fn migrate_v6_pads_meta_upgrades_and_preserves_state() {
    let mut g = Game::default();
    g.act(Command::Choose(0));
    g.meta.upgrades[2] = 3;
    g.meta.shards = 450;
    g.enter_wild();
    g.run.relics = vec![0, 12];
    let mut old = serde_json::to_value(&g).unwrap();
    old.pointer_mut("/meta/upgrades")
        .unwrap()
        .as_array_mut()
        .unwrap()
        .truncate(8);
    let payload = old.to_string();
    let env = Envelope {
        schema_version: 6,
        checksum: checksum(&payload),
        payload,
    };
    let loaded = Game::load(&serde_json::to_string(&env).unwrap()).unwrap();
    assert_eq!(loaded.meta.upgrades.len(), META_UPGRADES);
    assert_eq!(loaded.meta.upgrades[2], 3);
    assert_eq!(loaded.meta.upgrades[8], 0);
    assert_eq!(loaded.meta.upgrades[9], 0);
    assert_eq!(loaded.meta.shards, 450);
    assert_eq!(loaded.run.relics, vec![0, 12]);
}

#[test]
fn v7_in_flight_attacks_without_sources_keep_side_and_hitbox() {
    let mut game = Game::default();
    game.act(Command::Choose(0));
    game.enter_wild();
    game.run.active_skills.clear();
    game.run.bullets.push(Bullet {
        enemy: true, element: 3, radius: 0.21, max_age: 3.,
        x: game.x + 5., y: game.y, ..Default::default()
    });
    game.run.hazards.push(Hazard {
        kind: 6, element: 3, radius: 0.52, duration: 0.72,
        x: game.x + 5., y: game.y, x2: game.x, y2: game.y,
        ..Default::default()
    });
    let mut old = serde_json::to_value(game).unwrap();
    for key in ["hazards", "bullets"] {
        old["run"][key][0].as_object_mut().unwrap().remove("source");
    }
    let payload = old.to_string();
    let file = serde_json::to_string(&Envelope {
        schema_version: 7,
        checksum: checksum(&payload),
        payload,
    }).unwrap();
    let mut loaded = Game::load(&file).unwrap();
    let before = loaded.save();
    let mut stream = vec![];
    loaded.pack_moves(&mut stream, &loaded.stats());
    assert_eq!(before, loaded.save());
    assert_eq!(stream.len(), 32);
    assert_eq!((stream[2], stream[10]), (1., 0.21));
    assert_eq!((stream[18], stream[26]), (1., 0.26));
}

#[test]
fn old_report_does_not_infer_rewards() {
    let mut game = Game::default();
    game.act(Command::Choose(0));
    game.act(Command::EnterWild);
    game.won = true;
    game.run.status = RunStatus::Victory;
    game.meta.roster[0].practice = 17;
    game.meta.threat_unlocked = 1;
    let mut env: Envelope = serde_json::from_str(&game.save()).unwrap();
    let mut v: serde_json::Value = serde_json::from_str(&env.payload).unwrap();
    for key in ["earned_practice", "new_threat", "first_crest"] {
        v["run"].as_object_mut().unwrap().remove(key);
    }
    env.payload = v.to_string();
    env.checksum = checksum(&env.payload);
    let old = Game::load(&serde_json::to_string(&env).unwrap()).unwrap();
    let report = old.hud().report.unwrap();
    assert_eq!(old.quest(), 6);
    assert_eq!(old.meta.roster[0].practice, 17);
    assert!(report.practice.is_none() && report.unlocked.is_none() && !report.first_crest);
}

#[test]
fn v7_old_save_without_poi_banish_or_recap_loads_cleanly() {
    let mut game = Game::default();
    game.act(Command::Choose(0));
    game.enter_wild();
    let mut env: Envelope = serde_json::from_str(&game.save()).unwrap();
    let mut v: serde_json::Value = serde_json::from_str(&env.payload).unwrap();
    let run_obj = v["run"].as_object_mut().unwrap();
    for key in [
        "terrain",
        "poi",
        "obelisk_surge_t",
        "banishes_left",
        "banished_actives",
        "banished_passives",
        "damage_recap",
    ] {
        run_obj.remove(key);
    }
    if let Some(enemies) = v["run"]["enemies"].as_array_mut() {
        for e in enemies {
            e.as_object_mut().unwrap().remove("bounty");
        }
    }
    env.schema_version = 7;
    env.payload = v.to_string();
    env.checksum = checksum(&env.payload);
    let loaded = Game::load(&serde_json::to_string(&env).unwrap()).unwrap();
    assert_eq!(loaded.run.banishes_left, 0);
    assert_eq!(loaded.run.banished_actives, 0);
    assert_eq!(loaded.run.banished_passives, 0);
    assert!(loaded.run.poi.is_none());
    assert_eq!(loaded.run.obelisk_surge_t, 0.0);
    assert!(loaded.run.enemies.iter().all(|e| !e.bounty));
    let h = loaded.hud();
    assert!(h.poi.is_none());
    assert!(!h.terrain_buff.shore && h.terrain_buff.ambush_t == 0.0 && !h.terrain_buff.lantern);
}

#[test]
fn migrate_v7_to_v8_preserves_state_and_defaults_new_fields() {
    // 1. Progressed village save (threat_unlocked = 2) backfills tier_clears 0 & 1
    let mut village = Game::default();
    village.act(Command::Choose(0));
    village.won = true;
    village.meta.threat_unlocked = 2;
    village.meta.selected_threat = 1;
    village.meta.shards = 640;
    let mut env: Envelope = serde_json::from_str(&village.save()).unwrap();
    assert_eq!(env.schema_version, 13);
    let mut v: serde_json::Value = serde_json::from_str(&env.payload).unwrap();
    let meta_obj = v["meta"].as_object_mut().unwrap();
    for key in [
        "claimed_milestones",
        "ever_evolved_skill",
        "ever_activated_relic_set",
        "extractions_completed",
        "best_extraction_mult",
        "tier_clears",
    ] {
        meta_obj.remove(key);
    }
    env.schema_version = 7;
    env.payload = v.to_string();
    env.checksum = checksum(&env.payload);
    let loaded_village = Game::load(&serde_json::to_string(&env).unwrap()).unwrap();
    assert_eq!(loaded_village.meta.shards, 640);
    assert_eq!(loaded_village.meta.claimed_milestones, 0);
    assert!(!loaded_village.meta.ever_evolved_skill);
    assert!(!loaded_village.meta.ever_activated_relic_set);
    assert_eq!(loaded_village.meta.extractions_completed, 0);
    assert_eq!(loaded_village.meta.best_extraction_mult, 0.0);
    assert_eq!(loaded_village.meta.tier_clears, (1 << 0) | (1 << 1));
    // Re-save as v9 and round-trip cleanly
    let resaved = loaded_village.save();
    let resaved_env: Envelope = serde_json::from_str(&resaved).unwrap();
    assert_eq!(resaved_env.schema_version, 13);
    assert_eq!(Game::load(&resaved).unwrap(), loaded_village);

    // 2. Active in-flight v7 endless run initializes extraction state cleanly
    let mut endless = Game::default();
    endless.act(Command::Choose(0));
    endless.enter_wild();
    endless.run.endless = true;
    endless.run.earned_shards = 150;
    let mut env2: Envelope = serde_json::from_str(&endless.save()).unwrap();
    let mut v2: serde_json::Value = serde_json::from_str(&env2.payload).unwrap();
    let run_obj = v2["run"].as_object_mut().unwrap();
    for key in [
        "extraction",
        "endless_start_shards",
        "extraction_mult",
        "extraction_cd",
        "extracted",
        "extraction_bonus_shards",
    ] {
        run_obj.remove(key);
    }
    env2.schema_version = 7;
    env2.payload = v2.to_string();
    env2.checksum = checksum(&env2.payload);
    let loaded_endless = Game::load(&serde_json::to_string(&env2).unwrap()).unwrap();
    assert!(loaded_endless.run.endless);
    assert_eq!(loaded_endless.run.extraction_mult, EXTRACTION_MULT_START);
    assert_eq!(loaded_endless.run.extraction_cd, EXTRACTION_INTERVAL);
    assert_eq!(loaded_endless.run.endless_start_shards, 150);
    assert!(!loaded_endless.run.extracted);
    assert_eq!(loaded_endless.run.extraction_bonus_shards, 0);
    assert!(loaded_endless.run.extraction.is_none());
    let resaved2 = loaded_endless.save();
    assert_eq!(Game::load(&resaved2).unwrap(), loaded_endless);

    // Invalid non-finite extraction_mult is rejected
    let mut bad_env: Envelope = serde_json::from_str(&resaved2).unwrap();
    let mut bad_v: serde_json::Value = serde_json::from_str(&bad_env.payload).unwrap();
    bad_v["run"]["extraction_mult"] = (-1.0).into();
    bad_env.payload = bad_v.to_string();
    bad_env.checksum = checksum(&bad_env.payload);
    assert!(Game::load(&serde_json::to_string(&bad_env).unwrap()).is_none());
}


#[test]
fn migrate_v8_to_v9_and_roundtrip_codex() {
    let mut g = Game::default();
    g.act(Command::Choose(0));
    g.enter_wild();
    let v9 = g.save();
    let mut env: Envelope = serde_json::from_str(&v9).unwrap();
    assert_eq!(env.schema_version, 13);

    // Downgrade envelope to schema 8 and strip new fields
    env.schema_version = 8;
    let mut v: serde_json::Value = serde_json::from_str(&env.payload).unwrap();
    if let Some(m) = v.get_mut("meta").and_then(|x| x.as_object_mut()) {
        m.remove("discovered_awakenings");
        m.remove("discovered_keystones");
        m.remove("shrine_pacts_completed");
    }
    if let Some(r) = v.get_mut("run").and_then(|x| x.as_object_mut()) {
        r.remove("awakenings");
        r.remove("awaken_tiers");
        r.remove("keystone");
    }
    env.payload = v.to_string();
    env.checksum = checksum(&env.payload);
    let loaded = Game::load(&serde_json::to_string(&env).unwrap()).expect("v8 load failed");
    assert_eq!(loaded.meta.discovered_awakenings, 0);
    assert_eq!(loaded.meta.discovered_keystones, 0);
    assert_eq!(loaded.run.keystone, None);

    // Round-trip v9 with codex + awakening + keystone
    let mut g2 = loaded;
    g2.record_awakening(0, 2, 2);
    g2.apply_keystone(3);
    g2.run.keystone_overloaded = true;
    g2.meta.shrine_pacts_completed = 2;
    let saved = g2.save();
    let reloaded = Game::load(&saved).expect("v9 reload failed");
    assert_eq!(reloaded.run.awakenings[0], 2);
    assert_eq!(reloaded.run.awaken_tiers[0], 2);
    assert_eq!(reloaded.run.keystone, Some(3));
    assert!(reloaded.run.keystone_overloaded);
    assert_eq!(reloaded.meta.discovered_awakenings, 2);
    assert_eq!(reloaded.meta.discovered_keystones, 1 << 3);
    assert_eq!(reloaded.meta.shrine_pacts_completed, 2);
}

#[test]
fn migrate_v10_keeps_foes_separate_from_new_partners() {
    let mut g = Game::default();
    g.act(Command::Choose(0));
    g.enter_wild();
    g.run.enemies.clear();
    g.spawn_enemy_at(PARTNERS, g.x + 1., g.y, false, false, false);
    g.meta.eggs[15] = 3;
    g.run.damage_recap.spirits[15] = 42;
    let mut old = serde_json::to_value(g).unwrap();
    old["run"]["enemies"][0]["species"] = 16.into();
    old["seen"].as_array_mut().unwrap().drain(16..PARTNERS);
    old["seen"][16] = 1.into();
    for path in [
        "/meta/roster", "/meta/eggs", "/run/collected_eggs", "/run/earned_cores",
        "/run/earned_practice", "/run/awakenings", "/run/awaken_tiers",
        "/run/damage_recap/spirits",
    ] {
        old.pointer_mut(path).unwrap().as_array_mut().unwrap().truncate(16);
    }
    let payload = old.to_string();
    let env = Envelope { schema_version: 10, checksum: checksum(&payload), payload };
    let mut loaded = Game::load(&serde_json::to_string(&env).unwrap()).unwrap();
    assert_eq!(loaded.run.enemies[0].species, PARTNERS);
    assert_eq!(loaded.seen[16..=20], [0, 0, 2, 2, 1]);
    assert_eq!(loaded.meta.eggs[15..], [3, 0, 0, 0, 0]);
    assert_eq!(loaded.run.damage_recap.spirits[15..], [42, 0, 0, 0, 0]);
    loaded.record_awakening(17, 2, 1);
    assert_eq!(Game::load(&loaded.save()).unwrap().meta.discovered_awakenings, 1 << 35);
}

#[test]
fn migrate_v12_village_grants_buddies_and_moves_all_six_foes() {
    let mut g = Game::default();
    g.act(Command::Choose(2));
    g.enter_wild();
    g.run.enemies.clear();
    for id in PARTNERS..CREATURES {
        g.spawn_enemy_at(id, g.x + 3., g.y, false, false, false);
    }
    let mut old = serde_json::to_value(g).unwrap();
    old["meta"]["facilities"] = serde_json::json!([1, 2, 3, 0]);
    old["meta"].as_object_mut().unwrap().remove("buddies");
    old["run"].as_object_mut().unwrap().remove("shift");
    old["seen"].as_array_mut().unwrap().drain(18..20);
    for (index, enemy) in old["run"]["enemies"].as_array_mut().unwrap().iter_mut().enumerate() {
        enemy["species"] = (index + 18).into();
    }
    for path in ["/meta/roster", "/meta/eggs", "/run/collected_eggs", "/run/earned_cores",
                 "/run/earned_practice", "/run/awakenings", "/run/awaken_tiers", "/run/damage_recap/spirits"] {
        old.pointer_mut(path).unwrap().as_array_mut().unwrap().truncate(18);
    }
    let payload = old.to_string();
    let env = Envelope { schema_version: 12, checksum: checksum(&payload), payload };
    let loaded = Game::load(&serde_json::to_string(&env).unwrap()).unwrap();
    assert_eq!(loaded.meta.facilities, [1, 2, 3, 0]);
    assert!(loaded.meta.roster[18..].iter().all(|r| r.unlocked));
    assert_eq!(loaded.meta.squad, vec![2]);
    assert_eq!(loaded.run.enemies.iter().map(|e| e.species).collect::<Vec<_>>(), (20..26).collect::<Vec<_>>());
}

#[test]
fn migrate_v12_buddies_keeps_outfit_and_foe_ids() {
    let mut g = Game::default();
    g.act(Command::Choose(0));
    g.meta.buddies.costumes[7] = 2;
    g.meta.buddies.outfit = 8;
    g.enter_wild();
    g.run.enemies.clear();
    g.spawn_enemy_at(PARTNERS, g.x + 3., g.y, false, false, false);
    let mut old = serde_json::to_value(&g).unwrap();
    let meta = old["meta"].as_object_mut().unwrap();
    for key in ["sigils", "facilities", "crest_tiers", "equipped_crest", "start_biome", "bounties", "dispatches", "apex_kills"] {
        meta.remove(key);
    }
    let payload = old.to_string();
    let env = Envelope { schema_version: 12, checksum: checksum(&payload), payload };
    let loaded = Game::load(&serde_json::to_string(&env).unwrap()).unwrap();
    assert_eq!(loaded.meta.buddies, g.meta.buddies);
    assert_eq!(loaded.run.enemies[0].species, PARTNERS);
    assert_eq!(loaded.meta.bounties.len(), BOUNTY_SLOTS);
    assert!(Game::load(&loaded.save()).is_some());
}

#[test]
fn migrate_v11_to_v13_and_reject_invalid_village_fields() {
    let mut g = Game::default();
    g.act(Command::Choose(0));
    let mut env: Envelope = serde_json::from_str(&g.save()).unwrap();
    assert_eq!(env.schema_version, 13);

    // Simulate v11 save missing new village fields
    env.schema_version = 11;
    let mut v: serde_json::Value = serde_json::from_str(&env.payload).unwrap();
    if let Some(m) = v.get_mut("meta").and_then(|x| x.as_object_mut()) {
        for key in ["sigils", "facilities", "crest_tiers", "equipped_crest", "start_biome", "bounties", "dispatches", "apex_kills"] {
            m.remove(key);
        }
    }
    env.payload = v.to_string();
    env.checksum = checksum(&env.payload);
    let loaded = Game::load(&serde_json::to_string(&env).unwrap()).expect("v11 load failed");
    assert_eq!(loaded.meta.start_biome, 2);
    assert_eq!(loaded.meta.bounties.len(), BOUNTY_SLOTS);
    assert_eq!(loaded.meta.facilities, [0; FACILITY_COUNT]);

    // Reject forged unowned crest
    let mut bad_env: Envelope = serde_json::from_str(&loaded.save()).unwrap();
    let mut bad_v: serde_json::Value = serde_json::from_str(&bad_env.payload).unwrap();
    bad_v["meta"]["equipped_crest"] = serde_json::json!(2);
    bad_env.payload = bad_v.to_string();
    bad_env.checksum = checksum(&bad_env.payload);
    assert!(Game::load(&serde_json::to_string(&bad_env).unwrap()).is_none());

    // Reject conflicting dispatch (spirit already in active squad)
    let mut bad2_env: Envelope = serde_json::from_str(&loaded.save()).unwrap();
    let mut bad2_v: serde_json::Value = serde_json::from_str(&bad2_env.payload).unwrap();
    bad2_v["meta"]["dispatches"] = serde_json::json!([{ "species": 0, "biome": 0 }]);
    bad2_env.payload = bad2_v.to_string();
    bad2_env.checksum = checksum(&bad2_env.payload);
    assert!(Game::load(&serde_json::to_string(&bad2_env).unwrap()).is_none());
}
