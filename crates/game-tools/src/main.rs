use game_core::*;

fn main() {
    let db = data();
    assert_eq!(db.species.len(), 6);
    assert_eq!(db.active_skills.len(), 8);
    assert_eq!(db.passive_skills.len(), 8);
    assert_eq!(db.quests.len(), 7);
    assert_eq!(db.chart.len(), db.types.len());
    for row in &db.chart {
        assert_eq!(row.len(), db.types.len());
    }
    for s in &db.species {
        assert!(s.kind < db.types.len());
        assert!(s.moves.iter().all(|&k| k < db.moves.len()));
    }
    for a in &db.active_skills {
        assert!(a.kind < db.types.len() && a.power > 0.0);
    }
    for m in &db.maps {
        for r in &m.rows {
            assert_eq!(r.len(), m.rows[0].len(), "{}: {r}", m.name);
            assert!(r.chars().all(|c| "#T~BHWLMNPRDsig.=".contains(c)));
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
        "Verified {} maps, {} spirits, {} active skills, {} passive skills",
        db.maps.len(),
        db.species.len(),
        db.active_skills.len(),
        db.passive_skills.len()
    );

    if std::env::args().nth(1).as_deref() == Some("simulate") {
        let count = std::env::args()
            .nth(2)
            .unwrap_or("1000".into())
            .parse::<u32>()
            .unwrap();
        let mut total_kills = 0u64;
        let mut total_eggs = 0u64;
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
                let mx = ang.cos();
                let my = ang.sin();
                g.tick(0.05, mx, my, step % 55 == 0);
                if g.run.status == RunStatus::LevelUp {
                    g.act(Command::PickUpgrade(step % 3));
                }
                if g.run.status == RunStatus::Defeat {
                    break;
                }
                assert!(g.x.is_finite() && g.y.is_finite(), "NaN pos seed {seed}");
            }
            total_kills += g.run.kills as u64;
            total_eggs += g.eggs_hatched as u64;
            total_levels += g.run.run_level as u64;
            starter_kills[id] += g.run.kills as u64;
        }
        // Longer sanity checks verifying wave scaling, boss spawn, hatching and switching
        for id in 0..3 {
            let mut g = Game {
                seed: 9000 + id as u32,
                ..Default::default()
            };
            g.act(Command::Choose(id));
            g.act(Command::EnterWild);
            for step in 0..3000 {
                let ang = step as f32 * 0.06;
                g.tick(0.05, ang.cos(), ang.sin(), step % 60 == 0);
                if g.run.status == RunStatus::LevelUp {
                    g.act(Command::PickUpgrade(step % 3));
                }
                if g.team.len() > 1 && step % 200 == 0 {
                    g.act(Command::CycleSpirit);
                }
                if g.run.status == RunStatus::Victory {
                    g.act(Command::ContinueEndless);
                }
                if g.run.status == RunStatus::Defeat {
                    break;
                }
                assert!(g.x.is_finite() && g.y.is_finite());
            }
        }
        println!(
            "{count} skirmishes ok: kills={total_kills} (starters {starter_kills:?}), eggs={total_eggs}, levels={total_levels}"
        );
    }
}
