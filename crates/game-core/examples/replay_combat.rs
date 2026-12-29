//! Emit deterministic simulation frames for cross-revision checks. See docs/combat-sources.md.
use game_core::*;
use std::io::{BufWriter, Write};

fn main() {
    let mut out = BufWriter::new(std::io::stdout());
    for case in 0..3 {
        let mut g = Game {
            seed: 77,
            ..Game::default()
        };
        g.act(Command::Choose(0));
        g.enter_wild();
        g.run.active_skills = (case * 6..case * 6 + 6)
            .map(|id| SkillSlot {
                id,
                level: 6,
                cd: 0.,
                phase: 0.,
            })
            .collect();
        g.run.relics = vec![11, 22, 19];
        g.run.resonance = 100.;
        g.spawn_enemy_at(5, g.x + 4., g.y, true, false, true);
        let mut hits = 0;
        let mut damage = 0.;
        for i in 0..600 {
            match g.run.status {
                RunStatus::LevelUp => {
                    g.act(Command::PickUpgrade(0));
                }
                RunStatus::RelicDraft => {
                    g.act(Command::SkipRelic);
                }
                _ => {}
            }
            if i == 8 {
                g.act(Command::Ultimate);
            }
            let a = i as f32 * 0.014;
            g.tick(1. / 30., a.cos(), a.sin(), i % 100 == 0);
            for f in &g.run.fx {
                if f.kind == 9 {
                    hits += 1;
                    damage += f.value;
                }
            }
            let mut state = serde_json::to_value(&g).unwrap();
            for key in ["hazards", "bullets"] {
                for item in state["run"][key].as_array_mut().unwrap() {
                    item.as_object_mut().unwrap().remove("source");
                }
            }
            serde_json::to_writer(&mut out, &(state, &g.run.fx)).unwrap();
            writeln!(out).unwrap();
        }
        eprintln!(
            "case {}: hits {}, damage {}, kills {}, rng {}, levels {:?}, cd {:?}",
            case,
            hits,
            damage,
            g.run.kills,
            g.seed,
            g.run
                .active_skills
                .iter()
                .map(|s| s.level)
                .collect::<Vec<_>>(),
            g.run.active_skills.iter().map(|s| s.cd).collect::<Vec<_>>()
        );
    }
}
