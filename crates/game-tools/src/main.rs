use game_core::*;

fn main() {
    let db = data();
    assert_eq!(db.species.len(), PARTNERS);
    assert_eq!(db.foes.len() + PARTNERS, CREATURES);
    assert!(db.foes.iter().all(|f| f.kind < db.types.len()));
    assert_eq!(db.active_skills.len(), 18);
    assert_eq!(db.passive_skills.len(), 12);
    assert_eq!(db.meta_upgrades.len(), META_UPGRADES);
    assert_eq!(db.threat_tiers.len(), 3);
    for (id, rule) in db.threat_tiers.iter().enumerate() {
        assert_eq!(rule.id as usize, id);
        assert!((0.0..38.0).contains(&rule.elite_advance));
        assert!((0.0..35.0).contains(&rule.event_advance));
        assert!(rule.phenomenon_weight <= u32::MAX - 3);
        assert!((0.0..=1.0).contains(&rule.double_chance));
        assert!(rule.relic_bonus >= 0.0 && rule.starfall_interval >= 0.0);
    }
    assert_eq!(db.relic_sets.len(), 6);
    assert_eq!(db.relics.len(), 34);
    assert_eq!(db.synergies.len(), 6);
    assert_eq!(db.awakenings.len(), PARTNERS * 2);
    for (i, a) in db.awakenings.iter().enumerate() {
        assert_eq!(a.id, i);
        assert_eq!(a.species, i / 2);
        assert_eq!(a.branch, (i % 2) as u8 + 1);
        assert!(!a.name.is_empty() && !a.t1_desc.is_empty() && !a.t2_desc.is_empty());
    }
    assert_eq!(db.keystones.len(), 6);
    for (i, k) in db.keystones.iter().enumerate() {
        assert_eq!(k.id, i);
        assert!(k.kind < db.types.len());
        assert!(!k.name.is_empty() && !k.bonus.is_empty() && !k.cost.is_empty() && !k.overload.is_empty());
    }
    assert_eq!(db.natures.len(), 8);
    for (i, n) in db.natures.iter().enumerate() {
        assert_eq!(n.id as usize, i);
        assert!(!n.name.is_empty() && !n.bonus.is_empty() && !n.cost.is_empty());
    }
    assert_eq!(db.route_modifiers.len(), 6);
    for (i, m) in db.route_modifiers.iter().enumerate() {
        assert_eq!(m.id as usize, i);
        assert!(!m.name.is_empty() && !m.risk.is_empty() && !m.reward.is_empty());
    }
    assert_eq!(db.apex_lords.len(), BIOME_COUNT);
    for (i, l) in db.apex_lords.iter().enumerate() {
        assert_eq!(l.id as usize, i);
        assert!(l.biome_map < db.maps.len());
        assert!(l.species < PARTNERS);
        assert!(!l.name.is_empty() && !l.sigil_name.is_empty() && !l.crest_name.is_empty());
    }
    assert_eq!(db.village_facilities.len(), FACILITY_COUNT);
    for (i, f) in db.village_facilities.iter().enumerate() {
        assert_eq!(f.id as usize, i);
        assert!(f.sigil_biome < BIOME_COUNT);
        assert_eq!(f.max_lv, 3);
        assert!(!f.name.is_empty());
    }
    assert_eq!(db.bounty_templates.len(), 8);
    for (i, b) in db.bounty_templates.iter().enumerate() {
        assert_eq!(b.id, i);
        assert!(b.target > 0 && b.reward_shards > 0);
        if let Some(bm) = b.reward_egg_biome {
            assert!((bm as usize) < BIOME_COUNT);
        }
    }
    assert_eq!(db.maps.len(), 6);
    assert_eq!(db.quests.len(), 9);
    assert_eq!(db.chart.len(), db.types.len());
    for row in &db.chart {
        assert_eq!(row.len(), db.types.len());
    }
    for s in &db.species {
        assert!(s.kind < db.types.len());
        assert_eq!(s.evolutions.len(), 3);
        assert!(s.moves.iter().all(|&k| k < db.moves.len()));
    }
    for a in &db.active_skills {
        assert!(a.kind < db.types.len() && a.power > 0.0 && a.pair_passive < db.passive_skills.len());
    }
    for rs in &db.relic_sets {
        assert!(rs.kind < db.types.len());
    }
    for rl in &db.relics {
        assert!(rl.kind < db.types.len());
        assert!(rl.tag < db.relic_sets.len());
        assert!(matches!(
            rl.rarity.as_str(),
            "common" | "rare" | "legendary" | "cursed"
        ));
        if rl.rarity == "cursed" {
            assert!(!rl.curse.is_empty(), "cursed relic {} missing curse", rl.name);
        }
    }
    for sy in &db.synergies {
        assert!(sy.kind < db.types.len());
    }
    for m in &db.maps {
        for r in &m.rows {
            assert_eq!(r.len(), m.rows[0].len(), "{}: {r}", m.name);
            assert!(r.chars().all(|c| "#T~BHWLMNPRDsig.=OU".contains(c)));
        }
        for &[x, y, i, a, b] in &m.ports {
            assert!(
                "DL=".contains(m.tile(x as isize, y as isize)),
                "bad port src {} ({x},{y})",
                m.name
            );
            assert!(
                "=.".contains(db.maps[i].tile(a as isize, b as isize)),
                "bad port dst {} ({a},{b})",
                db.maps[i].name
            );
        }
    }
    println!(
        "Verified {} maps, {} spirits (54 evolution forms + 2 buddies with 8 abilities each, 6 hostile species), {} awakenings, {} keystones, {} active skills, {} passive skills, {} relics, {} synergies, {} meta upgrades, {} threat tiers",
        db.maps.len(),
        db.species.len(),
        db.awakenings.len(),
        db.keystones.len(),
        db.active_skills.len(),
        db.passive_skills.len(),
        db.relics.len(),
        db.synergies.len(),
        db.meta_upgrades.len(),
        db.threat_tiers.len()
    );

    if std::env::args().nth(1).as_deref() == Some("hordes") {
        let tier: u8 = std::env::args().nth(2).map_or(0, |s| s.parse().expect("expected a threat tier"));
        assert!((tier as usize) < db.threat_tiers.len());
        println!("Threat {tier} · {}", db.threat_tiers[tier as usize].name);
        for seed in 0..9 {
            let mut g = Game {
                seed,
                ..Default::default()
            };
            g.act(Command::Choose(seed as usize % 3));
            g.meta.threat_unlocked = tier;
            g.meta.selected_threat = tier;
            g.enter_wild();
            let mut peak = 0;
            let mut nearby = 0;
            for step in 0..9600 {
                let a = step as f32 * 0.05;
                g.tick(0.05, a.cos(), a.sin(), step % 47 == 0);
                if g.run.status.is_draft() {
                    g.act(Command::PickUpgrade(0));
                }
                if g.run.resonance >= 100.0 {
                    g.act(Command::Ultimate);
                }
                if step % 73 == 0 {
                    g.act(Command::ContextAction);
                }
                peak = peak.max(g.run.enemies.len());
                nearby += g
                    .run
                    .enemies
                    .iter()
                    .filter(|e| (e.x - g.x).hypot(e.y - g.y) < 10.)
                    .count();
                assert!(peak <= 144);
                if matches!(g.run.status, RunStatus::Victory | RunStatus::Defeat) {
                    break;
                }
            }
            println!(
                "seed {seed} {:?} {:.0}s, peak {peak}, nearby {:.1}, kills {}, shards {}, eggs {}",
                g.run.status,
                g.run.elapsed,
                nearby as f32 * 0.05 / g.run.elapsed,
                g.run.kills,
                g.run.earned_shards,
                g.run.collected_eggs.iter().sum::<u32>()
            );
        }
    }
    if std::env::args().nth(1).as_deref() == Some("roster") {
        for id in 8..PARTNERS {
            let mut kills = 0;
            let mut defeats = 0;
            let mut peak = 0;
            for seed in 0..64 {
                let mut g = Game { seed, ..Default::default() };
                g.act(Command::Choose(0));
                if !is_buddy(id) { g.meta.eggs[id] = 1; g.hatch_egg(id); }
                g.set_lead(id);
                g.enter_wild();
                g.run.elapsed = (seed % 4) as f32 * 40.0;
                g.run.resonance = 100.0;
                for step in 0..400 {
                    let a = step as f32 * 0.085;
                    g.tick(0.05, a.cos(), a.sin(), step % 47 == 0);
                    if g.run.status.is_draft() {
                        g.act(Command::PickUpgrade(0));
                    }
                    if g.run.resonance >= 100.0 { g.act(Command::Ultimate); }
                    peak = peak.max(g.run.bullets.len());
                    assert!(g.x.is_finite() && g.y.is_finite() && peak <= 300);
                    assert!(g.run.enemies.iter().all(|e| e.species < CREATURES && e.x.is_finite() && e.y.is_finite()));
                    if g.run.status == RunStatus::Defeat { defeats += 1; break; }
                }
                kills += g.run.kills;
            }
            println!("{} 64 runs, kills {kills}, defeats {defeats}, peak projectiles {peak}", db.species[id].name);
        }
    }
    if std::env::args().nth(1).as_deref() == Some("simulate") {
        let count = std::env::args()
            .nth(2)
            .unwrap_or("1000".into())
            .parse::<u32>()
            .unwrap();
        let mut total_kills = 0u64;
        let mut total_eggs = 0u64;
        let mut total_shards = 0u64;
        let mut total_levels = 0u64;
        let mut starter_kills = [0u64; 3];
        for seed in 0..count {
            let id = seed as usize % 3;
            let mut g = Game {
                map: 1,
                x: 5.0,
                y: 4.0,
                seed,
                ..Default::default()
            };
            g.act(Command::Choose(id));
            g.act(Command::EnterWild);
            for step in 0..160 {
                let ang = step as f32 * 0.14;
                g.tick(0.05, ang.cos(), ang.sin(), step % 55 == 0);
                if g.run.status.is_draft() {
                    g.act(Command::PickUpgrade(step % 3));
                }
                if g.run.resonance >= 100.0 {
                    g.act(Command::Ultimate);
                }
                if g.run.status == RunStatus::Defeat {
                    break;
                }
                assert!(g.x.is_finite() && g.y.is_finite(), "NaN pos seed {seed}");
            }
            total_kills += g.run.kills as u64;
            total_eggs += g.run.collected_eggs.iter().sum::<u32>() as u64;
            total_shards += g.run.earned_shards as u64;
            total_levels += g.run.run_level as u64;
            starter_kills[id] += g.run.kills as u64;
        }
        println!(
            "{count} skirmishes ok: kills={total_kills} (starters {starter_kills:?}), eggs={total_eggs}, shards={total_shards}, levels={total_levels}"
        );
    }
}
