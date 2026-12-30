use super::*;

fn field(ids: &[usize]) -> Game {
    let mut g = Game::default();
    g.act(Command::Choose(0));
    for &id in ids {
        g.meta.roster[id].unlocked = true;
        g.meta.roster[id].stars = 1;
    }
    g.meta.squad = ids.to_vec();
    g.enter_wild();
    g.run.enemies.clear();
    g.run.assist_charge = [100.; 6];
    g
}
fn shot(g: &mut Game, enemy: bool) {
    g.run.bullets.push(Bullet {
        enemy,
        x: g.x,
        y: g.y,
        ..Default::default()
    });
}
fn spawn(g: &mut Game, d: f32, boss: bool) {
    g.spawn_enemy_at(0, g.x + d, g.y, false, false, boss);
    let e = g.run.enemies.last_mut().unwrap();
    e.hp = 10000.;
    e.max_hp = e.hp;
}
#[test]
fn reverse_and_caps() {
    for (shots, hp, gain) in [
        (0, 0., 0.),
        (1, 0., 2.),
        (6, 0., 10.),
        (6, 79., 1.),
        (1, 80., 0.),
    ] {
        let mut g = field(&[9, 3]);
        g.run.shield_hp = hp;
        for _ in 0..shots {
            shot(&mut g, true)
        }
        shot(&mut g, false);
        let save = g.save();
        let preview = g.tactic_preview().unwrap();
        assert_eq!(preview.amount, gain);
        assert_eq!(save, g.save());
        g.switch_spirit(1);
        assert_eq!(g.run.shield_hp, hp + gain);
        assert_eq!(g.run.bullets.len(), 1);
        assert_eq!(g.run.tactics.gains[1], gain);
        assert_eq!(g.run.tactics.cooldown > 0., gain > 0.);
        g.run.switch_cd = 0.;
        g.run.tactics.cooldown = 0.;
        for d in [3., 1., 1.] {
            spawn(&mut g, d, true);
            g.run.enemies.last_mut().unwrap().shield = 3;
            g.run.enemies.last_mut().unwrap().weak_mask = 0;
        }
        g.switch_spirit(0);
        assert_eq!(g.run.tactics.gains[2], 1.);
        assert_eq!(g.run.enemies[1].break_t, 4.);
        assert_eq!(
            g.run
                .fx
                .iter()
                .filter(|x| x.kind == 10 && x.value == 9.)
                .count(),
            1
        );
    }
    let mut g = field(&[4, 1]);
    spawn(&mut g, 1., true);
    g.run.enemies[0].shield = 2;
    g.switch_spirit(1);
    assert_eq!(g.run.tactics.cooldown, 0.);
}
#[test]
fn crowd_boundary() {
    for n in [4, 5] {
        let mut g = field(&[8, 1]);
        for i in 0..n {
            spawn(&mut g, 1., i == 1)
        }
        g.run.enemies[2].elite = true;
        g.run.enemies[3].treasure = true;
        let mut base = g.clone();
        base.run.tactics.disabled = true;
        base.switch_spirit(1);
        g.switch_spirit(1);
        for i in 0..n {
            let delta = base.run.enemies[i].hp - g.run.enemies[i].hp;
            assert_eq!(delta > 0., n == 5 && (i == 0 || i == 4));
        }
        assert_eq!(g.run.tactics.gains[0], if n == 5 { 2. } else { 0. });
    }
}
#[test]
fn relief_and_lifecycle() {
    for hp in [0, 50, 51] {
        let mut g = field(&[7, 2]);
        let original = g.team[0].max;
        g.team[0].max = 101;
        g.team[0].hp = hp;
        let next = g.team[1].hp;
        g.switch_spirit(1);
        assert_eq!(g.team[1].hp, next);
        assert_eq!(g.team[0].hp, if hp == 50 { 58 } else { hp });
        if hp != 50 {
            continue;
        }
        g.team[0].max = original;
        g.team[0].hp = original.min(58);
        g.run.status = RunStatus::LevelUp;
        g.tick(0.05, 0., 0., false);
        let mut g = Game::load(&g.save()).unwrap();
        g.act(Command::SetAutoCast(true));
        g.act(Command::SetAutoCast(false));
        g.run.status = RunStatus::Victory;
        g.act(Command::ContinueEndless);
        assert_eq!(g.run.tactics.cooldown, 6.);
        g.team[1].hp = 1;
        g.run.switch_cd = 0.;
        shot(&mut g, true);
        g.switch_spirit(0);
        assert_eq!(g.team[1].hp, 1);
        assert!(g.run.bullets.is_empty());
        assert_eq!(g.run.assist_charge[0], 0.);
        g.tick(0.05, 0., 0., false);
        assert!(g.run.tactics.cooldown < 6.);
        g.act(Command::RestartRun);
        assert_eq!(g.run.tactics, Record::default());
    }
}
#[test]
fn ineligible() {
    let mut g = field(&[1, 2]);
    shot(&mut g, true);
    g.switch_spirit(0);
    g.team[1].hp = 0;
    g.switch_spirit(1);
    g.team[1].hp = 10;
    g.run.switch_cd = 1.;
    g.switch_spirit(1);
    g.run.switch_cd = 0.;
    assert_eq!(g.active, 0);
    g.run.assist_charge[1] = 99.;
    g.switch_spirit(1);
    assert_eq!(g.run.bullets.len(), 1);
    g.map = 0;
    g.switch_spirit(0);
    assert_eq!(g.run.tactics, Record::default());
    assert!(field(&[0]).tactic_preview().is_none());
    let mut g = field(&[1, 3]);
    shot(&mut g, true);
    g.run.invuln = 0.;
    g.damage_player(9999.);
    assert_eq!(g.active, 1);
    assert_eq!(g.run.tactics, Record::default());
}
#[test]
fn auto_wait_once_and_cancel() {
    let mut g = field(&[0, 1]);
    for _ in 0..4 {
        spawn(&mut g, 2., false)
    }
    let tick = |g: &mut Game| g.tick_auto_cast(0.05, false, &mut vec![]);
    tick(&mut g);
    assert_eq!(g.active, 0);
    assert!(g.run.assist_wait.is_some());
    let mut replay = Game::load(&g.save()).unwrap();
    for _ in 0..11 {
        tick(&mut replay);
        assert_eq!(replay.active, 0);
    }
    tick(&mut replay);
    assert_eq!(replay.active, 1);
    assert_eq!(replay.run.tactics.cooldown, 0.);
    for mode in 0..6 {
        let mut h = g.clone();
        match mode {
            0 => spawn(&mut h, 1., false),
            1 => h.team[0].hp = h.team[0].max / 2,
            2 => {
                h.act(Command::Switch(1));
            }
            3 => {
                h.run.resonance = 100.;
                h.act(Command::Ultimate);
                assert!(h.run.resonance < 100.);
            }
            4 => h.tick_auto_cast(0.05, true, &mut vec![]),
            _ => {
                h.team[1].hp = 0;
                tick(&mut h);
                assert!(h.run.assist_wait.is_none());
                assert_eq!(h.active, 0);
                continue;
            }
        }
        tick(&mut h);
        assert_eq!(h.active, 1);
        assert_eq!(h.run.tactics.counts[0], (mode == 0) as u32);
    }
}
#[test]
fn approaching_shots_only() {
    for (distance, vx, wait) in [
        (4.1, -1., false),
        (4.5, 1., false),
        (5.3, -1., false),
        (4.5, -1., true),
    ] {
        let mut g = field(&[1, 0]);
        spawn(&mut g, 2., false);
        shot(&mut g, true);
        g.run.bullets[0].x += distance;
        g.run.bullets[0].vx = vx;
        g.tick_auto_cast(0.05, false, &mut vec![]);
        assert_eq!(g.active == 0, wait);
        if wait {
            g.run.bullets[0].x = g.x + 4.;
            g.tick_auto_cast(0.05, false, &mut vec![]);
            assert_eq!(g.run.tactics.gains[1], 2.);
        }
    }
}

