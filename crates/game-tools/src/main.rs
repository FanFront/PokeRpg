use game_core::*;
fn main() {
    let db = data();
    assert_eq!(db.species.len(), 6);
    assert_eq!(db.items.len(), 6);
    assert_eq!(db.quests.len(), 7);
    assert_eq!(db.chart.len(), db.types.len());
    for row in &db.chart {
        assert_eq!(row.len(), db.types.len())
    }
    for m in &db.moves {
        assert!(m.1 < db.types.len() && m.3 <= 100 && m.4 > 0)
    }
    for s in &db.species {
        assert!(s.kind < db.types.len() && s.moves.iter().all(|&k| k < db.moves.len()))
    }
    for m in &db.maps {
        for r in &m.rows {
            assert_eq!(r.len(), m.rows[0].len(), "{}: {r}", m.name);
            assert!(r.chars().all(|c| "#T~BHWLMNPRDsig.=".contains(c)))
        }
        for &[x, y, i, a, b] in &m.ports {
            assert!("DL=".contains(m.tile(x, y)) && "=.".contains(db.maps[i].tile(a, b)))
        }
    }
    println!(
        "Verified {} maps, {} spirits, {} moves",
        db.maps.len(),
        db.species.len(),
        db.moves.len()
    );
    if std::env::args().nth(1).as_deref() == Some("simulate") {
        let count = std::env::args()
            .nth(2)
            .unwrap_or("1000".into())
            .parse::<u32>()
            .unwrap();
        let mut wins = [0; 3];
        let mut turns = 0;
        for seed in 0..count {
            let id = seed as usize % 3;
            let mut g = Game {
                map: 1,
                x: 5,
                y: 4,
                seed,
                ..Default::default()
            };
            g.act(Command::Choose(id));
            g.map = 2;
            g.encounter(3 + seed as usize / 3 % 3, 3, false);
            for turn in 0..100 {
                turns += 1;
                g.act(Command::Move(turn % 2));
                if g.foe.is_none() {
                    wins[id] += (g.map == 2) as u32;
                    break;
                }
            }
            assert!(g.foe.is_none(), "timeout seed {seed}")
        }
        println!("{count} completed, {turns} turns, starter wins {wins:?}")
    }
}
