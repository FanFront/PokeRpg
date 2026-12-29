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
            schema_version: 2,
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
        match env.schema_version {
            1 if v.is_object() => v["resonance"] = 0.into(),
            2 => (),
            _ => return None,
        }
        let g: Game = serde_json::from_value(v).ok()?;
        let db = data();
        if !"g.s=".contains(db.maps.get(g.map)?.tile(g.x, g.y))
            || g.face > 3
            || g.minutes >= 1440
            || g.resonance > 3
            || g.serial > 100000000
            || g.bag.iter().any(|&n| n > 1000000)
            || ((g.map == 2 || g.foe.is_some()) && g.team.is_empty())
            || g.team.first().is_some_and(|m| m.hp <= 0)
            || g.foe.as_ref().is_some_and(|m| m.hp <= 0)
        {
            return None;
        }
        for m in g.team.iter().chain(g.foe.iter()) {
            if m.id >= db.species.len()
                || !(1..=99).contains(&m.level)
                || m.max != db.species[m.id].stats[0] + 3 * m.level
                || !(0..=m.max).contains(&m.hp)
                || !(0..=1000000).contains(&m.xp)
                || !(1..=4).contains(&m.skills.len())
                || m.skills.len() != m.pp.len()
            {
                return None;
            }
            for (&k, &pp) in m.skills.iter().zip(&m.pp) {
                if !(0..=db.moves.get(k)?.4).contains(&pp) {
                    return None;
                }
            }
        }
        Some(g)
    }
}
#[test]
fn migrate() {
    let g = Game::default();
    let mut v = serde_json::to_value(&g).unwrap();
    v.as_object_mut().unwrap().remove("resonance");
    let payload = v.to_string();
    let e = Envelope {
        schema_version: 1,
        checksum: checksum(&payload),
        payload,
    };
    assert_eq!(Game::load(&serde_json::to_string(&e).unwrap()), Some(g))
}