#[test]
#[ignore = "long paired simulation"]
fn relay_balance() {
    println!("team,tier,seed,mode,status,seconds,assists,first_break,breakout,escort,breach,relief,hits,shield,shred,hp");
    for (name, ids) in [
        ("solo", &[0][..]),
        ("duo", &[0, 1]),
        ("storm", &[3, 4, 1]),
        ("leaf", &[2, 7, 0]),
    ] {
        for tier in [0, 2] {
            for seed in 0..20 {
                for mode in 0..3 {
                    let mut g = field(ids);
                    for &id in ids {
                        g.meta.roster[id].evo = 1;
                        g.meta.roster[id].stars = 2;
                    }
                    g.meta.threat_unlocked = 2;
                    g.meta.selected_threat = tier;
                    g.seed = seed;
                    g.enter_wild();
                    g.auto_cast = true;
                    g.run.tactics.disabled = mode == 0;
                    g.run.tactics.immediate = mode == 1;
                    let mut assists = 0;
                    let mut first = None;
                    for step in 0..12001 {
                        let a = step as f32 * 0.045;
                        let events = g.tick(0.05, a.cos(), a.sin(), step % 55 == 0);
                        if events.iter().any(|e| e.starts_with("Assist Burst")) {
                            assists += 1;
                        }
                        if first.is_none() && g.run.fx.iter().any(|e| e.kind == 10 && e.value == 9.)
                        {
                            first = Some(g.run.elapsed);
                        }
                        if matches!(g.run.status, RunStatus::LevelUp | RunStatus::RelicDraft) {
                            g.act(Command::PickUpgrade(0));
                        }
                        if matches!(g.run.status, RunStatus::Victory | RunStatus::Defeat)
                            || g.run.elapsed >= 600.
                        {
                            break;
                        }
                    }
                    let [a, b, c, d] = g.run.tactics.counts;
                    let [h, s, r, p] = g.run.tactics.gains;
                    println!("{name},{},{seed},{mode},{:?},{:.2},{assists},{},{a},{b},{c},{d},{h},{s},{r},{p}",tier+1,g.run.status,g.run.elapsed,first.map(|x|format!("{x:.2}")).unwrap_or_default());
                }
            }
        }
    }
}

#[test]
fn invulnerable_targets_do_not_spend_cooldown() {
    let mut g = field(&[0, 1]);
    for _ in 0..5 {
        spawn(&mut g, 1., false);
        let e = g.run.enemies.last_mut().unwrap();
        e.species = MOLE;
        e.state = EnemyState::Windup;
    }
    assert_eq!(g.tactic_preview().unwrap().reason, "ordinary");
    g.switch_spirit(1);
    assert_eq!(g.run.tactics, Record::default());
}
