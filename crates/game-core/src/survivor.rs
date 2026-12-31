use super::*;

const MINI_TIMES: [f32; 2] = [150.0, 330.0];
const REGION_TIME: f32 = 480.0;

pub(crate) fn default_one_f32() -> f32 {
    1.0
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct RunReport {
    pub cores: [u32; PARTNERS],
    pub practice: Option<[u32; PARTNERS]>,
    pub first_crest: bool,
    pub unlocked: Option<u8>,
    #[serde(default)]
    pub recap: Option<DamageRecap>,
    #[serde(default)]
    pub extracted: bool,
    #[serde(default = "default_one_f32")]
    pub extraction_mult: f32,
    #[serde(default)]
    pub extraction_bonus_shards: u32,
    #[serde(default)]
    pub awakenings: Vec<(usize, u8, u8)>,
    #[serde(default)]
    pub keystone: Option<(usize, bool)>,
}
mod roster;
mod moves;
mod preview;
pub use moves::MoveSource;
mod horde;
mod director;
mod poi;
mod recap;
mod awaken;
mod keystone;
mod biome;
mod capture;
mod apex;
pub use poi::*;
pub use recap::*;
pub use awaken::*;
pub use biome::*;
pub use capture::*;
pub use apex::*;
use roster::*;
use std::f32::consts::TAU;

#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Default)]
#[cfg_attr(target_arch = "wasm32", derive(tsify_next::Tsify))]
pub enum RunStatus {
    #[default]
    Exploring,
    Fighting,
    LevelUp,
    RelicDraft,
    AwakenDraft,
    KeystoneDraft,
    ShrineDraft,
    RouteDraft,
    Victory,
    Defeat,
}

impl RunStatus {
    pub fn is_draft(self) -> bool {
        matches!(
            self,
            Self::LevelUp
                | Self::RelicDraft
                | Self::AwakenDraft
                | Self::KeystoneDraft
                | Self::ShrineDraft
                | Self::RouteDraft
        )
    }
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct SkillSlot {
    pub id: usize,
    pub level: u8,
    pub cd: f32,
    pub phase: f32,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct PassiveSlot {
    pub id: usize,
    pub level: u8,
}

#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub enum UpgradeKind {
    Active,
    Passive,
    EvolveActive,
    HealBonus,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct UpgradeChoice {
    pub kind: UpgradeKind,
    pub id: usize,
    pub next_level: u8,
}

#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq, Default)]
pub enum EnemyState {
    #[default]
    Chase,
    Windup,
    Charge,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct Enemy {
    pub uid: u32,
    pub species: usize,
    pub x: f32,
    pub y: f32,
    pub vx: f32,
    pub vy: f32,
    pub hp: f32,
    pub max_hp: f32,
    pub elite: bool,
    pub mini_boss: bool,
    pub boss: bool,
    pub enraged: bool,
    pub affix: u8,
    #[serde(default)]
    pub second_affix: u8,
    #[serde(default)]
    pub affix_cd: f32,
    #[serde(default)]
    pub ward_t: f32,
    pub state: EnemyState,
    pub state_t: f32,
    pub attack_cd: f32,
    pub touch_cd: f32,
    pub orbit_cd: f32,
    pub hit_flash: f32,
    pub slow_t: f32,
    pub burn_t: f32,
    pub poison_t: f32,
    pub wet_t: f32,
    pub shock_t: f32,
    pub chill_t: f32,
    pub chill_stacks: u8,
    pub freeze_t: f32,
    pub reaction_cd: f32,
    pub dot_cd: f32,
    pub face: f32,
    pub aim_x: f32,
    pub aim_y: f32,
    pub boss_phase: u8,
    pub spiral_angle: f32,
    pub burst_left: u8,
    pub burst_cd: f32,
    #[serde(default)]
    pub shield: u8,
    #[serde(default)]
    pub shield_max: u8,
    #[serde(default)]
    pub weak_mask: u8,
    #[serde(default)]
    pub break_t: f32,
    #[serde(default)]
    pub shield_icd: f32,
    #[serde(default)]
    pub treasure: bool,
    #[serde(default)]
    pub roaming: bool,
    #[serde(default)]
    pub shiny: bool,
    #[serde(default)]
    pub nature: u8,
    #[serde(default)]
    pub apex_lord: Option<u8>,
    #[serde(default)]
    pub apex_p2: bool,
    #[serde(default)]
    pub molten_armor: bool,
    #[serde(default)]
    pub channel_t: f32,
    #[serde(default)]
    pub channel_kind: u8,
    #[serde(default)]
    pub vuln_t: f32,
    #[serde(default)]
    pub mark_t: f32,
    #[serde(default)]
    pub fragment: bool,
    #[serde(default)]
    pub swarm: bool,
    #[serde(default)]
    pub bounty: bool,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Default)]
pub struct Bullet {
    #[serde(default)]
    pub source: MoveSource,
    pub uid: u32,
    pub enemy: bool,
    pub style: u8,
    pub element: usize,
    pub x: f32,
    pub y: f32,
    pub vx: f32,
    pub vy: f32,
    pub radius: f32,
    pub damage: f32,
    pub pierce: u8,
    pub age: f32,
    pub max_age: f32,
    pub boomerang: bool,
    pub hit_uids: Vec<u32>,
    pub chill: bool,
    pub burn: bool,
    pub poison: bool,
    pub knockback: f32,
    pub splash: f32,
    pub grazed: bool,
    #[serde(default)]
    pub homing: bool,
    #[serde(default)]
    pub accel: f32,
    #[serde(default)]
    pub curve: f32,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Default)]
pub struct Hazard {
    #[serde(default)]
    pub source: MoveSource,
    /// 0=SporePool, 1=StarfallWarn, 2=EnemySlamWarn, 3=EnemyDashLine, 4=TideNova,
    /// 5=VenomVortex, 6=EnemyBeamTelegraph, 7=VoltTurret, 8=EnemyMortarWarn
    pub kind: u8,
    pub element: usize,
    pub x: f32,
    pub y: f32,
    pub x2: f32,
    pub y2: f32,
    pub radius: f32,
    pub damage: f32,
    pub age: f32,
    pub duration: f32,
    pub tick_cd: f32,
    pub triggered: bool,
    pub clear_bullets: bool,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct DropItem {
    pub uid: u32,
    /// 0=XP, 1=Egg, 2=Berry, 3=Magnet
    pub kind: u8,
    pub value: u32,
    pub x: f32,
    pub y: f32,
    pub age: f32,
    pub tier: u8,
    pub magnet: bool,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq, Default)]
pub struct FxEvent {
    /// 0=HitSparks, 1=Lightning, 2=SlashArc, 3=Explosion, 4=NovaRing,
    /// 5=EggPickup, 6=SpiritSwap, 7=LevelUp, 8=PickupSparkle, 9=DamageNumber,
    /// 10=Reaction/Graze/Dash/Ult Callout, 11=Beam, 12=CrescentSlash, 13=BossShockwave, 14=EnemyDeath
    pub kind: u8,
    pub element: usize,
    pub x: f32,
    pub y: f32,
    pub x2: f32,
    pub y2: f32,
    pub radius: f32,
    pub value: f32,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct SurvivorRun {
    pub status: RunStatus,
    pub elapsed: f32,
    pub wave: u32,
    pub kills: u32,
    pub run_level: u32,
    pub run_xp: u32,
    pub bonus_dmg: f32,
    pub active_skills: Vec<SkillSlot>,
    pub passive_skills: Vec<PassiveSlot>,
    pub level_choices: Vec<UpgradeChoice>,
    pub basic_cd: f32,
    #[serde(default)]
    pub basic_count: u32,
    #[serde(default)]
    pub shift: Shift,
    #[serde(default)]
    pub pressure: f32,
    #[serde(default)]
    pub cast_pulse: f32,
    pub dash_cd: f32,
    pub dash_t: f32,
    pub dash_dx: f32,
    pub dash_dy: f32,
    pub switch_cd: f32,
    pub invuln: f32,
    pub hit_flash: f32,
    pub moving: bool,
    pub spawn_cd: f32,
    pub elite_cd: f32,
    #[serde(default)]
    pub boss_lineup: Option<[usize; 3]>,
    #[serde(default)]
    pub starfall_cd: f32,
    pub next_boss_time: f32,
    pub boss_kills: u32,
    pub mini_boss_spawned: bool,
    pub resonance: f32,
    pub haste_t: f32,
    pub tag_buff_t: f32,
    pub tag_cd: f32,
    pub graze_cd: f32,
    pub perfect_dash_cd: f32,
    pub graze_count: u32,
    pub rerolls_left: u8,
    pub revives_left: u8,
    pub shield_hp: f32,
    pub earned_shards: u32,
    #[serde(default)]
    pub shard_fraction: f32,
    pub collected_eggs: [u32; PARTNERS],
    pub earned_cores: [u32; PARTNERS],
    #[serde(default)]
    pub earned_practice: Option<[u32; PARTNERS]>,
    #[serde(default)]
    pub first_crest: bool,
    #[serde(default)]
    pub new_threat: Option<u8>,
    pub threat_tier: u8,
    pub dmg_acc: f32,
    pub regen_acc: f32,
    #[serde(default)]
    pub bench_regen_acc: [f32; 6],
    #[serde(default)]
    pub assist_charge: [f32; 6],
    #[serde(default)]
    pub relics: Vec<usize>,
    #[serde(default)]
    pub relic_choices: Vec<usize>,
    #[serde(default)]
    pub ult_cdr_t: f32,
    #[serde(default)]
    pub move_ramp: f32,
    #[serde(default)]
    pub bulwark_cd: f32,
    #[serde(default)]
    pub skill_cast_count: u32,
    #[serde(default)]
    pub event_cd: f32,
    #[serde(default)]
    pub shrine_active: bool,
    #[serde(default)]
    pub shrine_x: f32,
    #[serde(default)]
    pub shrine_y: f32,
    #[serde(default)]
    pub shrine_prog: f32,
    #[serde(default)]
    pub shrine_elem: usize,
    #[serde(default)]
    pub phenomenon: u8,
    #[serde(default)]
    pub phenomenon_t: f32,
    #[serde(default)]
    pub mini_boss_count: u8,
    #[serde(default)]
    pub relic_tier: u8,
    #[serde(default)]
    pub aegis_weave_cd: f32,
    #[serde(default)]
    pub hollow_cd: f32,
    #[serde(default)]
    pub tempo_crit_t: f32,
    #[serde(default)]
    pub relay_atk_t: f32,
    #[serde(default)]
    pub break_crit_icd: f32,
    #[serde(default)]
    pub graze_proc: u32,
    #[serde(default)]
    pub crystal_orbs: u8,
    #[serde(default)]
    pub crystal_phase: f32,
    #[serde(default)]
    pub crystal_max_orbs: u8,
    #[serde(default)]
    pub crystal_regen_cd: f32,
    #[serde(default)]
    pub endless: bool,
    #[serde(default)]
    pub extraction: Option<ExtractionBeacon>,
    #[serde(default)]
    pub endless_start_shards: u32,
    #[serde(default = "default_one_f32")]
    pub extraction_mult: f32,
    #[serde(default)]
    pub extraction_cd: f32,
    #[serde(default)]
    pub extracted: bool,
    #[serde(default)]
    pub extraction_bonus_shards: u32,
    #[serde(default)]
    pub auto_assist_cd: f32,
    #[serde(default)]
    pub terrain: TerrainState,
    #[serde(default)]
    pub poi: Option<ActivePoi>,
    #[serde(default)]
    pub obelisk_surge_t: f32,
    #[serde(default)]
    pub banishes_left: u8,
    #[serde(default)]
    pub banished_actives: u32,
    #[serde(default)]
    pub banished_passives: u32,
    #[serde(default)]
    pub damage_recap: DamageAccumulator,
    #[serde(default)]
    pub awakenings: [u8; PARTNERS],
    #[serde(default)]
    pub awaken_tiers: [u8; PARTNERS],
    #[serde(default)]
    pub keystone: Option<u8>,
    #[serde(default)]
    pub keystone_overloaded: bool,
    #[serde(default)]
    pub milestone_drafts_mask: u32,
    #[serde(default)]
    pub pending_drafts: Vec<PendingDraft>,
    #[serde(default)]
    pub awaken_choices: Vec<AwakenOffer>,
    #[serde(default)]
    pub keystone_choices: Vec<usize>,
    #[serde(default)]
    pub shrine_choices: Vec<ShrineOffer>,
    #[serde(default)]
    pub act: u8,
    #[serde(default)]
    pub visited_biomes: u8,
    #[serde(default)]
    pub route_modifier: Option<u8>,
    #[serde(default)]
    pub route_choices: Vec<RouteOffer>,
    #[serde(default)]
    pub contraptions: Vec<BiomeContraption>,
    #[serde(default)]
    pub biome_hazard_cd: f32,
    #[serde(default)]
    pub context_cd: f32,
    #[serde(default)]
    pub roaming_cd: f32,
    #[serde(default)]
    pub bond_companions: Vec<BondCompanion>,
    #[serde(default)]
    pub captured_count: u32,
    #[serde(default)]
    pub camp_shards_spent: u32,
    #[serde(default)]
    pub camp_buys_left: u8,
    #[serde(default)]
    pub camp_offers: Vec<CampOffer>,
    #[serde(default)]
    pub mini_boss_kills: u32,
    #[serde(default)]
    pub earned_sigils: [u32; BIOME_COUNT],
    #[serde(default)]
    pub on_field_t: f32,
    #[serde(default)]
    pub frenzy_trial_t: f32,
    #[serde(default)]
    pub aegis_wave_icd: f32,
    #[serde(default)]
    pub aegis_overload_icd: f32,
    #[serde(default)]
    pub relay_echo_sp: Option<usize>,
    #[serde(default)]
    pub relay_echo_t: f32,
    #[serde(default)]
    pub relay_echo_cd: f32,
    #[serde(default)]
    pub relay_echo_x: f32,
    #[serde(default)]
    pub relay_echo_y: f32,
    #[serde(default)]
    pub echo_casts: Vec<(usize, u8, f32, f32)>,
    #[serde(default)]
    pub awaken_tick_cd: f32,
    #[serde(default)]
    pub enemies: Vec<Enemy>,
    #[serde(default)]
    pub bullets: Vec<Bullet>,
    #[serde(default)]
    pub hazards: Vec<Hazard>,
    #[serde(default)]
    pub drops: Vec<DropItem>,
    #[serde(skip)]
    pub fx: Vec<FxEvent>,
    #[serde(skip)]
    pub moves: Vec<[f32; 16]>,
    #[serde(skip)]
    visual_serial: u32,
    #[serde(skip)]
    pub last_portal_prompt: f32,
}

impl Default for SurvivorRun {
    fn default() -> Self {
        Self {
            status: RunStatus::Exploring,
            elapsed: 0.0,
            wave: 1,
            kills: 0,
            run_level: 1,
            run_xp: 0,
            bonus_dmg: 0.0,
            active_skills: vec![],
            passive_skills: vec![],
            level_choices: vec![],
            basic_cd: 0.2,
            basic_count: 0,
            shift: Shift::default(),
            pressure: 0.0,
            cast_pulse: 0.0,
            dash_cd: 0.0,
            dash_t: 0.0,
            dash_dx: 1.0,
            dash_dy: 0.0,
            switch_cd: 0.0,
            invuln: 0.0,
            hit_flash: 0.0,
            moving: false,
            spawn_cd: 0.6,
            elite_cd: 38.0,
            boss_lineup: None,
            starfall_cd: 0.0,
            next_boss_time: REGION_TIME,
            boss_kills: 0,
            mini_boss_spawned: false,
            resonance: 0.0,
            haste_t: 0.0,
            tag_buff_t: 0.0,
            tag_cd: 0.0,
            graze_cd: 0.0,
            perfect_dash_cd: 0.0,
            graze_count: 0,
            rerolls_left: 0,
            revives_left: 0,
            shield_hp: 0.0,
            earned_shards: 0,
            shard_fraction: 0.0,
            collected_eggs: [0; PARTNERS],
            earned_cores: [0; PARTNERS],
            earned_practice: Some([0; PARTNERS]),
            first_crest: false,
            new_threat: None,
            threat_tier: 0,
            dmg_acc: 0.0,
            regen_acc: 0.0,
            bench_regen_acc: [0.0; 6],
            assist_charge: [0.0; 6],
            endless: false,
            extraction: None,
            endless_start_shards: 0,
            extraction_mult: 1.0,
            extraction_cd: 0.0,
            extracted: false,
            extraction_bonus_shards: 0,
            auto_assist_cd: 0.0,
            terrain: TerrainState::default(),
            poi: None,
            obelisk_surge_t: 0.0,
            banishes_left: 0,
            banished_actives: 0,
            banished_passives: 0,
            damage_recap: DamageAccumulator::default(),
            awakenings: [0; PARTNERS],
            awaken_tiers: [0; PARTNERS],
            keystone: None,
            keystone_overloaded: false,
            milestone_drafts_mask: 0,
            pending_drafts: vec![],
            awaken_choices: vec![],
            keystone_choices: vec![],
            shrine_choices: vec![],
            act: 0,
            visited_biomes: 1u8 << 2,
            route_modifier: None,
            route_choices: vec![],
            contraptions: vec![],
            biome_hazard_cd: 3.5,
            context_cd: 0.0,
            roaming_cd: 35.0,
            bond_companions: vec![],
            captured_count: 0,
            camp_shards_spent: 0,
            camp_buys_left: 0,
            camp_offers: vec![],
            mini_boss_kills: 0,
            earned_sigils: [0; BIOME_COUNT],
            on_field_t: 0.0,
            frenzy_trial_t: 0.0,
            aegis_wave_icd: 0.0,
            aegis_overload_icd: 0.0,
            relay_echo_sp: None,
            relay_echo_t: 0.0,
            relay_echo_cd: 0.0,
            relay_echo_x: 0.0,
            relay_echo_y: 0.0,
            echo_casts: vec![],
            awaken_tick_cd: 0.0,
            relics: vec![],
            relic_choices: vec![],
            ult_cdr_t: 0.0,
            move_ramp: 0.0,
            bulwark_cd: 12.0,
            skill_cast_count: 0,
            event_cd: 35.0,
            shrine_active: false,
            shrine_x: 0.0,
            shrine_y: 0.0,
            shrine_prog: 0.0,
            shrine_elem: 0,
            phenomenon: 0,
            phenomenon_t: 0.0,
            mini_boss_count: 0,
            relic_tier: 0,
            aegis_weave_cd: 14.0,
            hollow_cd: 10.0,
            tempo_crit_t: 0.0,
            relay_atk_t: 0.0,
            break_crit_icd: 0.0,
            graze_proc: 0,
            crystal_orbs: 0,
            crystal_phase: 0.0,
            crystal_max_orbs: 0,
            crystal_regen_cd: 0.0,
            enemies: vec![],
            bullets: vec![],
            hazards: vec![],
            drops: vec![],
            fx: vec![],
            moves: vec![],
            visual_serial: 0,
            last_portal_prompt: 0.0,
        }
    }
}

#[derive(Clone, Debug)]
pub struct Stats {
    pub dmg_mult: f32,
    pub move_speed: f32,
    pub cdr: f32,
    pub max_hp_mult: f32,
    pub hp_regen: f32,
    pub pickup_radius: f32,
    pub xp_mult: f32,
    pub area_mult: f32,
    pub extra_proj: i32,
    pub crit_chance: f32,
    pub crit_mult: f32,
    pub egg_bonus: f32,
    pub shard_mult: f32,
    pub dmg_taken_mult: f32,
    pub bench_heal_rate: f32,
    pub dash_cd_max: f32,
    pub reaction_mult: f32,
    pub reaction_aoe_mult: f32,
    pub shatter_mult: f32,
    pub res_mult: f32,
    pub trait_scale: f32,
    pub break_dmg_mult: f32,
    pub dash_pulse_lv: f32,
    pub graze_radius_mult: f32,
    pub graze_res_mult: f32,
    pub heal_mult: f32,
    pub hazard_dur_mult: f32,
    pub hazard_rate_mult: f32,
    pub enemy_bullet_spd_mult: f32,
    pub extra_break_shred: u8,
    pub knockback_mult: f32,
}

#[derive(Serialize, Debug)]
pub struct TeamView {
    pub id: usize,
    pub uid: u32,
    pub level: i32,
    pub hp: i32,
    pub max: i32,
    pub shiny: bool,
    pub stars: u8,
    pub evo: u8,
}

#[derive(Serialize, Debug)]
pub struct ActiveSkillView {
    pub id: usize,
    pub level: u8,
    pub cd_ratio: f32,
}

#[derive(Serialize, Debug)]
pub struct BossView {
    pub species: usize,
    pub hp: f32,
    pub max_hp: f32,
    pub enraged: bool,
    pub shield: u8,
    pub shield_max: u8,
    pub weak_mask: u8,
    pub broken: bool,
    pub mini_boss: bool,
    #[serde(default)]
    pub apex_lord: Option<u8>,
    #[serde(default)]
    pub apex_p2: bool,
    #[serde(default)]
    pub molten_armor: bool,
    #[serde(default)]
    pub channel_t: f32,
    #[serde(default)]
    pub channel_kind: u8,
    #[serde(default)]
    pub vuln_t: f32,
}

#[derive(Serialize, Debug)]
pub struct HudSnapshot {
    pub shift: Shift,
    pub report: Option<RunReport>,
    pub milestones: [f32; 3],
    pub next_target: Option<(&'static str, f32)>,
    pub map: usize,
    pub minutes: u32,
    pub quest: usize,
    pub team: Vec<TeamView>,
    pub active: usize,
    pub seen: [u8; CREATURES],
    pub won: bool,
    pub done: bool,
    pub best_time: f32,
    pub total_kills: u32,
    pub eggs_hatched: u32,
    pub near_npc: Option<char>,
    pub status: RunStatus,
    pub elapsed: f32,
    pub mob_count: usize,
    pub wave: u32,
    pub kills: u32,
    pub run_level: u32,
    pub run_xp: u32,
    pub xp_next: u32,
    pub active_skills: Vec<ActiveSkillView>,
    pub passive_skills: Vec<PassiveSlot>,
    pub level_choices: Vec<UpgradeChoice>,
    pub dash_cd_ratio: f32,
    pub switch_cd_ratio: f32,
    pub resonance: f32,
    pub haste_active: bool,
    pub tag_active: bool,
    pub shield_hp: f32,
    pub rerolls_left: u8,
    pub revives_left: u8,
    pub earned_shards: u32,
    pub collected_eggs_total: u32,
    pub graze_count: u32,
    pub threat_tier: u8,
    pub endless: bool,
    pub boss_kills: u32,
    pub enemy_scale: f32,
    pub auto_cast: bool,
    pub assist_charge: [f32; 6],
    pub relics: Vec<usize>,
    pub relic_choices: Vec<usize>,
    pub relic_tag_counts: [u8; 6],
    pub synergies: Vec<usize>,
    pub phenomenon: u8,
    pub phenomenon_t: f32,
    pub shrine: Option<[f32; 3]>,
    pub treasure_pos: Option<[f32; 2]>,
    #[serde(default)]
    pub poi: Option<PoiView>,
    #[serde(default)]
    pub extraction: Option<ExtractionView>,
    #[serde(default = "default_one_f32")]
    pub extraction_mult: f32,
    #[serde(default)]
    pub extraction_next_cd: f32,
    #[serde(default)]
    pub terrain_buff: TerrainBuffView,
    #[serde(default)]
    pub banishes_left: u8,
    #[serde(default)]
    pub awakenings: [u8; PARTNERS],
    #[serde(default)]
    pub awaken_tiers: [u8; PARTNERS],
    #[serde(default)]
    pub keystone: Option<u8>,
    #[serde(default)]
    pub keystone_overloaded: bool,
    #[serde(default)]
    pub awaken_choices: Vec<AwakenOffer>,
    #[serde(default)]
    pub keystone_choices: Vec<usize>,
    #[serde(default)]
    pub shrine_choices: Vec<ShrineOffer>,
    #[serde(default)]
    pub frenzy_trial_t: f32,
    #[serde(default)]
    pub act: u8,
    #[serde(default)]
    pub route_modifier: Option<u8>,
    #[serde(default)]
    pub route_choices: Vec<RouteOffer>,
    #[serde(default)]
    pub contraptions: Vec<ContraptionView>,
    pub context_prompt: ContextPromptView,
    #[serde(default)]
    pub roaming_pos: Option<[f32; 3]>,
    #[serde(default)]
    pub bond_count: u8,
    #[serde(default)]
    pub captured_count: u32,
    #[serde(default)]
    pub camp_budget: u32,
    #[serde(default)]
    pub camp_buys_left: u8,
    #[serde(default)]
    pub camp_offers: Vec<CampOffer>,
    #[serde(default)]
    pub earned_sigils: [u32; BIOME_COUNT],
    pub boss: Option<BossView>,
    pub meta: MetaSnapshot,
}

#[derive(Clone, Copy, Debug)]
pub(crate) struct EnemyScaling {
    pub hp_scale: f32,
    pub boss_hp: f32,
    pub mini_boss_hp: f32,
    pub dmg_base: f32,
    pub spd_mult: f32,
    pub bullet_spd: f32,
    pub cd_rate: f32,
    pub display_scale: f32,
}

const PLAYER_RADIUS: f32 = 0.32;

pub fn type_mult(atk_kind: usize, def_kind: usize) -> f32 {
    let raw = data()
        .chart
        .get(atk_kind)
        .and_then(|r| r.get(def_kind))
        .copied()
        .unwrap_or(1.0);
    if raw == 0.0 {
        0.5
    } else if raw < 1.0 {
        0.75
    } else if raw > 1.0 {
        1.5
    } else {
        1.0
    }
}

fn is_solid_tile(c: char) -> bool {
    matches!(c, '#' | 'T' | '~' | 'B' | 'H' | 'P' | 'M' | 'N' | 'R' | 'O' | 'U')
}

fn enemy_solid_tile(c: char) -> bool {
    matches!(c, '#' | 'T' | '~' | 'B' | 'H' | 'O' | 'U')
}

fn resolve_tile_collisions(map: &Map, x: &mut f32, y: &mut f32, radius: f32, is_enemy: bool) {
    let min_x = (*x - radius - 0.6).floor() as isize;
    let max_x = (*x + radius + 0.6).ceil() as isize;
    let min_y = (*y - radius - 0.6).floor() as isize;
    let max_y = (*y + radius + 0.6).ceil() as isize;
    for ty in min_y..=max_y {
        for tx in min_x..=max_x {
            let c = map.tile(tx, ty);
            let solid = if is_enemy {
                enemy_solid_tile(c)
            } else {
                is_solid_tile(c)
            };
            if solid {
                let left = tx as f32 - 0.5;
                let right = tx as f32 + 0.5;
                let top = ty as f32 - 0.5;
                let bottom = ty as f32 + 0.5;
                let cx = (*x).clamp(left, right);
                let cy = (*y).clamp(top, bottom);
                let dx = *x - cx;
                let dy = *y - cy;
                let d2 = dx * dx + dy * dy;
                if d2 < radius * radius {
                    if d2 > 1e-6 {
                        let d = d2.sqrt();
                        let push = radius - d;
                        *x += (dx / d) * push;
                        *y += (dy / d) * push;
                    } else {
                        let dl = (*x - left).abs();
                        let dr = (right - *x).abs();
                        let dt = (*y - top).abs();
                        let db = (bottom - *y).abs();
                        let m = dl.min(dr).min(dt.min(db));
                        if m == dl {
                            *x = left - radius;
                        } else if m == dr {
                            *x = right + radius;
                        } else if m == dt {
                            *y = top - radius;
                        } else {
                            *y = bottom + radius;
                        }
                    }
                }
            } else if c == 'i' && !is_enemy {
                let lx = tx as f32;
                let ly = ty as f32;
                let dx = *x - lx;
                let dy = *y - ly;
                let min_d = radius + 0.22;
                let d2 = dx * dx + dy * dy;
                if d2 < min_d * min_d && d2 > 1e-6 {
                    let d = d2.sqrt();
                    let push = min_d - d;
                    *x += (dx / d) * push;
                    *y += (dy / d) * push;
                }
            }
        }
    }
    let w = map.width() as f32;
    let h = map.height() as f32;
    *x = (*x).clamp(0.45, (w - 0.55).max(1.0));
    *y = (*y).clamp(0.45, (h - 1.45).max(1.0));
}

impl Game {
    pub fn xp_next(&self) -> u32 {
        let lvl = self.run.run_level.max(1) - 1;
        30 + lvl * 22 + lvl * lvl * 3
    }

    pub fn relic_count(&self, id: usize) -> usize {
        self.run.relics.iter().filter(|&&r| r == id).count()
    }

    pub fn relic_tag_counts(&self) -> [u8; 6] {
        let mut counts = [0u8; 6];
        let db = data();
        for &rid in &self.run.relics {
            if let Some(def) = db.relics.get(rid) {
                if def.tag < 6 {
                    counts[def.tag] = counts[def.tag].saturating_add(1);
                }
            }
        }
        counts
    }

    pub fn max_shield_cap(&self) -> f32 {
        let base = if self.relic_tag_counts()[2] >= 2 { 105.0 } else { 80.0 };
        let mult = (if self.has_keystone(3) { 2.0 } else { 1.0 })
            * (if self.has_awaken(12, 2) > 0 { 1.5 } else { 1.0 });
        base * mult
    }

    pub(crate) fn add_shield(&mut self, amt: f32) {
        let cap = self.max_shield_cap();
        self.run.shield_hp = (self.run.shield_hp + amt).min(cap);
    }

    pub fn active_synergies(&self) -> Vec<usize> {
        let db = data();
        let mut elem_mask: u8 = 0;
        let mut count = 0u32;
        for m in &self.team {
            let k = db.species[m.id].kind.min(7);
            let bit = 1u8 << k;
            if elem_mask & bit == 0 {
                elem_mask |= bit;
                count += 1;
            }
        }
        let has = |k: usize| (elem_mask & (1u8 << k)) != 0;
        let mut out = Vec::new();
        // 0: Elemental Flux — 3+ distinct elements
        if count >= 3 {
            out.push(0);
        }
        // 1: Blazing Gale — Flame (0) + Wind (5) / Leaf (2)
        if has(0) && (has(5) || has(2)) {
            out.push(1);
        }
        // 2: Storm Surge — Volt (3) + Tide (1) / Frost (6)
        if has(3) && (has(1) || has(6)) {
            out.push(2);
        }
        // 3: Verdant Bastion — Leaf (2) + Tide (1) / Stone (4)
        if has(2) && (has(1) || has(4)) {
            out.push(3);
        }
        // 4: Aurora Sanctum — Light (7) + Frost (6) / Flame (0)
        if has(7) && (has(6) || has(0)) {
            out.push(4);
        }
        // 5: Prismatic Harmony — 5+ distinct elements
        if count >= 5 {
            out.push(5);
        }
        out
    }

    pub fn open_relic_draft(&mut self) {
        self.open_relic_draft_tier(0);
    }

    pub fn open_relic_draft_tier(&mut self, tier: u8) {
        let db = data();
        let total = db.relics.len();
        if total == 0 {
            return;
        }
        self.run.relic_tier = tier;
        let luck = self.meta.upgrades[8] as f32 * 0.15;
        let wave_bonus = (self.run.wave.saturating_sub(1) as f32 * 0.04).min(0.28);
        let quality = 1.0 + director::rules(self.run.threat_tier).relic_bonus;
        let rare_w = (if tier >= 1 { 42.0 } else { 26.0 }) * (1.0 + luck + wave_bonus);
        let leg_w = (if tier >= 1 { 18.0 } else { 8.0 }) * (1.0 + luck * 1.4 + wave_bonus);
        let common_w = if tier >= 1 { 8.0 } else { 52.0 };
        let cursed_w = if self.run.wave >= 2 { 13.0 } else { 8.0 };

        let unowned: Vec<usize> = (0..total).filter(|id| !self.run.relics.contains(id)).collect();
        let mut pool: Vec<usize> = if unowned.len() >= 3 {
            unowned
        } else {
            (0..total).collect()
        };

        let pick_weighted = |seed: &mut u32, items: &mut Vec<usize>, high_only: bool, allow_cursed: bool| -> Option<usize> {
            let mut weights = Vec::with_capacity(items.len());
            let mut total_w = 0.0f32;
            for &rid in items.iter() {
                let r = db.relics[rid].rarity.as_str();
                let w = match r {
                    "legendary" => leg_w * quality * quality,
                    "rare" => rare_w * quality,
                    "cursed" => {
                        if high_only || !allow_cursed { 0.0 } else { cursed_w }
                    }
                    _ => {
                        if high_only { 0.0 } else { common_w }
                    }
                };
                weights.push(w);
                total_w += w;
            }
            if total_w <= 0.0 {
                return None;
            }
            let mut target = randf(seed) * total_w;
            let mut chosen = items.len() - 1;
            for (i, &w) in weights.iter().enumerate() {
                if w <= 0.0 { continue; }
                target -= w;
                if target <= 0.0 {
                    chosen = i;
                    break;
                }
            }
            Some(items.swap_remove(chosen))
        };

        let mut choices = Vec::new();
        let mut has_cursed = false;
        if tier >= 1 {
            if let Some(rid) = pick_weighted(&mut self.seed, &mut pool, true, false) {
                choices.push(rid);
            }
        }
        while choices.len() < 3 && !pool.is_empty() {
            if let Some(rid) = pick_weighted(&mut self.seed, &mut pool, false, !has_cursed) {
                if db.relics[rid].rarity == "cursed" {
                    has_cursed = true;
                }
                choices.push(rid);
            } else {
                let idx = roll(&mut self.seed, pool.len() as u32) as usize;
                let rid = pool.swap_remove(idx);
                if db.relics[rid].rarity == "cursed" && has_cursed && !pool.is_empty() {
                    continue;
                }
                choices.push(rid);
            }
        }
        self.run.relic_choices = choices;
        if self.run.status == RunStatus::Fighting || self.run.status == RunStatus::LevelUp {
            self.run.status = RunStatus::RelicDraft;
        }
    }

    pub fn skip_relic(&mut self) -> Vec<String> {
        if self.run.status == RunStatus::KeystoneDraft {
            let heal_mult = self.stats().heal_mult;
            for m in &mut self.team {
                if m.hp > 0 {
                    let h = ((m.max as f32) * 0.25 * heal_mult).round().max(1.0) as i32;
                    m.hp = (m.hp + h).min(m.max);
                }
            }
            self.run.earned_shards += 15;
            self.meta.shards += 15;
            self.meta.total_shards_earned += 15;
            self.run.keystone_choices.clear();
            self.run.status = RunStatus::Fighting;
            self.run.invuln = self.run.invuln.max(0.75);
            self.flush_pending_draft();
            return vec!["Declined Keystone · +25% HP · +15 Shards".into()];
        }
        if self.run.status == RunStatus::ShrineDraft {
            self.run.shrine_choices.clear();
            self.run.status = RunStatus::Fighting;
            self.run.invuln = self.run.invuln.max(0.6);
            self.flush_pending_draft();
            return vec!["Walked away from Pact Shrine.".into()];
        }
        if self.run.status != RunStatus::RelicDraft {
            return vec![];
        }
        let heal_mult = self.stats().heal_mult;
        for m in &mut self.team {
            if m.hp > 0 {
                let h = ((m.max as f32) * 0.15 * heal_mult).round().max(1.0) as i32;
                m.hp = (m.hp + h).min(m.max);
            }
        }
        self.run.earned_shards += 10;
        self.meta.shards += 10;
        self.meta.total_shards_earned += 10;
        self.run.relic_choices.clear();
        self.run.status = RunStatus::Fighting;
        self.run.invuln = self.run.invuln.max(0.75);
        self.flush_pending_draft();
        vec!["Skipped Relic · +15% HP · +10 Shards".into()]
    }

    pub(crate) fn damage_break_shield(&mut self, ei: usize, amount: u8, bypass_icd: bool) {
        if ei >= self.run.enemies.len() || amount == 0 {
            return;
        }
        let (x, y, elem, already_broken, shield_max, is_major) = {
            let e = &mut self.run.enemies[ei];
            if e.hp <= 0.0 || e.shield_max == 0 || e.break_t > 0.0 {
                return;
            }
            if !bypass_icd && e.shield_icd > 0.0 {
                return;
            }
            if !bypass_icd {
                e.shield_icd = 0.25;
            }
            e.shield = e.shield.saturating_sub(amount);
            if e.shield == 0 {
                e.break_t = 4.0;
                e.ward_t = 0.0;
                e.state = EnemyState::Chase;
                e.state_t = 0.0;
                e.burst_left = 0;
                e.vx = 0.0;
                e.vy = 0.0;
                (e.x, e.y, creature_kind(e.species), true, e.shield_max, e.boss || e.mini_boss || e.elite)
            } else {
                (e.x, e.y, creature_kind(e.species), false, e.shield_max, false)
            }
        };
        if already_broken {
            self.run.damage_recap.breaks = self.run.damage_recap.breaks.saturating_add(1);
            self.record_bounty_event("boss_break", 1);
            let st = self.stats();
            self.trigger_shatter_storm(x, y, elem, is_major, &st);
            self.on_awaken_break(x, y, &st);
            // Shatter Oath 4pc: Breaking a foe cuts active skill CDs by 35% and heals 10% team HP
            if self.relic_tag_counts()[1] >= 4 {
                for s in &mut self.run.active_skills {
                    s.cd *= 0.65;
                }
                let hm = if self.relic_count(31) > 0 { 0.5 } else { 1.0 };
                for m in &mut self.team {
                    if m.hp > 0 {
                        let h = ((m.max as f32) * 0.10 * hm).round().max(1.0) as i32;
                        m.hp = (m.hp + h).min(m.max);
                    }
                }
            }
            // Clear nearby enemy bullets on BREAK!
            self.run.bullets.retain(|b| !b.enemy || (b.x - x).hypot(b.y - y) > 4.5);
            self.run.fx.push(FxEvent {
                kind: 13,
                element: 7,
                x,
                y,
                radius: 4.5,
                value: 1.0,
                ..Default::default()
            });
            self.run.fx.push(FxEvent {
                kind: 10,
                element: 7,
                x,
                y: y - 0.6,
                value: 9.0, // BREAK!
                ..Default::default()
            });
            // Drop bonus rewards on break
            let shard_val = if shield_max >= 12 { 10 } else if shield_max >= 8 { 6 } else { 3 };
            self.run.earned_shards += shard_val;
            self.meta.shards += shard_val;
            self.meta.total_shards_earned += shard_val;
            let drop_n = if shield_max >= 8 { 4 } else { 2 };
            for _ in 0..drop_n {
                let ang = randf(&mut self.seed) * TAU;
                self.spawn_drop(0, 12, x + ang.cos() * 0.6, y + ang.sin() * 0.6, 1);
            }
            self.run.fx.push(FxEvent {
                kind: 0,
                element: elem,
                x,
                y,
                radius: 2.0,
                ..Default::default()
            });
        }
    }

    pub fn spawn_treasure_wisp(&mut self) {
        if self.run.enemies.len() >= horde::ENTITY_LIMIT { return; }
        let Some((wx,wy)) = self.open_point(0.0,7.5,TAU) else { return; };
        let hp = 120.0 + self.run.elapsed * 0.8 + self.run.wave as f32 * 22.0;
        self.serial += 1;
        self.run.enemies.push(Enemy {
            uid: self.serial,
            species: 7, // Luminel golden spirit
            x: wx,
            y: wy,
            vx: 0.0,
            vy: 0.0,
            hp,
            max_hp: hp,
            elite: false,
            mini_boss: false,
            boss: false,
            enraged: false,
            affix: 0,
            second_affix: 0,
            affix_cd: 0.0,
            ward_t: 0.0,
            state: EnemyState::Chase,
            state_t: 18.0, // Flee countdown
            attack_cd: 99.0,
            touch_cd: 99.0,
            orbit_cd: 0.0,
            hit_flash: 0.0,
            slow_t: 0.0,
            burn_t: 0.0,
            poison_t: 0.0,
            wet_t: 0.0,
            shock_t: 0.0,
            chill_t: 0.0,
            chill_stacks: 0,
            freeze_t: 0.0,
            reaction_cd: 0.0,
            dot_cd: 0.0,
            face: 1.0,
            aim_x: 0.0,
            aim_y: 0.0,
            boss_phase: 0,
            spiral_angle: 0.0,
            burst_left: 0,
            burst_cd: 0.0,
            shield: 0,
            shield_max: 0,
            weak_mask: 0,
            break_t: 0.0,
            shield_icd: 0.0,
            treasure: true,
            roaming: false,
            shiny: false,
            nature: 0,
            apex_lord: None,
            apex_p2: false,
            molten_armor: false,
            channel_t: 0.0,
            channel_kind: 0,
            vuln_t: 0.0,
            mark_t: 0.0,
            fragment: false,
            swarm: false,
            bounty: false,
        });
        self.run.fx.push(FxEvent {
            kind: 4,
            element: 7,
            x: wx,
            y: wy,
            radius: 2.2,
            ..Default::default()
        });
    }

    pub fn stats(&self) -> Stats {
        let db = data();
        let active_mon = self.active_mon();
        let (sp_id, sp_spd, stars, evo) = if let Some(m) = active_mon {
            (m.id, db.species[m.id].stats[5] as f32, m.stars, m.evo)
        } else {
            (0, 10.0, 1, 0)
        };
        let passive_lv = |id: usize| -> f32 {
            self.run
                .passive_skills
                .iter()
                .find(|p| p.id == id)
                .map(|p| p.level as f32)
                .unwrap_or(0.0)
        };
        let atk_lv = passive_lv(0);
        let spd_lv = passive_lv(1);
        let cdr_lv = passive_lv(2);
        let hp_lv = passive_lv(3);
        let mag_lv = passive_lv(4);
        let proj_lv = passive_lv(5);
        let crit_lv = passive_lv(6);
        let luck_lv = passive_lv(7);
        let react_lv = passive_lv(8);
        let break_lv = passive_lv(9);
        let shield_lv = passive_lv(10);
        let dash_lv = passive_lv(11);

        let m_hp = self.meta.upgrades[0] as f32;
        let m_atk = self.meta.upgrades[1] as f32;
        let m_spd = self.meta.upgrades[2] as f32;
        let m_mag = self.meta.upgrades[3] as f32;
        let m_greed = self.meta.upgrades[4] as f32;
        let m_rev = self.meta.upgrades[7] as f32;

        let evo_atk = match evo {
            1 => 1.25,
            2 => 1.55,
            _ => 1.0,
        };
        let trait_scale = match evo {
            1 => 1.5,
            2 => 2.0,
            _ => 1.0,
        };
        let star_mult = 1.0 + 0.15 * stars.saturating_sub(1) as f32;
        let extra_proj = if proj_lv >= 5.0 {
            3
        } else if proj_lv >= 3.0 {
            2
        } else if proj_lv >= 1.0 {
            1
        } else {
            0
        };

        let syns = self.active_synergies();
        let tags = self.relic_tag_counts();
        let has_syn = |s: usize| syns.contains(&s);
        let has_rel = |r: usize| self.relic_count(r) > 0;

        let haste_cdr = if self.run.haste_t > 0.0 { 0.72 } else { 1.0 };
        let ult_cdr = if self.run.ult_cdr_t > 0.0 { 0.5 } else { 1.0 };
        let syn_cdr = if has_syn(2) { 0.88 } else { 1.0 };
        let astrolabe_cdr = if has_rel(28) { 0.82 } else { 1.0 };
        let frenzy_cdr = if has_rel(33) { 0.72 } else { 1.0 };
        let ramp_bonus = if has_rel(9) { 0.30 * self.run.move_ramp.clamp(0.0, 1.0) } else { 0.0 };
        let ramp_cdr = 1.0 / (1.0 + ramp_bonus);
        let tag_spd = if self.run.tag_buff_t > 0.0 {
            1.18 * if has_rel(18) { 1.15 } else { 1.0 }
        } else {
            1.0
        };
        let tag_crit = if self.run.tag_buff_t > 0.0 { 0.20 } else { 0.0 };
        let tempo_crit = if self.run.tempo_crit_t > 0.0 { 0.25 } else { 0.0 };
        let ambush_crit = if self.run.terrain.ambush_t > 0.0 { 0.12 } else { 0.0 };
        let ambush_spd = if self.run.terrain.ambush_t > 0.0 { 1.12 } else { 1.0 };
        let lantern_regen = if self.run.terrain.lantern_active { 0.6 } else { 0.0 };
        let lantern_bench = if self.run.terrain.lantern_active { 1.35 } else { 1.0 };
        let phen_spd = if self.run.phenomenon == 3 && self.run.phenomenon_t > 0.0 { 1.25 } else { 1.0 };
        let phen_cdr = if self.run.phenomenon == 3 && self.run.phenomenon_t > 0.0 { 0.75 } else { 1.0 };
        let harm = if has_syn(5) { 1.15 } else { 1.0 };

        let heal_mult = if has_rel(31) { 0.5 } else { 1.0 };
        let mut hp_regen = 1.5 * hp_lv + lantern_regen;
        let mut dmg_taken_mult = (1.0 - 0.07 * luck_lv - 0.08 * m_rev).max(0.4);
        if self.run.shield_hp > 0.0 {
            if tags[2] >= 2 { dmg_taken_mult *= 0.88; }
            if has_rel(27) { dmg_taken_mult *= 0.78; }
        }
        if has_rel(32) {
            dmg_taken_mult *= 1.20;
        }
        let mut crit_chance = 0.08 + 0.09 * crit_lv + tag_crit + tempo_crit + ambush_crit;
        if has_syn(1) {
            crit_chance += 0.25;
        }
        if has_rel(32) {
            crit_chance += 0.35;
        }
        let mut crit_mult = 1.5 + 0.15 * crit_lv;
        if has_rel(20) {
            crit_mult += 0.15;
        }
        let rel_spd_mult = (if has_rel(17) { 1.10 } else { 1.0 })
            * (if tags[3] >= 2 { 1.12 } else { 1.0 })
            * (if has_rel(32) { 1.25 } else { 1.0 })
            * (if has_rel(30) { 0.88 } else { 1.0 });
        let mut move_speed =
            (4.4 + (sp_spd - 10.0) * 0.08) * (1.0 + 0.10 * spd_lv + 0.06 * m_spd + ramp_bonus) * tag_spd * phen_spd * ambush_spd * rel_spd_mult * harm;
        let mut xp_mult = 1.0 + 0.12 * mag_lv + 0.10 * m_mag;
        let mut reaction_mult = (if has_syn(0) { 1.30 } else { 1.0 })
            + 0.18 * react_lv
            + (if tags[0] >= 2 { 0.25 } else { 0.0 })
            + (if has_rel(14) { 0.22 } else { 0.0 })
            + (if has_rel(19) { 0.30 } else { 0.0 })
            + (if has_rel(25) { 0.55 } else { 0.0 })
            + (if has_rel(29) { 0.50 } else { 0.0 });
        let reaction_aoe_mult = (1.0 + 0.12 * react_lv)
            * (if has_syn(2) { 1.35 } else { 1.0 })
            * (if has_rel(0) { 1.40 } else { 1.0 })
            * (if has_rel(14) { 1.18 } else { 1.0 })
            * (if tags[0] >= 2 { 1.20 } else { 1.0 });
        let mut shatter_mult = 1.0;
        let mut res_mult = 1.0;
        if has_syn(4) { res_mult += 0.30; }
        if has_rel(5) { res_mult += 0.35; }
        if has_rel(33) { res_mult += 0.40; }
        if tags[4] >= 2 { res_mult += 0.30; }

        // Spirit passive traits scaled by evolution stage
        match sp_id {
            0 => reaction_mult += 0.10 * trait_scale,
            1 => hp_regen += 1.0 * trait_scale,
            4 => dmg_taken_mult = (dmg_taken_mult - 0.10 * trait_scale).max(0.35),
            5 => {
                crit_chance += 0.10 * trait_scale;
                move_speed *= 1.0 + 0.08 * trait_scale;
            }
            6 => shatter_mult += 0.15 * trait_scale,
            7 => {
                res_mult += 0.25 * trait_scale;
                xp_mult *= 1.10;
            }
            _ => {}
        }

        let shield_atk_bonus = if self.run.shield_hp > 0.0 {
            (if has_rel(12) { 0.25 } else { 0.0 }) + 0.10 * shield_lv
        } else {
            0.0
        };
        let extra_atk_mult = (1.0 + shield_atk_bonus)
            * (if has_rel(29) { 1.50 } else { 1.0 })
            * (if has_rel(31) { 1.30 } else { 1.0 })
            * (if self.run.relay_atk_t > 0.0 { 1.20 } else { 1.0 })
            * (if tags[5] >= 4 { 1.15 } else { 1.0 });
        let syn_hp = if has_syn(3) { 1.20 } else { 1.0 };
        let curse_hp = if has_rel(29) { 0.80 } else { 1.0 };
        let syn_bench = (if has_syn(3) { 2.0 } else { 1.0 }) * (if has_rel(23) { 1.6 } else { 1.0 });
        let chalice_mult = if has_rel(4) { 1.35 } else { 1.0 };
        let area_mult = (1.0 + 0.12 * proj_lv)
            * (if has_rel(24) { 1.18 } else { 1.0 })
            * (if tags[5] >= 2 { 1.22 } else { 1.0 });
        let hazard_dur_mult = (if has_rel(24) { 1.28 } else { 1.0 })
            * (if tags[5] >= 2 { 1.25 } else { 1.0 });
        let hazard_rate_mult = (if has_rel(28) { 1.30 } else { 1.0 })
            * (if tags[5] >= 4 { 1.25 } else { 1.0 });
        let dash_cd_rel = (if has_rel(22) { 0.80 } else { 1.0 }) * (if has_rel(32) { 0.75 } else { 1.0 });
        let tier_idx = (self.run.threat_tier as usize).min(data().threat_tiers.len() - 1);
        let tier = &data().threat_tiers[tier_idx];

        let mut break_dmg_mult = 1.0
            + 0.16 * break_lv
            + (if has_rel(15) { 0.25 } else { 0.0 })
            + (if has_rel(26) { 0.50 } else { 0.0 })
            + (if has_rel(30) { 0.65 } else { 0.0 })
            + (if tags[1] >= 2 { 0.30 } else { 0.0 });
        let mut extra_break_shred = (if has_rel(26) { 1 } else { 0 }) + (if break_lv >= 3.0 { 1 } else { 0 });

        // Keystone & Awakening stat modifiers
        let ks_lone_cdr = if self.has_keystone(0) { 0.80 } else { 1.0 };
        let ks_lone_dmg = if self.has_keystone(0) && self.keystone_overloaded() && self.run.active_skills.len() >= 3 { 1.45 } else { 1.0 };
        let ks_gale_decay = if self.has_keystone(2) && self.run.on_field_t > 8.0 {
            (1.0 - (self.run.on_field_t - 8.0) * 0.03).max(0.70)
        } else {
            1.0
        };
        let ks_aegis_hp = if self.has_keystone(3) { 0.50 } else { 1.0 };
        let ks_domain_dur = if self.has_keystone(4) { 2.0 } else { 1.0 };
        let ks_domain_rate = if self.has_keystone(4) && self.keystone_overloaded() { 1.35 } else { 1.0 };
        if self.has_keystone(5) {
            extra_break_shred += 1;
            if self.keystone_overloaded() {
                break_dmg_mult += 0.65;
            }
        }
        // Awakening passive stat bonuses
        let awk_dew_cdr = if self.has_awaken(1, 2) >= 2 && self.run.shield_hp > 0.0 { 0.80 } else { 1.0 };
        if self.has_awaken(4, 2) > 0 && sp_id == 4 {
            dmg_taken_mult = (dmg_taken_mult * 0.85).max(0.30);
        }
        if self.has_awaken(4, 1) > 0 && sp_id == 4 {
            extra_break_shred += 1;
        }
        let awk_peb_atk = if self.has_awaken(12, 2) > 0 && self.run.shield_hp > 0.0 { 1.20 } else { 1.0 };
        let mut dash_cd_awk = 1.0;
        if self.has_awaken(3, 2) > 0 && sp_id == 3 {
            dash_cd_awk *= 0.82;
        }
        if self.has_awaken(8, 2) > 0 && sp_id == 8 {
            dash_cd_awk *= 0.82;
        }
        let graze_awk = if self.has_awaken(3, 2) > 0 && sp_id == 3 { 1.45 } else { 1.0 };
        if self.has_keystone(1) {
            reaction_mult += crit_chance.min(0.95) * 2.2;
        }

        let active_rec = self.active_mon().map(|m| self.meta.roster[m.id]);
        let nat = active_rec
            .and_then(|r| r.equipped_nature)
            .and_then(|n| data().natures.get(n as usize));
        let n_dmg = nat.map_or(1.0, |n| n.dmg_mult);
        let n_spd = nat.map_or(1.0, |n| n.spd_mult);
        let n_hp = nat.map_or(1.0, |n| n.hp_mult);
        let n_crit = nat.map_or(0.0, |n| n.crit_bonus);
        let n_area = nat.map_or(1.0, |n| n.area_mult);
        let n_elem = nat.map_or(1.0, |n| n.elem_mult);
        let n_heal = nat.map_or(1.0, |n| n.heal_mult);
        let n_aspd = nat.map_or(1.0, |n| n.aspd_mult);
        let n_shard = nat.map_or(1.0, |n| n.shard_mult);
        let n_xp = nat.map_or(1.0, |n| n.xp_mult);
        let shiny_shard = if active_rec.is_some_and(|r| r.shiny_unlocked && r.shiny_equipped) {
            1.05
        } else {
            1.0
        };
        let route_shard = if self.run.route_modifier == Some(3) { 1.35 } else { 1.0 };

        Stats {
            dmg_mult: star_mult * evo_atk * (1.0 + 0.16 * atk_lv + 0.12 * m_atk + self.run.bonus_dmg) * extra_atk_mult * harm * ks_lone_dmg * ks_gale_decay * awk_peb_atk * n_dmg,
            move_speed: move_speed * n_spd,
            cdr: (((1.0 - 0.09 * cdr_lv).max(0.45)) * haste_cdr * ult_cdr * syn_cdr * astrolabe_cdr * frenzy_cdr * ramp_cdr * phen_cdr * ks_lone_cdr * awk_dew_cdr) / n_aspd.max(0.5),
            max_hp_mult: (1.0 + 0.20 * hp_lv) * (1.0 + 0.12 * m_hp) * syn_hp * curse_hp * harm * ks_aegis_hp * n_hp,
            hp_regen: hp_regen * heal_mult * n_heal * harm,
            pickup_radius: 2.35 * (1.0 + 0.38 * mag_lv + 0.18 * m_mag),
            xp_mult: xp_mult * harm * n_xp,
            area_mult: area_mult * n_area,
            extra_proj,
            crit_chance: (crit_chance + n_crit).clamp(0.0, 0.95),
            crit_mult,
            egg_bonus: (1.0 + 0.05 * luck_lv + 0.04 * m_greed) * chalice_mult,
            shard_mult: (1.0 + 0.18 * m_greed) * tier.shard_mult * chalice_mult * n_shard * shiny_shard * route_shard,
            dmg_taken_mult,
            bench_heal_rate: (1.6 + 1.0 * luck_lv) * syn_bench * lantern_bench * heal_mult * n_heal,
            dash_cd_max: (2.4
                * (1.0 - 0.07 * spd_lv - 0.10 * dash_lv - 0.06 * m_spd)
                * dash_cd_rel
                * dash_cd_awk
                * match self.crest_tier(0) { 1 => 0.92, 2 => 0.86, 3 => 0.80, _ => 1.0 })
            .max(0.75),
            reaction_mult: reaction_mult * n_elem,
            reaction_aoe_mult,
            shatter_mult,
            res_mult,
            trait_scale,
            break_dmg_mult: break_dmg_mult * n_elem,
            dash_pulse_lv: dash_lv,
            graze_radius_mult: (if has_rel(17) { 1.25 } else { 1.0 }) * graze_awk,
            graze_res_mult: 1.0 + 0.18 * dash_lv,
            heal_mult: heal_mult * n_heal,
            hazard_dur_mult: hazard_dur_mult * ks_domain_dur,
            hazard_rate_mult: hazard_rate_mult * ks_domain_rate,
            enemy_bullet_spd_mult: if has_rel(33) { 1.15 } else { 1.0 },
            extra_break_shred,
            knockback_mult: if has_rel(15) { 1.15 } else { 1.0 },
        }
    }

    pub fn enter_wild(&mut self) {
        self.sync_team_from_squad();
        let chosen_map = if (self.meta.tier_clears & 1) != 0 && (2..=5).contains(&self.meta.start_biome) {
            self.meta.start_biome
        } else {
            2
        };
        self.map = chosen_map;
        let map = &data().maps[chosen_map];
        self.x = map.width() as f32 * 0.5;
        self.y = map.height() as f32 * 0.5;
        self.face = 2;
        let starter_kind = self
            .active_mon()
            .map(|m| data().species[m.id].kind.min(7))
            .unwrap_or(0);
        let tier = self.meta.selected_threat.min(self.meta.threat_unlocked);
        let syns = self.active_synergies();
        let mut start_relics = Vec::new();
        if syns.contains(&5) && !data().relics.is_empty() {
            let safe: Vec<usize> = data()
                .relics
                .iter()
                .filter(|r| r.rarity != "cursed")
                .map(|r| r.id)
                .collect();
            if !safe.is_empty() {
                let rid = safe[roll(&mut self.seed, safe.len() as u32) as usize];
                start_relics.push(rid);
            }
        }
        let monument_lv = self.meta.facilities[3] as f32;
        let glacier_shield = match self.crest_tier(2) {
            1 => 15.0,
            2 => 28.0,
            3 => 42.0,
            _ => 0.0,
        };
        let start_shield = (if syns.contains(&4) { 20.0 } else { 0.0 })
            + (if start_relics.contains(&16) { 16.0 } else { 0.0 })
            + monument_lv * 8.0
            + glacier_shield;
        let start_res = (self.meta.upgrades[9] as f32 * 10.0 + monument_lv * 6.0).min(65.0);
        self.run = SurvivorRun {
            status: RunStatus::Fighting,
            active_skills: vec![SkillSlot {
                id: starter_kind,
                level: 1,
                cd: 0.35,
                phase: 0.0,
            }],
            spawn_cd: 0.45,
            invuln: 1.0,
            rerolls_left: self.meta.upgrades[6].saturating_add(self.meta.upgrades[9]),
            banishes_left: 1u8.saturating_add(self.meta.upgrades[9]).min(4),
            revives_left: if self.meta.upgrades[7] > 0 { 1 } else { 0 },
            shield_hp: start_shield,
            resonance: start_res,
            assist_charge: [50.0; 6],
            relics: start_relics,
            threat_tier: tier,
            boss_lineup: Some(director::lineup(self.seed, tier, self.meta.runs_completed)),
            elite_cd: 38.0 - director::rules(tier).elite_advance,
            event_cd: 35.0 - director::rules(tier).event_advance,
            visited_biomes: 1u8 << chosen_map,
            ..Default::default()
        };
        self.spawn_biome_contraptions();
        self.spawn_pack(20, TAU, 6.3);
    }

    pub fn return_village(&mut self) {
        let valid_run = self.run.elapsed >= 160.0
            || self.run.mini_boss_kills > 0
            || self.run.boss_kills > 0;
        self.resolve_dispatches_after_run(valid_run);
        self.ensure_bounties();
        self.map = 0;
        self.x = 18.5;
        self.y = 8.0;
        self.face = 1;
        self.sync_team_from_squad();
        self.run = SurvivorRun::default();
    }

    pub fn switch_spirit(&mut self, i: usize) -> Vec<String> {
        if i >= self.team.len() || self.team[i].hp <= 0 || i == self.active {
            return vec![];
        }
        if is_wild_map(self.map) && self.run.status == RunStatus::Fighting {
            if self.run.switch_cd > 0.0 {
                return vec![];
            }
            let assist_ready = i < 6 && self.run.assist_charge[i] >= 100.0;
            if assist_ready {
                self.run.assist_charge[i] = 0.0;
            }
            if self.team[self.active].id == 15 { self.relay(); }
            let prev_sp = self.team[self.active].id;
            self.active = i;
            self.run.on_field_t = 0.0;
            let mut sw_cd = 0.6f32;
            if self.has_keystone(2) {
                for s in &mut self.run.active_skills {
                    s.cd *= 0.55;
                }
                self.run.relay_echo_sp = Some(prev_sp);
                self.run.relay_echo_t = 3.0;
                self.run.relay_echo_cd = 0.15;
                self.run.relay_echo_x = self.x;
                self.run.relay_echo_y = self.y;
                if self.keystone_overloaded() {
                    sw_cd *= 0.5;
                }
            }
            if self.has_awaken(15, 2) > 0 {
                sw_cd *= 0.7;
                if self.has_awaken(15, 2) >= 2 {
                    self.relay();
                }
            }
            if self.has_awaken(12, 2) >= 2 {
                self.add_shield(15.0);
            }
            self.run.switch_cd = sw_cd;
            self.run.invuln = self.run.invuln.max(if assist_ready { 0.85 } else { 0.45 });
            self.run.dmg_acc = 0.0;
            if self.run.tag_cd <= 0.0 {
                let relay = self.path_rank(2) as f32;
                let bell = if self.relic_count(18) > 0 { 12.0 } else { 0.0 };
                self.run.resonance = (self.run.resonance + 3.0 * relay + bell).min(100.0);
                self.run.tag_buff_t = 2.5;
                self.run.tag_cd = 3.5;
            }
            // Relic 2: Assist Emblem — switching grants +15 shield
            if self.relic_count(2) > 0 {
                self.add_shield(15.0);
            }
            let elem = data().species[self.team[i].id].kind;
            let radius = if assist_ready { 5.5 } else { 3.2 };
            let dmg = (if assist_ready { 38.0 } else { 14.0 }) * self.stats().dmg_mult;
            self.run.moves.push(MoveSource::spirit(self.team[i].id, self.team[i].evo, 1).impact(elem, self.x, self.y, radius));
            if assist_ready && self.relic_tag_counts()[4] >= 4 {
                self.run.relay_atk_t = 4.0;
                self.run.hazards.push(Hazard {
                    source: MoveSource::counter(),
                    kind: 4,
                    element: elem,
                    x: self.x,
                    y: self.y,
                    radius: 4.0,
                    damage: 24.0 * self.stats().dmg_mult,
                    duration: 0.45,
                    clear_bullets: true,
                    ..Default::default()
                });
            }
            self.run.fx.push(FxEvent {
                kind: 6,
                element: elem,
                x: self.x,
                y: self.y,
                radius,
                ..Default::default()
            });
            if assist_ready {
                self.run.fx.push(FxEvent {
                    kind: 13,
                    element: elem,
                    x: self.x,
                    y: self.y,
                    radius,
                    value: 1.0,
                    ..Default::default()
                });
                self.run.fx.push(FxEvent {
                    kind: 10,
                    element: elem,
                    x: self.x,
                    y: self.y - 0.55,
                    value: 10.0, // Assist Burst!
                    ..Default::default()
                });
                // Clear nearby bullets on Assist Burst
                let (px, py) = (self.x, self.y);
                self.run.bullets.retain(|b| !b.enemy || (b.x - px).hypot(b.y - py) > 4.2);
            }
            let (px, py) = (self.x, self.y);
            let mut hits = vec![];
            for (ei, e) in self.run.enemies.iter().enumerate() {
                let d = (e.x - px).hypot(e.y - py);
                if d <= radius && e.hp > 0.0 {
                    hits.push((ei, e.x - px, e.y - py, d.max(0.05)));
                }
            }
            for (ei, dx, dy, d) in hits {
                let push = 1.6 / d;
                if !self.run.enemies[ei].boss {
                    self.run.enemies[ei].vx += dx * push * (if assist_ready { 6.5 } else { 4.5 });
                    self.run.enemies[ei].vy += dy * push * (if assist_ready { 6.5 } else { 4.5 });
                }
                if assist_ready {
                    self.damage_break_shield(ei, 2, true);
                }
                self.apply_enemy_damage_from(ei, dmg, elem, false, DamageSource::Spirit(self.team[i].id));
            }
            return vec![if assist_ready {
                format!("Assist Burst · {}!", self.team[i].display_name())
            } else {
                format!("Go, {}!", self.team[i].display_name())
            }];
        }
        self.active = i;
        vec![format!("Go, {}!", self.team[i].display_name())]
    }

    pub fn cycle_spirit(&mut self) -> Vec<String> {
        let n = self.team.len().min(6);
        if n <= 1 {
            return vec![];
        }
        for offset in 1..n {
            let idx = (self.active + offset) % n;
            if self.team[idx].hp > 0 {
                return self.switch_spirit(idx);
            }
        }
        vec![]
    }

    pub fn pick_upgrade(&mut self, idx: usize) -> Vec<String> {
        if self.run.status == RunStatus::RouteDraft {
            return self.pick_route(idx);
        }
        if self.run.status == RunStatus::AwakenDraft {
            return self.pick_awaken_choice(idx);
        }
        if self.run.status == RunStatus::KeystoneDraft {
            return self.pick_keystone_choice(idx);
        }
        if self.run.status == RunStatus::ShrineDraft {
            return self.pick_shrine_choice(idx);
        }
        if self.run.status == RunStatus::RelicDraft {
            let Some(&rid) = self.run.relic_choices.get(idx) else {
                return vec![];
            };
            self.run.relics.push(rid);
            if self.relic_tag_counts().iter().any(|&c| c >= 2) {
                self.meta.ever_activated_relic_set = true;
            }
            self.run.relic_choices.clear();
            self.run.status = RunStatus::Fighting;
            self.run.invuln = self.run.invuln.max(0.9);
            self.flush_pending_draft();
            let name = data().relics[rid].name.clone();
            return vec![format!("✦ {name}")];
        }
        if self.run.status != RunStatus::LevelUp {
            return vec![];
        }
        let Some(choice) = self.run.level_choices.get(idx).cloned() else {
            return vec![];
        };
        let db = data();
        let max_act = self.max_active_slots();
        let msg = match choice.kind {
            UpgradeKind::EvolveActive => {
                if let Some(slot) = self.run.active_skills.iter_mut().find(|s| s.id == choice.id) {
                    slot.level = 6;
                }
                self.meta.ever_evolved_skill = true;
                format!("★ {}!", db.active_skills[choice.id].evolved_name)
            }
            UpgradeKind::Active => {
                if let Some(slot) = self.run.active_skills.iter_mut().find(|s| s.id == choice.id) {
                    slot.level = (slot.level + 1).min(5);
                } else if self.run.active_skills.len() < max_act {
                    self.run.active_skills.push(SkillSlot {
                        id: choice.id,
                        level: 1,
                        cd: 0.25,
                        phase: 0.0,
                    });
                }
                format!("{} Lv.{}", db.active_skills[choice.id].name, choice.next_level)
            }
            UpgradeKind::Passive => {
                if let Some(slot) = self.run.passive_skills.iter_mut().find(|p| p.id == choice.id) {
                    slot.level = (slot.level + 1).min(5);
                } else if self.run.passive_skills.len() < 6 {
                    self.run.passive_skills.push(PassiveSlot {
                        id: choice.id,
                        level: 1,
                    });
                }
                format!("{} Lv.{}", db.passive_skills[choice.id].name, choice.next_level)
            }
            UpgradeKind::HealBonus => {
                self.run.bonus_dmg += 0.05;
                for m in &mut self.team {
                    if m.hp > 0 {
                        let heal = ((m.max as f32) * 0.4).round() as i32;
                        m.hp = (m.hp + heal).min(m.max);
                    }
                }
                "Restored health · +5% ATK".into()
            }
        };
        self.run.level_choices.clear();
        self.run.status = RunStatus::Fighting;
        self.run.invuln = self.run.invuln.max(0.75);
        self.flush_pending_draft();
        vec![msg]
    }

    pub fn reroll_upgrade(&mut self) -> Vec<String> {
        if self.run.rerolls_left == 0 {
            return vec![];
        }
        if self.run.status == RunStatus::KeystoneDraft {
            self.run.rerolls_left -= 1;
            self.open_keystone_draft();
            return vec!["Choices rerolled!".into()];
        }
        if self.run.status == RunStatus::RelicDraft {
            self.run.rerolls_left -= 1;
            if self.run.relic_tier >= 2 {
                self.open_cursed_relic_draft();
            } else {
                self.open_relic_draft_tier(self.run.relic_tier);
            }
            return vec!["Choices rerolled!".into()];
        }
        if self.run.status != RunStatus::LevelUp {
            return vec![];
        }
        self.run.rerolls_left -= 1;
        self.roll_level_choices();
        vec!["Choices rerolled!".into()]
    }

    pub fn trigger_ultimate(&mut self) -> Vec<String> {
        if !is_wild_map(self.map) || self.run.status != RunStatus::Fighting || self.run.resonance < 100.0 {
            return vec![];
        }
        let Some(mon) = self.active_mon().cloned() else {
            return vec![];
        };
        let stats = self.stats();
        let sp = mon.id;
        let elem = self.buddy_element(sp);
        let ult_dmg = 42.0 * stats.dmg_mult;
        self.run.resonance = 0.0;
        self.run.invuln = self.run.invuln.max(1.3);
        if self.relic_count(5) > 0 {
            self.run.ult_cdr_t = 4.0;
        }
        self.on_awaken_ult(&stats);
        let (px, py) = (self.x, self.y);
        let source = MoveSource::spirit(sp, mon.evo, 2);
        // Clear enemy bullets in wide radius
        self.run
            .bullets
            .retain(|b| !b.enemy || (b.x - px).hypot(b.y - py) > 5.8);
        self.run.moves.push(source.impact(elem, px, py, 5.8));
        self.run.fx.push(FxEvent {
            kind: 4,
            element: elem,
            x: px,
            y: py,
            radius: 5.8,
            ..Default::default()
        });
        self.run.fx.push(FxEvent {
            kind: 10,
            element: elem,
            x: px,
            y: py,
            value: 8.0,
            ..Default::default()
        });

        match sp {
            8..=19 => self.roster_ultimate(sp, mon.evo, ult_dmg),
            0 => {
                // Solar Rain: 12 radial exploding fireballs + 5 meteors
                for k in 0..12 {
                    let a = (k as f32 * TAU) / 12.0;
                    self.push_bullet(Bullet {
                        source,
                        uid: 0,
                        enemy: false,
                        style: 0,
                        element: 0,
                        x: px,
                        y: py,
                        vx: a.cos() * 10.5,
                        vy: a.sin() * 10.5,
                        radius: 0.42,
                        damage: ult_dmg,
                        pierce: 2,
                        age: 0.0,
                        max_age: 1.2,
                        boomerang: false,
                        hit_uids: vec![],
                        chill: false,
                        burn: true,
                        poison: false,
                        knockback: 1.0,
                        splash: 1.8,
                        grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                    });
                }
                let coords: Vec<(f32, f32)> = self.run.enemies.iter().take(5).map(|e| (e.x, e.y)).collect();
                for (tx, ty) in coords {
                    self.run.hazards.push(Hazard {
                        source,
                        kind: 1,
                        element: 0,
                        x: tx,
                        y: ty,
                        x2: 0.0,
                        y2: 0.0,
                        radius: 2.2,
                        damage: ult_dmg * 1.25,
                        age: 0.0,
                        duration: 0.35,
                        tick_cd: 0.0,
                        triggered: false,
                        clear_bullets: false,
                    });
                }
            }
            1 => {
                // Tsunami Pulse: huge bullet-clearing wave + heal 25% HP
                self.run.bullets.retain(|b| !b.enemy || (b.x - px).hypot(b.y - py) > 7.5);
                self.run.hazards.push(Hazard {
                    source,
                    kind: 4,
                    element: 1,
                    x: px,
                    y: py,
                    x2: 0.0,
                    y2: 0.0,
                    radius: 6.5,
                    damage: ult_dmg * 1.15,
                    age: 0.0,
                    duration: 0.65,
                    tick_cd: 0.0,
                    triggered: false,
                    clear_bullets: true,
                });
                if let Some(m) = self.team.get_mut(self.active) {
                    m.hp = (m.hp + ((m.max as f32) * 0.25).round() as i32).min(m.max);
                }
            }
            2 => {
                // Verdant Bloom: 5 giant pools + heal entire squad 15%
                for k in 0..5 {
                    let a = (k as f32 * TAU) / 5.0;
                    self.run.hazards.push(Hazard {
                        source,
                        kind: 5,
                        element: 2,
                        x: px + a.cos() * 3.0,
                        y: py + a.sin() * 3.0,
                        x2: 0.0,
                        y2: 0.0,
                        radius: 2.5,
                        damage: ult_dmg * 0.45,
                        age: 0.0,
                        duration: 4.5,
                        tick_cd: 0.05,
                        triggered: false,
                        clear_bullets: false,
                    });
                }
                for m in &mut self.team {
                    if m.hp > 0 {
                        m.hp = (m.hp + ((m.max as f32) * 0.15).round() as i32).min(m.max);
                    }
                }
            }
            3 => {
                // Thunder Prison: 10 forked bolts
                let n = self.run.enemies.len();
                for k in 0..10.min(n) {
                    let ei = k;
                    let (tx, ty) = (self.run.enemies[ei].x, self.run.enemies[ei].y);
                    self.run.moves.push(source.impact(3, tx, ty, 1.4));
                    self.run.fx.push(FxEvent {
                        kind: 1,
                        element: 3,
                        x: tx,
                        y: ty - 4.0,
                        x2: tx,
                        y2: ty,
                        radius: 1.4,
                        ..Default::default()
                    });
                    self.apply_enemy_damage_from(ei, ult_dmg * 1.15, 3, false, DamageSource::Spirit(sp));
                }
            }
            4 => {
                // Mountain Bastion: 16 seismic waves + 25 shield
                self.add_shield(25.0);
                for k in 0..16 {
                    let a = (k as f32 * TAU) / 16.0;
                    self.push_bullet(Bullet {
                        source,
                        uid: 0,
                        enemy: false,
                        style: 3,
                        element: 4,
                        x: px,
                        y: py,
                        vx: a.cos() * 9.0,
                        vy: a.sin() * 9.0,
                        radius: 0.5,
                        damage: ult_dmg * 1.1,
                        pierce: 16,
                        age: 0.0,
                        max_age: 1.2,
                        boomerang: false,
                        hit_uids: vec![],
                        chill: false,
                        burn: false,
                        poison: false,
                        knockback: 2.0,
                        splash: 0.0,
                        grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                    });
                }
            }
            5 => {
                // Tempest Domain: 12 piercing cyclone boomerangs
                for k in 0..12 {
                    let a = (k as f32 * TAU) / 12.0;
                    self.push_bullet(Bullet {
                        source,
                        uid: 0,
                        enemy: false,
                        style: 4,
                        element: 5,
                        x: px,
                        y: py,
                        vx: a.cos() * 12.5,
                        vy: a.sin() * 12.5,
                        radius: 0.45,
                        damage: ult_dmg * 1.2,
                        pierce: 16,
                        age: 0.0,
                        max_age: 1.5,
                        boomerang: true,
                        hit_uids: vec![],
                        chill: false,
                        burn: false,
                        poison: false,
                        knockback: 0.9,
                        splash: 0.0,
                        grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                    });
                }
            }
            6 => {
                // Absolute Zero: freeze all within 8.5 tiles for 3.0s
                self.run.moves.push(source.impact(6, px, py, 8.5));
                for ei in 0..self.run.enemies.len() {
                    if (self.run.enemies[ei].x - px).hypot(self.run.enemies[ei].y - py) <= 8.5 {
                        self.run.enemies[ei].freeze_t = 3.0;
                        self.run.enemies[ei].chill_t = 4.0;
                        self.apply_enemy_damage_from(ei, ult_dmg * 1.2, 6, false, DamageSource::Spirit(sp));
                    }
                }
            }
            _ => {
                // Celestial Judgment: 10 golden sky-beams + 20% resonance refund
                self.run.resonance = 20.0;
                let coords: Vec<(f32, f32)> = self.run.enemies.iter().take(10).map(|e| (e.x, e.y)).collect();
                for (tx, ty) in coords {
                    self.run.hazards.push(Hazard {
                        source,
                        kind: 1,
                        element: 7,
                        x: tx,
                        y: ty,
                        x2: 0.0,
                        y2: 0.0,
                        radius: 2.0,
                        damage: ult_dmg * 1.35,
                        age: 0.0,
                        duration: 0.3,
                        tick_cd: 0.0,
                        triggered: false,
                        clear_bullets: false,
                    });
                }
            }
        }
        vec![format!("{}!", data().species[sp].ult_name)]
    }

    pub(crate) fn enemy_scaling(&self) -> EnemyScaling {
        let w = self.run.wave.max(1) as f32;
        let w0 = w - 1.0;
        let tier_idx = (self.run.threat_tier as usize).min(data().threat_tiers.len() - 1);
        let tier_hp = data().threat_tiers[tier_idx].hp_mult;
        let tier_spd = data().threat_tiers[tier_idx].spd_mult;
        let tier_dmg = 1.0 + self.run.threat_tier as f32 * 0.25;
        let over_w = (w - 13.0).max(0.0);
        let endless_bosses = if self.run.endless {
            self.run.boss_kills as f32
        } else {
            0.0
        };
        let in_overdrive = self.run.endless || over_w > 0.0;
        let late_hp_quad = (w - 4.0).max(0.0).powi(2) * 0.14;
        let endless_hp = if in_overdrive {
            1.24f32.powf(over_w) * (1.0 + endless_bosses * 0.55)
        } else {
            1.0
        };
        let hp_scale = (1.55 + w0 * 1.05 + late_hp_quad) * tier_hp * endless_hp;
        let boss_hp = (480.0 + w * 145.0 + (w - 4.0).max(0.0).powi(2) * 18.0) * tier_hp * endless_hp;
        let mini_boss_hp =
            (240.0 + w * 72.0 + (w - 3.0).max(0.0).powi(2) * 9.0) * tier_hp * endless_hp;
        let late_dmg_quad = (w - 5.0).max(0.0).powi(2) * 0.12;
        let endless_dmg = if in_overdrive {
            1.16f32.powf(over_w) * (1.0 + endless_bosses * 0.28)
        } else {
            1.0
        };
        let dmg_base = (6.0 + w * 1.45 + late_dmg_quad) * tier_dmg * endless_dmg;
        let spd_mult =
            tier_spd * (1.0 + (w - 6.0).max(0.0) * 0.022 + over_w * 0.032 + endless_bosses * 0.04).min(1.85)
                * (if self.run.frenzy_trial_t > 0.0 { 1.25 } else { 1.0 });
        let bullet_spd =
            tier_spd * (1.0 + over_w * 0.03 + endless_bosses * 0.04).min(1.55);
        let cd_rate = (1.0
            + self.run.threat_tier as f32 * 0.12
            + (w - 6.0).max(0.0) * 0.025
            + over_w * 0.055
            + endless_bosses * 0.10)
            .min(2.6);
        EnemyScaling {
            hp_scale,
            boss_hp,
            mini_boss_hp,
            dmg_base,
            spd_mult,
            bullet_spd,
            cd_rate,
            display_scale: tier_hp * endless_hp,
        }
    }

    pub fn spawn_enemy_at(
        &mut self,
        species: usize,
        x: f32,
        y: f32,
        elite: bool,
        mini_boss: bool,
        boss: bool,
    ) {
        if self.run.enemies.len() >= horde::ENTITY_LIMIT || species >= CREATURES || is_buddy(species) || ((boss || mini_boss) && species >= PARTNERS) { return; }
        self.serial += 1;
        let scaling = self.enemy_scaling();
        let base_hp = match species {
            4 => 42.0,
            1 => 34.0,
            2 => 30.0,
            0 => 28.0,
            5 => 32.0,
            6 => 36.0,
            7 => 34.0,
            _ => 24.0,
        };
        let max_hp = if boss {
            scaling.boss_hp
        } else if mini_boss {
            scaling.mini_boss_hp
        } else if elite {
            base_hp * scaling.hp_scale * 3.3
        } else {
            base_hp * scaling.hp_scale
        };
        let (affix, second_affix) = if elite && !boss {
            self.roll_affixes()
        } else {
            (0, 0)
        };
        let shield_max: u8 = if boss {
            (12 + self.run.threat_tier * 2
                + if self.run.endless {
                    (self.run.boss_kills as u8).saturating_mul(2)
                } else {
                    0
                })
            .min(26)
        } else if mini_boss {
            (8 + self.run.threat_tier * 2
                + if self.run.endless {
                    (self.run.boss_kills as u8).min(6)
                } else {
                    0
                })
            .min(18)
        } else if elite {
            (4 + self.run.threat_tier
                + if self.run.endless {
                    (self.run.boss_kills as u8).min(4)
                } else {
                    0
                })
            .min(10)
        } else {
            0
        };
        let mut weak_mask: u8 = 0;
        if boss || mini_boss {
            weak_mask = director::boss_weakness(creature_kind(species));
        } else if shield_max > 0 {
            let def_kind = creature_kind(species);
            for atk_k in 0..8usize {
                if type_mult(atk_k, def_kind) > 1.0 {
                    weak_mask |= 1u8 << atk_k;
                }
            }
            let target_cnt = 2;
            let mut cur_cnt = weak_mask.count_ones();
            let mut guard = 0;
            while cur_cnt < target_cnt && guard < 24 {
                guard += 1;
                let k = roll(&mut self.seed, 8) as usize;
                let bit = 1u8 << k;
                if weak_mask & bit == 0 && k != def_kind {
                    weak_mask |= bit;
                    cur_cnt += 1;
                }
            }
        }
        self.run.enemies.push(Enemy {
            uid: self.serial,
            species,
            x,
            y,
            vx: 0.0,
            vy: 0.0,
            hp: max_hp,
            max_hp,
            elite: elite || mini_boss,
            mini_boss,
            boss,
            enraged: false,
            affix,
            second_affix,
            affix_cd: 2.5,
            ward_t: 0.0,
            state: EnemyState::Chase,
            state_t: 0.0,
            attack_cd: if boss {
                1.3
            } else {
                0.95 + randf(&mut self.seed) * 1.1
            },
            touch_cd: 0.0,
            orbit_cd: 0.0,
            hit_flash: 0.0,
            slow_t: 0.0,
            burn_t: 0.0,
            poison_t: 0.0,
            wet_t: 0.0,
            shock_t: 0.0,
            chill_t: 0.0,
            chill_stacks: 0,
            freeze_t: 0.0,
            reaction_cd: 0.0,
            dot_cd: 0.5,
            face: if x >= self.x { -1.0 } else { 1.0 },
            aim_x: self.x,
            aim_y: self.y,
            boss_phase: 0,
            spiral_angle: 0.0,
            burst_left: 0,
            burst_cd: 0.0,
            shield: shield_max,
            shield_max,
            weak_mask,
            break_t: 0.0,
            shield_icd: 0.0,
            treasure: false,
            roaming: false,
            shiny: false,
            nature: 0,
            apex_lord: None,
            apex_p2: false,
            molten_armor: false,
            channel_t: 0.0,
            channel_kind: 0,
            vuln_t: 0.0,
            mark_t: 0.0,
            fragment: false,
            swarm: false,
            bounty: false,
        });
    }

    pub fn spawn_drop(&mut self, kind: u8, value: u32, x: f32, y: f32, tier: u8) {
        if self.run.drops.len() >= 176 && kind == 0 {
            if let Some(d) = self.run.drops.iter_mut().filter(|d| d.kind == 0)
                .min_by(|a,b| (a.x-x).hypot(a.y-y).total_cmp(&(b.x-x).hypot(b.y-y))) {
                d.value += value;
                d.age = 0.0;
                return;
            }
        }
        self.serial += 1;
        self.run.drops.push(DropItem {
            uid: self.serial,
            kind,
            value,
            x,
            y,
            age: 0.0,
            tier,
            magnet: false,
        });
    }

    pub fn tick(&mut self, dt_raw: f32, mx: f32, my: f32, dash: bool) -> Vec<String> {
        let mut events = vec![];
        self.run.fx.clear();
        self.run.moves.clear();
        let dt = dt_raw.clamp(0.0, 0.05);
        if dt <= 0.0 {
            return events;
        }
        if self.run.last_portal_prompt > 0.0 {
            self.run.last_portal_prompt = (self.run.last_portal_prompt - dt).max(0.0);
        }

        if !is_wild_map(self.map) || self.run.status == RunStatus::Fighting {
            self.minutes = (self.minutes + dt * 2.2) % 1440.0;
        }

        if is_wild_map(self.map) && self.run.status != RunStatus::Fighting {
            return events;
        }

        let stats = self.stats();
        let mut in_x = mx;
        let mut in_y = my;
        let mag = in_x.hypot(in_y);
        if mag > 1.0 {
            in_x /= mag;
            in_y /= mag;
        }

        for t_ref in [
            &mut self.run.dash_cd,
            &mut self.run.switch_cd,
            &mut self.run.invuln,
            &mut self.run.haste_t,
            &mut self.run.tag_buff_t,
            &mut self.run.tag_cd,
            &mut self.run.graze_cd,
            &mut self.run.perfect_dash_cd,
            &mut self.run.ult_cdr_t,
            &mut self.run.phenomenon_t,
            &mut self.run.obelisk_surge_t,
            &mut self.run.tempo_crit_t,
            &mut self.run.relay_atk_t,
            &mut self.run.break_crit_icd,
        ] {
            if *t_ref > 0.0 {
                *t_ref = (*t_ref - dt).max(0.0);
            }
        }
        if self.run.phenomenon_t <= 0.0 && self.run.phenomenon != 0 {
            self.run.phenomenon = 0;
        }
        if self.run.hit_flash > 0.0 {
            self.run.hit_flash = (self.run.hit_flash - dt * 5.0).max(0.0);
        }
        if self.run.cast_pulse > 0.0 {
            self.run.cast_pulse = (self.run.cast_pulse - dt * 4.5).max(0.0);
        }

        if dash && is_wild_map(self.map) && self.run.status == RunStatus::Fighting && self.run.dash_cd <= 0.0 {
            self.run.dash_cd = stats.dash_cd_max;
            let guard = self.path_rank(1);
            if guard > 0 {
                let shield = 1.0 + guard as f32;
                self.run.shield_hp = self.run.shield_hp.max((self.run.shield_hp + shield).min(shield * 3.0));
            }
            self.run.dash_t = 0.19;
            self.run.invuln = self.run.invuln.max(0.26);
            self.on_awaken_dash(&stats);
            if mag > 0.15 {
                self.run.dash_dx = in_x;
                self.run.dash_dy = in_y;
            } else {
                let (dx, dy) = DIR[self.face.min(3)];
                self.run.dash_dx = dx as f32;
                self.run.dash_dy = dy as f32;
            }
            self.run.fx.push(FxEvent {
                kind: 4,
                element: 5,
                x: self.x,
                y: self.y,
                radius: 0.9,
                ..Default::default()
            });
            // Zephyr Impulse passive or Phantom Boots relic: wind pulse ring on dash
            if stats.dash_pulse_lv > 0.0 || self.relic_count(22) > 0 {
                let r = (2.4 + 0.35 * stats.dash_pulse_lv) * stats.area_mult;
                let dmg = (16.0 + 9.0 * stats.dash_pulse_lv) * stats.dmg_mult;
                self.run.hazards.push(Hazard {
                    source: MoveSource::counter(),
                    kind: 4,
                    element: 5,
                    x: self.x,
                    y: self.y,
                    radius: r,
                    damage: dmg,
                    duration: 0.38,
                    clear_bullets: false,
                    ..Default::default()
                });
            }
            // Tempo 4pc: every 3rd graze/dash fires 3 piercing wind blades
            if self.relic_tag_counts()[3] >= 4 {
                self.run.graze_proc += 1;
                if self.run.graze_proc % 3 == 0 {
                    let base = self.nearest_enemy(12.0)
                        .map(|(_, tx, ty)| (ty - self.y).atan2(tx - self.x))
                        .unwrap_or_else(|| self.run.dash_dy.atan2(self.run.dash_dx));
                    for off in [-0.28f32, 0.0, 0.28] {
                        let a = base + off;
                        self.push_bullet(Bullet {
                            source: MoveSource::counter(),
                            enemy: false,
                            style: 4,
                            element: 5,
                            x: self.x,
                            y: self.y,
                            vx: a.cos() * 12.0,
                            vy: a.sin() * 12.0,
                            radius: 0.34,
                            damage: 20.0 * stats.dmg_mult,
                            pierce: 4,
                            max_age: 1.1,
                            knockback: 0.5,
                            ..Default::default()
                        });
                    }
                }
            }
        }

        let (vx, vy, moving) = if self.run.dash_t > 0.0 {
            self.run.dash_t = (self.run.dash_t - dt).max(0.0);
            let ice_boost = if self.map == BIOME_FROST { 1.22 } else { 1.0 };
            let s = stats.move_speed * 2.55 * ice_boost;
            (self.run.dash_dx * s, self.run.dash_dy * s, true)
        } else {
            let s = if is_wild_map(self.map) { stats.move_speed } else { 4.2 };
            (in_x * s, in_y * s, mag > 0.08)
        };
        self.run.moving = moving;
        if moving {
            self.run.move_ramp = (self.run.move_ramp + dt * 0.45).min(1.0);
            if vx.abs() > vy.abs() {
                self.face = if vx < 0.0 { 1 } else { 2 };
            } else {
                self.face = if vy < 0.0 { 3 } else { 0 };
            }
        } else {
            self.run.move_ramp = (self.run.move_ramp - dt * 0.85).max(0.0);
        }

        let map_ref = &data().maps[self.map];
        let mut nx = self.x + vx * dt;
        let mut ny = self.y;
        resolve_tile_collisions(map_ref, &mut nx, &mut ny, PLAYER_RADIUS, false);
        ny += vy * dt;
        resolve_tile_collisions(map_ref, &mut nx, &mut ny, PLAYER_RADIUS, false);
        self.x = nx;
        self.y = ny;

        if self.map == 0 {
            if (self.x - 9.0).abs() <= 0.65 && self.y <= 3.72 {
                self.map = 1;
                self.x = 5.0;
                self.y = 5.8;
                self.face = 3;
                events.push(data().maps[1].name.clone());
                return events;
            }
            if self.x >= 19.35 && (7.2..=8.8).contains(&self.y) {
                if self.team.is_empty() {
                    self.x = 19.2;
                    if self.run.last_portal_prompt <= 0.0 {
                        self.run.last_portal_prompt = 1.5;
                        events.push("Choose".into());
                    }
                    return events;
                }
                self.enter_wild();
                events.push(data().maps[2].name.clone());
                return events;
            }
            return events;
        }
        if self.map == 1 {
            if (self.x - 5.0).abs() <= 0.75 && self.y >= 6.28 {
                self.map = 0;
                self.x = 9.0;
                self.y = 4.45;
                self.face = 0;
                events.push(data().maps[0].name.clone());
            }
            return events;
        }

        if self.x <= 0.75 && (11.2..=12.8).contains(&self.y) {
            self.return_village();
            events.push(data().maps[0].name.clone());
            return events;
        }

        // === Wild Survivor Simulation ===
        let prev_elapsed = self.run.elapsed;
        self.run.elapsed += dt;
        self.run.shift.tick(dt);
        if self.run.elapsed > self.best_time {
            self.best_time = self.run.elapsed;
        }
        let prev_wave = self.run.wave;
        self.run.wave = 1 + (self.run.elapsed / 40.0) as u32;
        if !self.run.endless {
            if prev_wave < 3 && self.run.wave == 3 && (self.run.milestone_drafts_mask & 1) == 0 {
                self.run.milestone_drafts_mask |= 1;
                self.run.pending_drafts.push(PendingDraft::AwakenInitial);
            } else if prev_wave < 6 && self.run.wave == 6 && (self.run.milestone_drafts_mask & 2) == 0 {
                self.run.milestone_drafts_mask |= 2;
                self.run.pending_drafts.push(PendingDraft::Keystone);
            } else if prev_wave < 10 && self.run.wave == 10 && (self.run.milestone_drafts_mask & 4) == 0 {
                self.run.milestone_drafts_mask |= 4;
                self.run.pending_drafts.push(PendingDraft::Ascendancy);
            }
        } else if self.run.wave > prev_wave && self.run.wave >= 14 && (self.run.wave - 14) % 4 == 0 {
            self.run.pending_drafts.push(PendingDraft::EndlessMutate);
        }
        // Award each deployed spirit once for a completed wave in the main eight minutes.
        if self.run.wave > prev_wave && self.run.wave <= 13 {
            for m in &self.team {
                self.meta.roster[m.id].practice += 1;
                if let Some(points) = &mut self.run.earned_practice {
                    points[m.id] += 1;
                }
            }
        }
        if self.run.wave > prev_wave {
            if self.relic_count(16) > 0 {
                self.add_shield(16.0);
            }
            if self.relic_count(10) > 0 {
                // Relic 10: Horn of Plenty — heal 15% squad HP & magnetize XP gems
                for m in &mut self.team {
                    if m.hp > 0 {
                        let h = ((m.max as f32) * 0.15 * stats.heal_mult).ceil() as i32;
                        m.hp = (m.hp + h).min(m.max);
                    }
                }
                for d in &mut self.run.drops {
                    if d.kind == 0 {
                        d.magnet = true;
                    }
                }
            }
        }
        if self.run.wave > self.meta.best_wave {
            self.meta.best_wave = self.run.wave;
        }
        // Passive gentle resonance trickle
        self.run.resonance = (self.run.resonance + dt * 1.4 * stats.res_mult).min(100.0);

        // Assist Switch passive charge for bench spirits
        self.tick_terrain(dt);
        if self.run.context_cd > 0.0 {
            self.run.context_cd = (self.run.context_cd - dt).max(0.0);
        }
        self.tick_biome_systems(dt, &mut events);
        self.tick_bond_companions(dt);
        let n_assist = self
            .active_mon()
            .and_then(|m| self.meta.roster[m.id].equipped_nature)
            .and_then(|n| data().natures.get(n as usize))
            .map_or(1.0, |n| n.assist_mult);
        let syns = self.active_synergies();
        let tags = self.relic_tag_counts();
        let assist_mult = (if syns.contains(&0) { 1.25 } else { 1.0 })
            * (if self.relic_count(2) > 0 { 1.50 } else { 1.0 })
            * (if self.relic_count(23) > 0 { 1.35 } else { 1.0 })
            * (if tags[4] >= 2 { 1.30 } else { 1.0 })
            * (if self.run.terrain.lantern_active { 1.30 } else { 1.0 })
            * n_assist;
        for i in 0..self.team.len().min(6) {
            if i != self.active && self.team[i].hp > 0 {
                self.run.assist_charge[i] = (self.run.assist_charge[i] + 10.0 * dt * assist_mult).min(100.0);
            }
        }

        // Relic 12: Basalt Bulwark — gain 20 shield every 12s
        if self.relic_count(12) > 0 {
            self.run.bulwark_cd -= dt;
            if self.run.bulwark_cd <= 0.0 {
                self.run.bulwark_cd = 12.0;
                self.add_shield(20.0);
                self.run.fx.push(FxEvent {
                    kind: 4,
                    element: 4,
                    x: self.x,
                    y: self.y,
                    radius: 1.5,
                    ..Default::default()
                });
            }
        }
        // Passive 10: Aegis Weave — periodic shield every 14s
        if let Some(p) = self.run.passive_skills.iter().find(|x| x.id == 10) {
            let amt = 8.0 * p.level as f32;
            self.run.aegis_weave_cd -= dt;
            if self.run.aegis_weave_cd <= 0.0 {
                self.run.aegis_weave_cd = 14.0;
                self.add_shield(amt);
                self.run.fx.push(FxEvent {
                    kind: 4,
                    element: 6,
                    x: self.x,
                    y: self.y,
                    radius: 1.35,
                    ..Default::default()
                });
            }
        }
        // Relic 27 (Aegis Sovereign) & Cursed Relic 31 (Hollow Carapace) — +35 shield every 10s each
        if self.relic_count(27) > 0 || self.relic_count(31) > 0 {
            self.run.hollow_cd -= dt;
            if self.run.hollow_cd <= 0.0 {
                self.run.hollow_cd = 10.0;
                let amt = (if self.relic_count(27) > 0 { 35.0 } else { 0.0 })
                    + (if self.relic_count(31) > 0 { 35.0 } else { 0.0 });
                self.add_shield(amt);
                self.run.fx.push(FxEvent {
                    kind: 4,
                    element: 6,
                    x: self.x,
                    y: self.y,
                    radius: 1.7,
                    ..Default::default()
                });
            }
        }

        // Elemental Shrine charging
        if self.run.shrine_active {
            let d = (self.x - self.run.shrine_x).hypot(self.y - self.run.shrine_y);
            if d <= 2.3 {
                self.run.shrine_prog = (self.run.shrine_prog + dt / 4.5).min(1.0);
                if self.run.shrine_prog >= 1.0 {
                    self.run.shrine_active = false;
                    self.run.shrine_prog = 0.0;
                    for m in &mut self.team {
                        if m.hp > 0 {
                            let h = ((m.max as f32) * 0.25 * stats.heal_mult).ceil() as i32;
                            m.hp = (m.hp + h).min(m.max);
                        }
                    }
                    self.run.fx.push(FxEvent {
                        kind: 13,
                        element: self.run.shrine_elem,
                        x: self.run.shrine_x,
                        y: self.run.shrine_y,
                        radius: 4.5,
                        ..Default::default()
                    });
                    self.open_relic_draft_tier(if self.run.wave >= 4 { 1 } else { 0 });
                    events.push("Elemental Shrine!".into());
                }
            }
        }

        // Phenomenon: Starfall Storm periodic meteors on random alive enemies (every 1.5s)
        if self.run.phenomenon == 1
            && self.run.phenomenon_t > 0.0
            && ((prev_elapsed / 1.5) as u32) != ((self.run.elapsed / 1.5) as u32)
        {
            let alive_indices: Vec<usize> = self
                .run
                .enemies
                .iter()
                .enumerate()
                .filter(|(_, e)| e.hp > 0.0)
                .map(|(i, _)| i)
                .collect();
            if !alive_indices.is_empty() && self.run.hazards.len() < 40 {
                let pick = alive_indices[roll(&mut self.seed, alive_indices.len() as u32) as usize];
                let (ex, ey) = (self.run.enemies[pick].x, self.run.enemies[pick].y);
                self.run.hazards.push(Hazard {
                    source: MoveSource::skill(7, 1),
                    kind: 1,
                    element: 7,
                    x: ex,
                    y: ey,
                    x2: 0.0,
                    y2: 0.0,
                    radius: 1.9,
                    damage: 34.0 * stats.dmg_mult,
                    age: 0.0,
                    duration: 0.75,
                    tick_cd: 0.0,
                    triggered: false,
                    clear_bullets: false,
                });
            }
        }

        if stats.hp_regen > 0.0 && self.active < self.team.len() && self.team[self.active].hp > 0 {
            self.run.regen_acc += (stats.hp_regen / stats.max_hp_mult) * dt;
            if self.run.regen_acc >= 1.0 {
                let h = self.run.regen_acc.floor() as i32;
                self.run.regen_acc -= h as f32;
                let m = &mut self.team[self.active];
                m.hp = (m.hp + h).min(m.max);
            }
        }
        for i in 0..self.team.len().min(6) {
            if i != self.active && self.team[i].hp > 0 && self.team[i].hp < self.team[i].max {
                self.run.bench_regen_acc[i] += stats.bench_heal_rate * dt;
                if self.run.bench_regen_acc[i] >= 1.0 {
                    let h = self.run.bench_regen_acc[i].floor() as i32;
                    self.run.bench_regen_acc[i] -= h as f32;
                    self.team[i].hp = (self.team[i].hp + h).min(self.team[i].max);
                }
            }
        }

        if self.run.dash_t > 0.0 && self.active_mon().is_some_and(|m| m.id == 8)
            && !self.run.hazards.iter().any(|h| h.kind == 1 && h.element == 0 && h.age < 0.085) {
            self.fire_trail(14.0 * stats.dmg_mult, self.team[self.active].evo);
        }
        self.tick_spawning(dt, &mut events);
        let lead = stats.move_speed * 0.4;
        self.tick_affixes(dt, (self.x + in_x * lead, self.y + in_y * lead));
        if self.auto_cast && self.run.status == RunStatus::Fighting {
            self.tick_auto_cast(dt, &mut events);
        }
        self.tick_player_weapons(dt, &stats);
        self.tick_bullets(dt, &stats);
        self.tick_hazards(dt, &stats);
        self.tick_poi(dt, &stats, &mut events);
        self.tick_keystone_and_awaken_timers(dt, &stats, &mut events);
        self.flush_pending_draft();
        if self.run.status == RunStatus::Fighting {
            self.tick_extraction(dt, &mut events);
        }
        if self.run.status != RunStatus::Victory {
            self.tick_enemies(dt, &stats);
            self.cleanup_dead_enemies(&mut events);
        }
        if self.run.status == RunStatus::Fighting {
            self.tick_drops(dt, &stats, &mut events);
        }

        if self.run.status == RunStatus::Fighting && self.run.run_xp >= self.xp_next() {
            self.trigger_level_up();
        }

        events
    }

    fn tick_auto_cast(&mut self, dt: f32, events: &mut Vec<String>) {
        self.run.auto_assist_cd = (self.run.auto_assist_cd - dt).max(0.0);

        // 1. Auto Resonance Burst when full and combat is active nearby
        if self.run.resonance >= 100.0
            && (self.nearest_enemy(9.5).is_some()
                || self.run.enemies.iter().any(|e| e.boss && e.hp > 0.0))
        {
            let mut ev = self.trigger_ultimate();
            events.append(&mut ev);
        }

        // 2. Auto Assist Switch: safe HP check + prefer matching unbroken boss weakness
        if self.run.switch_cd <= 0.0
            && self.run.auto_assist_cd <= 0.0
            && self.team.len() > 1
            && self.nearest_enemy(8.5).is_some()
        {
            let Some(act) = self.team.get(self.active) else {
                return;
            };
            let cur_pct = act.hp as f32 / act.max.max(1) as f32;
            let weak_mask = self
                .run
                .enemies
                .iter()
                .find(|e| (e.boss || e.mini_boss) && e.hp > 0.0 && e.break_t <= 0.0 && e.shield > 0)
                .map(|e| e.weak_mask)
                .unwrap_or(0);
            let mut best: Option<(usize, (u8, i32))> = None;
            for i in 0..self.team.len().min(6) {
                if i == self.active {
                    continue;
                }
                let m = &self.team[i];
                if m.hp <= 0 || self.run.assist_charge[i] < 100.0 {
                    continue;
                }
                let pct = m.hp as f32 / m.max.max(1) as f32;
                if pct < 0.35 && pct <= cur_pct {
                    continue;
                }
                let kind = data().species[m.id].kind;
                let weak_match = weak_mask != 0 && (weak_mask & (1u8 << kind)) != 0;
                let score = (weak_match as u8, (pct * 1000.0) as i32);
                if best.is_none_or(|b| score > b.1) {
                    best = Some((i, score));
                }
            }
            if let Some((idx, _)) = best {
                let mut ev = self.switch_spirit(idx);
                events.append(&mut ev);
                self.run.auto_assist_cd = if cur_pct < 0.35 { 1.4 } else { 2.2 };
            }
        }
    }

    fn nearest_enemy(&self, max_dist: f32) -> Option<(usize, f32, f32)> {
        let mut best: Option<(usize, f32, f32, f32)> = None;
        for (i, e) in self.run.enemies.iter().enumerate() {
            if e.hp <= 0.0 {
                continue;
            }
            let d = (e.x - self.x).hypot(e.y - self.y);
            if d <= max_dist && best.is_none_or(|b| d < b.3) {
                best = Some((i, e.x, e.y, d));
            }
        }
        best.map(|(i, x, y, _)| (i, x, y))
    }

    fn tick_player_weapons(&mut self, dt: f32, stats: &Stats) {
        let Some(mon) = self.active_mon() else {
            return;
        };
        let sp = mon.id;
        let evo = mon.evo;
        let sp_kind = self.buddy_element(sp);
        let base_atk = data().species[sp].stats[1].max(data().species[sp].stats[3]) as f32;
        let power_base = (base_atk + mon.level as f32 * 1.4) * stats.dmg_mult;

        // 1. Spirit Signature Auto-Attack (evolves at St.1 and St.2 + 3-hit combo finisher!)
        self.run.basic_cd -= dt;
        if self.run.basic_cd <= 0.0 {
            if let Some((target_idx, tx, ty)) = self.nearest_enemy(8.0) {
                let ang = (ty - self.y).atan2(tx - self.x);
                self.run.basic_count = self.run.basic_count.wrapping_add(1);
                let finisher = self.run.basic_count % 3 == 0;
                let source = MoveSource::spirit(sp, evo, finisher as u8);
                if finisher {
                    let echo = self.path_rank(0);
                    if echo > 0 {
                        self.run.hazards.push(field(source, 1, sp_kind, tx, ty, 1.4 + echo as f32 * 0.15,
                            power_base * (0.25 + echo as f32 * 0.15), 0.22));
                    }
                    self.run.cast_pulse = 1.0;
                    let dx = ang.cos();
                    let dy = ang.sin();
                    match sp {
                        0 => {
                            // A short-range flare opens a way through encircling mobs.
                            self.run.hazards.push(field(source, 1, 0, self.x, self.y,
                                2.8 * stats.area_mult, power_base * 1.5, 0.12));
                        }
                        1 => {
                            // Dewfin finisher: piercing tidal jet
                            self.fire_line_beam(
                                self.x,
                                self.y,
                                self.x + dx * 8.5,
                                self.y + dy * 8.5,
                                0.72,
                                power_base * 1.15,
                                1,
                                false,
                                source,
                            );
                        }
                        2 => {
                            // Briar finisher: vine crescent cleave
                            self.fire_crescent_slash(
                                self.x,
                                self.y,
                                dx,
                                dy,
                                2.6 * stats.area_mult,
                                0.05,
                                power_base * 1.2,
                                2,
                                false,
                                false,
                                source,
                            );
                        }
                        4 => {
                            // Craglet finisher: seismic shockwave
                            self.run.moves.push(source.impact(4, self.x, self.y, 2.4 * stats.area_mult));
                            self.run.fx.push(FxEvent {
                                kind: 3,
                                element: 4,
                                x: self.x,
                                y: self.y,
                                radius: 2.4 * stats.area_mult,
                                ..Default::default()
                            });
                            let mut hits = vec![];
                            for (ei, e) in self.run.enemies.iter().enumerate() {
                                if e.hp > 0.0 && (e.x - self.x).hypot(e.y - self.y) <= 2.4 * stats.area_mult {
                                    hits.push(ei);
                                }
                            }
                            for ei in hits {
                                self.apply_enemy_damage_from(ei, power_base * 1.15, 4, false, DamageSource::Spirit(sp));
                            }
                        }
                        6 => {
                            // Frostel finisher: frost nova ring
                            self.run.moves.push(source.impact(6, self.x, self.y, 2.6 * stats.area_mult));
                            self.run.fx.push(FxEvent {
                                kind: 4,
                                element: 6,
                                x: self.x,
                                y: self.y,
                                radius: 2.6 * stats.area_mult,
                                ..Default::default()
                            });
                            let mut hits = vec![];
                            for (ei, e) in self.run.enemies.iter().enumerate() {
                                if e.hp > 0.0 && (e.x - self.x).hypot(e.y - self.y) <= 2.6 * stats.area_mult {
                                    hits.push(ei);
                                }
                            }
                            for ei in hits {
                                self.apply_chill(ei, stats);
                                self.apply_enemy_damage_from(ei, power_base * 0.9, 6, false, DamageSource::Spirit(sp));
                            }
                        }
                        7 => {
                            // Luminel finisher: piercing golden light beam
                            self.fire_line_beam(
                                self.x,
                                self.y,
                                self.x + dx * 9.5,
                                self.y + dy * 9.5,
                                0.65,
                                power_base * 1.2,
                                7,
                                false,
                                source,
                            );
                        }
                        _ => {}
                    }
                } else {
                    self.run.cast_pulse = self.run.cast_pulse.max(0.45);
                }
                match sp {
                    8..=19 => self.signature(sp, evo, ang, finisher, power_base, stats),
                    0 => {
                        self.run.basic_cd = (0.68 - evo as f32 * 0.05) * stats.cdr;
                        let count = 1 + stats.extra_proj + evo as i32;
                        for k in 0..count {
                            let off = (k as f32 - (count - 1) as f32 * 0.5) * 0.14;
                            let a = ang + off;
                            self.push_bullet(Bullet {
                                source,
                                uid: 0,
                                enemy: false,
                                style: 0,
                                element: 0,
                                x: self.x,
                                y: self.y,
                                vx: a.cos() * 11.5,
                                vy: a.sin() * 11.5,
                                radius: (0.28 + evo as f32 * 0.04) * stats.area_mult,
                                damage: power_base * 1.18,
                                pierce: if evo >= 2 { 2 } else { 1 },
                                age: 0.0,
                                max_age: 1.25,
                                boomerang: false,
                                hit_uids: vec![],
                                chill: false,
                                burn: true,
                                poison: false,
                                knockback: 0.5,
                                splash: (if finisher { 2.35 } else { 1.35 } + evo as f32 * 0.25) * stats.area_mult,
                                grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                            });
                        }
                    }
                    1 => {
                        self.run.basic_cd = (0.76 - evo as f32 * 0.04) * stats.cdr;
                        let count = 3 + stats.extra_proj + evo as i32;
                        for k in 0..count {
                            let off = (k as f32 - (count - 1) as f32 * 0.5) * 0.16;
                            let a = ang + off;
                            self.push_bullet(Bullet {
                                source,
                                uid: 0,
                                enemy: false,
                                style: 1,
                                element: 1,
                                x: self.x,
                                y: self.y,
                                vx: a.cos() * 10.8,
                                vy: a.sin() * 10.8,
                                radius: 0.25 * stats.area_mult,
                                damage: power_base * 0.85,
                                pierce: 1 + evo,
                                age: 0.0,
                                max_age: 1.18,
                                boomerang: false,
                                hit_uids: vec![],
                                chill: false,
                                burn: false,
                                poison: false,
                                knockback: 0.65,
                                splash: if evo >= 1 { 0.85 * stats.area_mult } else { 0.0 },
                                grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                            });
                        }
                    }
                    2 => {
                        self.run.basic_cd = (0.64 - evo as f32 * 0.04) * stats.cdr;
                        let count = 1 + stats.extra_proj + evo as i32;
                        for k in 0..count {
                            let off = (k as f32 - (count - 1) as f32 * 0.5) * 0.13;
                            let a = ang + off;
                            self.push_bullet(Bullet {
                                source,
                                uid: 0,
                                enemy: false,
                                style: 1,
                                element: 2,
                                x: self.x,
                                y: self.y,
                                vx: a.cos() * 13.0,
                                vy: a.sin() * 13.0,
                                radius: 0.25 * stats.area_mult,
                                damage: power_base * 1.05,
                                pierce: 2 + evo,
                                age: 0.0,
                                max_age: 1.2,
                                boomerang: false,
                                hit_uids: vec![],
                                chill: false,
                                burn: false,
                                poison: true,
                                knockback: 0.3,
                                splash: 0.0,
                                grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                            });
                        }
                    }
                    3 => {
                        self.run.basic_cd = (0.72 - evo as f32 * 0.05) * stats.cdr;
                        let bounces = (2 + stats.extra_proj + evo as i32) as usize;
                        let mut visited = vec![self.run.enemies[target_idx].uid];
                        let mut cur_x = self.x;
                        let mut cur_y = self.y;
                        let mut cur_idx = Some(target_idx);
                        for hop in 0..=bounces {
                            let Some(idx) = cur_idx else { break };
                            let ex = self.run.enemies[idx].x;
                            let ey = self.run.enemies[idx].y;
                            self.run.moves.push(source.beam(3, (cur_x, cur_y), (ex, ey), 0.15));
                            self.run.fx.push(FxEvent {
                                kind: 1,
                                element: 3,
                                x: cur_x,
                                y: cur_y,
                                x2: ex,
                                y2: ey,
                                radius: 0.15,
                                value: 0.0,
                            });
                            let mult = 1.0 - hop as f32 * 0.1;
                            self.apply_enemy_damage_from(idx, power_base * 1.08 * mult, 3, false, DamageSource::Spirit(sp));
                            self.run.enemies[idx].slow_t = self.run.enemies[idx].slow_t.max(0.45);
                            cur_x = ex;
                            cur_y = ey;
                            cur_idx = self
                                .run
                                .enemies
                                .iter()
                                .enumerate()
                                .filter(|(_, e)| {
                                    e.hp > 0.0
                                        && !visited.contains(&e.uid)
                                        && (e.x - cur_x).hypot(e.y - cur_y) <= 4.0
                                })
                                .min_by(|a, b| {
                                    let da = (a.1.x - cur_x).hypot(a.1.y - cur_y);
                                    let db = (b.1.x - cur_x).hypot(b.1.y - cur_y);
                                    da.total_cmp(&db)
                                })
                                .map(|(i, e)| {
                                    visited.push(e.uid);
                                    i
                                });
                        }
                    }
                    4 => {
                        self.run.basic_cd = (0.94 - evo as f32 * 0.06) * stats.cdr;
                        let count = 1 + (stats.extra_proj + evo as i32) / 2;
                        for k in 0..count {
                            let off = (k as f32 - (count - 1) as f32 * 0.5) * 0.22;
                            let a = ang + off;
                            self.push_bullet(Bullet {
                                source,
                                uid: 0,
                                enemy: false,
                                style: 3,
                                element: 4,
                                x: self.x,
                                y: self.y,
                                vx: a.cos() * 8.8,
                                vy: a.sin() * 8.8,
                                radius: (0.36 + evo as f32 * 0.05) * stats.area_mult,
                                damage: power_base * 1.55,
                                pierce: 1,
                                age: 0.0,
                                max_age: 1.4,
                                boomerang: false,
                                hit_uids: vec![],
                                chill: false,
                                burn: false,
                                poison: false,
                                knockback: 1.4 + 0.35 * stats.trait_scale,
                                splash: (1.75 + evo as f32 * 0.35) * stats.area_mult,
                                grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                            });
                        }
                    }
                    5 => {
                        self.run.basic_cd = (0.55 - evo as f32 * 0.04) * stats.cdr;
                        let count = 2 + stats.extra_proj + evo as i32;
                        for k in 0..count {
                            let off = (k as f32 - (count - 1) as f32 * 0.5) * 0.16;
                            let a = ang + off;
                            self.push_bullet(Bullet {
                                source,
                                uid: 0,
                                enemy: false,
                                style: 4,
                                element: 5,
                                x: self.x,
                                y: self.y,
                                vx: a.cos() * 14.5,
                                vy: a.sin() * 14.5,
                                radius: 0.24 * stats.area_mult,
                                damage: power_base * 0.92,
                                pierce: 3 + evo,
                                age: 0.0,
                                max_age: 1.0,
                                boomerang: evo >= 2,
                                hit_uids: vec![],
                                chill: false,
                                burn: false,
                                poison: false,
                                knockback: 0.35,
                                splash: 0.0,
                                grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                            });
                        }
                    }
                    6 => {
                        // Frostel chilling icicle fan
                        self.run.basic_cd = (0.68 - evo as f32 * 0.04) * stats.cdr;
                        let count = 2 + stats.extra_proj + evo as i32;
                        for k in 0..count {
                            let off = (k as f32 - (count - 1) as f32 * 0.5) * 0.18;
                            let a = ang + off;
                            self.push_bullet(Bullet {
                                source,
                                uid: 0,
                                enemy: false,
                                style: 5,
                                element: 6,
                                x: self.x,
                                y: self.y,
                                vx: a.cos() * 11.8,
                                vy: a.sin() * 11.8,
                                radius: 0.25 * stats.area_mult,
                                damage: power_base * 1.0,
                                pierce: 1 + evo,
                                age: 0.0,
                                max_age: 1.15,
                                boomerang: false,
                                hit_uids: vec![],
                                chill: true,
                                burn: false,
                                poison: false,
                                knockback: 0.25,
                                splash: if evo >= 2 { 1.0 } else { 0.0 },
                                grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                            });
                        }
                    }
                    _ => {
                        // Luminel radiant prism lance
                        self.run.basic_cd = (0.62 - evo as f32 * 0.04) * stats.cdr;
                        let count = 1 + stats.extra_proj + evo as i32;
                        for k in 0..count {
                            let off = (k as f32 - (count - 1) as f32 * 0.5) * 0.15;
                            let a = ang + off;
                            self.push_bullet(Bullet {
                                source,
                                uid: 0,
                                enemy: false,
                                style: 0,
                                element: sp_kind,
                                x: self.x,
                                y: self.y,
                                vx: a.cos() * 13.8,
                                vy: a.sin() * 13.8,
                                radius: 0.26 * stats.area_mult,
                                damage: power_base * 1.15,
                                pierce: 2 + evo,
                                age: 0.0,
                                max_age: 1.2,
                                boomerang: false,
                                hit_uids: vec![],
                                chill: false,
                                burn: false,
                                poison: false,
                                knockback: 0.35,
                                splash: 0.9 * stats.area_mult,
                                grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                            });
                        }
                    }
                }
            }
        }

        // 2. Active Skills Auto-Casting (supports Lv.6 Super Evolutions!)
        let n_slots = self.run.active_skills.len();
        for s_idx in 0..n_slots {
            let (id, lv, mut cd, mut phase) = {
                let s = &self.run.active_skills[s_idx];
                (s.id, s.level, s.cd, s.phase)
            };
            let def = &data().active_skills[id];
            let skill_dmg = def.power * (1.0 + 0.28 * (lv.saturating_sub(1)) as f32) * stats.dmg_mult;
            let evolved = lv >= 6;
            if id == 0 {
                // Flame Orbit / Solar Corona
                phase = (phase + (if evolved { 4.2 } else { 3.1 + 0.25 * lv as f32 }) * dt) % TAU;
                let orbs = if evolved {
                    8 + stats.extra_proj as usize
                } else {
                    (2 + lv as i32 + stats.extra_proj) as usize
                };
                let radius = (if evolved { 2.75 } else { 1.85 + 0.16 * lv as f32 }) * stats.area_mult;
                let hit_r = 0.65 * stats.area_mult;
                let mut hits = vec![];
                for oi in 0..orbs {
                    let ang = phase + (oi as f32 * TAU) / orbs as f32;
                    let ox = self.x + ang.cos() * radius;
                    let oy = self.y + ang.sin() * radius;
                    for (ei, e) in self.run.enemies.iter().enumerate() {
                        if e.hp > 0.0
                            && e.orbit_cd <= 0.0
                            && (e.x - ox).hypot(e.y - oy) <= hit_r + if e.boss { 0.7 } else { 0.32 }
                        {
                            hits.push((ei, e.x - self.x, e.y - self.y));
                        }
                    }
                }
                for (ei, dx, dy) in hits {
                    if self.run.enemies[ei].orbit_cd <= 0.0 {
                        self.run.enemies[ei].orbit_cd = if evolved { 0.22 } else { 0.35 };
                        let d = dx.hypot(dy).max(0.1);
                        if !self.run.enemies[ei].boss {
                            self.run.enemies[ei].vx += (dx / d) * 3.8;
                            self.run.enemies[ei].vy += (dy / d) * 3.8;
                        }
                        self.run.enemies[ei].burn_t = self.run.enemies[ei].burn_t.max(1.8);
                        self.run.moves.push(MoveSource::skill(id, lv).impact(0, self.run.enemies[ei].x, self.run.enemies[ei].y, hit_r));
                        self.apply_enemy_damage_from(ei, skill_dmg, 0, false, DamageSource::ActiveSkill(id));
                    }
                }
                if evolved {
                    cd -= dt;
                    if cd <= 0.0 {
                        cd = 1.6 * stats.cdr;
                        for k in 0..4 {
                            let a = phase + (k as f32 * TAU) / 4.0;
                            self.push_bullet(Bullet {
                                source: MoveSource::skill(id, lv),
                                uid: 0,
                                enemy: false,
                                style: 0,
                                element: 0,
                                x: self.x + a.cos() * radius,
                                y: self.y + a.sin() * radius,
                                vx: a.cos() * 9.5,
                                vy: a.sin() * 9.5,
                                radius: 0.28,
                                damage: skill_dmg * 0.85,
                                pierce: 1,
                                age: 0.0,
                                max_age: 1.0,
                                boomerang: false,
                                hit_uids: vec![],
                                chill: false,
                                burn: true,
                                poison: false,
                                knockback: 0.5,
                                splash: 1.1,
                                grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                            });
                        }
                    }
                }
                self.run.active_skills[s_idx].phase = phase;
                self.run.active_skills[s_idx].cd = cd;
                continue;
            }
            if id == 14 {
                // Crystal Aegis / Bastion Monolith: orbiting bullet-intercepting stone prisms
                let max_orbs: u8 = if evolved { 4 } else { 2 };
                self.run.crystal_max_orbs = max_orbs;
                self.run.crystal_phase = (self.run.crystal_phase + (if evolved { 3.2 } else { 2.4 }) * dt) % TAU;
                if self.run.crystal_orbs < max_orbs {
                    self.run.crystal_regen_cd -= dt;
                    if self.run.crystal_regen_cd <= 0.0 {
                        self.run.crystal_orbs += 1;
                        self.run.crystal_regen_cd = if evolved { 2.2 } else { 3.2 } * stats.cdr;
                    }
                }
                let orb_r = 1.65 * stats.area_mult.min(1.35);
                for oi in 0..self.run.crystal_orbs as usize {
                    let ang = self.run.crystal_phase + (oi as f32 * TAU) / (self.run.crystal_orbs.max(1) as f32);
                    let ox = self.x + ang.cos() * orb_r;
                    let oy = self.y + ang.sin() * orb_r;
                    let mut hit_list = vec![];
                    for (ei, e) in self.run.enemies.iter().enumerate() {
                        if e.hp > 0.0 && e.orbit_cd <= 0.0 && (e.x - ox).hypot(e.y - oy) <= 0.65 {
                            hit_list.push(ei);
                        }
                    }
                    for ei in hit_list {
                        self.run.enemies[ei].orbit_cd = 0.45;
                        self.run.moves.push(MoveSource::skill(id, lv).impact(4, ox, oy, 0.65));
                        self.apply_enemy_damage_from(ei, skill_dmg * 0.75, 4, false, DamageSource::ActiveSkill(id));
                    }
                }
                cd -= dt;
                if cd <= 0.0 {
                    let shield_amt = if evolved { 18.0 } else { 10.0 + lv as f32 * 1.5 };
                    self.add_shield(shield_amt);
                    self.run.crystal_orbs = max_orbs;
                    self.run.fx.push(FxEvent {
                        kind: 4,
                        element: 4,
                        x: self.x,
                        y: self.y,
                        radius: orb_r,
                        ..Default::default()
                    });
                    cd = def.cooldown * stats.cdr * if evolved { 0.85 } else { 1.0 };
                }
                self.run.active_skills[s_idx].cd = cd;
                continue;
            }
            cd -= dt;
            if cd <= 0.0 {
                let fired = self.cast_active_skill(id, lv, skill_dmg, stats);
                if fired {
                    self.keystone_echo_cast(id, lv, skill_dmg * 0.9);
                    self.trigger_aegis_shockwave(self.x, self.y, data().active_skills[id].kind, skill_dmg * 0.45);
                }
                if fired {
                    self.run.skill_cast_count += 1;
                    if self.relic_count(11) > 0 && self.run.skill_cast_count % 4 == 0 {
                        self.cast_active_skill(id, lv, skill_dmg * 0.95, stats);
                    }
                }
                cd = if fired {
                    def.cooldown * stats.cdr * if evolved { 0.8 } else { 1.0 }
                } else {
                    0.25
                };
            }
            self.run.active_skills[s_idx].cd = cd;
        }
    }

    fn cast_active_skill(&mut self, id: usize, lv: u8, dmg: f32, stats: &Stats) -> bool {
        let source = MoveSource::skill(id, lv);
        let evolved = lv >= 6;
        if self.run.enemies.is_empty() && !matches!(id, 1 | 6 | 14 | 16 | 17) {
            return false;
        }
        match id {
            1 => {
                // Tide Nova / Abyssal Tide
                let r = (if evolved { 4.8 } else { 2.4 + 0.45 * lv as f32 }) * stats.area_mult;
                self.run.hazards.push(Hazard {
                    source,
                    kind: 4,
                    element: 1,
                    x: self.x,
                    y: self.y,
                    x2: 0.0,
                    y2: 0.0,
                    radius: r,
                    damage: dmg,
                    age: 0.0,
                    duration: if evolved { 0.55 } else { 0.45 },
                    tick_cd: 0.0,
                    triggered: false,
                    clear_bullets: lv >= 2,
                });
                if evolved {
                    if let Some(m) = self.team.get_mut(self.active) {
                        let heal = (2.0 * stats.heal_mult).round().max(1.0) as i32;
                        m.hp = (m.hp + heal).min(m.max);
                    }
                }
                self.run.fx.push(FxEvent {
                    kind: 4,
                    element: 1,
                    x: self.x,
                    y: self.y,
                    radius: r,
                    ..Default::default()
                });
                true
            }
            2 => {
                // Spore Pods / Venom Bloom (vortex pools!)
                let count = (1 + (lv as i32 + 1) / 2 + stats.extra_proj) as usize;
                let mut targets: Vec<(f32, f32)> = self
                    .run
                    .enemies
                    .iter()
                    .filter(|e| e.hp > 0.0)
                    .map(|e| (e.x, e.y))
                    .collect();
                if targets.is_empty() {
                    return false;
                }
                for k in 0..count {
                    let ti = (roll(&mut self.seed, targets.len() as u32) as usize + k) % targets.len();
                    let (tx, ty) = targets.remove(ti.min(targets.len() - 1));
                    self.run.hazards.push(Hazard {
                        source,
                        kind: if evolved { 5 } else { 0 },
                        element: 2,
                        x: tx,
                        y: ty,
                        x2: 0.0,
                        y2: 0.0,
                        radius: (if evolved { 2.45 } else { 1.3 + 0.15 * lv as f32 }) * stats.area_mult,
                        damage: dmg * 0.54,
                        age: 0.0,
                        duration: (if evolved { 4.2 } else { 3.5 }) * stats.hazard_dur_mult,
                        tick_cd: 0.05,
                        triggered: false,
                        clear_bullets: false,
                    });
                    if targets.is_empty() {
                        break;
                    }
                }
                true
            }
            3 => {
                // Thunder Call / Storm Judgment
                let count = (if evolved { 2 } else { 1 } * (1 + lv as i32) + stats.extra_proj) as usize;
                let cands: Vec<usize> = self
                    .run
                    .enemies
                    .iter()
                    .enumerate()
                    .filter(|(_, e)| e.hp > 0.0 && (e.x - self.x).hypot(e.y - self.y) <= 10.0)
                    .map(|(i, _)| i)
                    .collect();
                if cands.is_empty() {
                    return false;
                }
                for _ in 0..count.min(12) {
                    let ei = cands[roll(&mut self.seed, cands.len() as u32) as usize];
                    let (tx, ty) = (self.run.enemies[ei].x, self.run.enemies[ei].y);
                    let aoe = (if evolved { 1.6 } else { 1.1 }) * stats.area_mult;
                    self.run.moves.push(source.impact(3, tx, ty, aoe));
                    self.run.fx.push(FxEvent {
                        kind: 1,
                        element: 3,
                        x: tx,
                        y: ty - 3.6,
                        x2: tx,
                        y2: ty,
                        radius: aoe,
                        ..Default::default()
                    });
                    for j in 0..self.run.enemies.len() {
                        if self.run.enemies[j].hp > 0.0
                            && (self.run.enemies[j].x - tx).hypot(self.run.enemies[j].y - ty) <= aoe
                        {
                            self.run.enemies[j].slow_t = self.run.enemies[j].slow_t.max(0.6);
                            self.apply_enemy_damage_from(j, dmg, 3, false, DamageSource::ActiveSkill(id));
                        }
                    }
                }
                true
            }
            4 => {
                // Quake Slam / Tectonic Rupture
                let count = if evolved {
                    12 + stats.extra_proj as usize
                } else {
                    (4 + lv as i32 + stats.extra_proj) as usize
                };
                if evolved {
                    self.add_shield(6.0);
                }
                let base_ang = randf(&mut self.seed) * TAU;
                for k in 0..count {
                    let a = base_ang + (k as f32 * TAU) / count as f32;
                    self.push_bullet(Bullet {
                        source,
                        uid: 0,
                        enemy: false,
                        style: 3,
                        element: 4,
                        x: self.x,
                        y: self.y,
                        vx: a.cos() * 8.2,
                        vy: a.sin() * 8.2,
                        radius: (if evolved { 0.5 } else { 0.42 }) * stats.area_mult,
                        damage: dmg,
                        pierce: 12,
                        age: 0.0,
                        max_age: 1.15,
                        boomerang: false,
                        hit_uids: vec![],
                        chill: false,
                        burn: false,
                        poison: false,
                        knockback: 1.35 * stats.knockback_mult,
                        splash: 0.0,
                        grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                    });
                }
                self.run.fx.push(FxEvent {
                    kind: 3,
                    element: 4,
                    x: self.x,
                    y: self.y,
                    radius: 1.5 * stats.area_mult,
                    ..Default::default()
                });
                true
            }
            5 => {
                // Gale Boomerang / Skyrender Gale
                let Some((_, tx, ty)) = self.nearest_enemy(11.0) else {
                    return false;
                };
                let ang = (ty - self.y).atan2(tx - self.x);
                let count = if evolved {
                    5 + stats.extra_proj as usize
                } else {
                    (1 + (lv as i32 / 2) + stats.extra_proj) as usize
                };
                for k in 0..count {
                    let off = (k as f32 - (count - 1) as f32 * 0.5) * 0.34;
                    let a = ang + off;
                    self.push_bullet(Bullet {
                        source,
                        uid: 0,
                        enemy: false,
                        style: 4,
                        element: 5,
                        x: self.x,
                        y: self.y,
                        vx: a.cos() * 11.5,
                        vy: a.sin() * 11.5,
                        radius: (if evolved { 0.48 } else { 0.36 }) * stats.area_mult,
                        damage: dmg,
                        pierce: 14,
                        age: 0.0,
                        max_age: 1.45,
                        boomerang: true,
                        hit_uids: vec![],
                        chill: false,
                        burn: false,
                        poison: false,
                        knockback: 0.45 * stats.knockback_mult,
                        splash: 0.0,
                        grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                    });
                }
                true
            }
            6 => {
                // Frost Shards / Blizzard Nova
                let count = if evolved {
                    18 + stats.extra_proj as usize
                } else {
                    (6 + 2 * lv as i32 + stats.extra_proj) as usize
                };
                let base_ang = self.run.elapsed * 0.7;
                for k in 0..count {
                    let a = base_ang + (k as f32 * TAU) / count as f32;
                    self.push_bullet(Bullet {
                        source,
                        uid: 0,
                        enemy: false,
                        style: 5,
                        element: 6,
                        x: self.x,
                        y: self.y,
                        vx: a.cos() * 11.2,
                        vy: a.sin() * 11.2,
                        radius: 0.27 * stats.area_mult,
                        damage: dmg,
                        pierce: if evolved { 4 } else { 2 },
                        age: 0.0,
                        max_age: 1.08,
                        boomerang: false,
                        hit_uids: vec![],
                        chill: true,
                        burn: false,
                        poison: false,
                        knockback: 0.2 * stats.knockback_mult,
                        splash: 0.0,
                        grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                    });
                }
                true
            }
            8 => {
                // Solar Beam / Hyper Prism: piercing laser beam through nearest enemy
                let Some((_, tx, ty)) = self.nearest_enemy(12.0) else {
                    return false;
                };
                self.run.cast_pulse = 1.0;
                let base_ang = (ty - self.y).atan2(tx - self.x);
                let len = 11.5 * stats.area_mult.min(1.4);
                let width = (0.65 + 0.08 * lv as f32) * stats.area_mult;
                if evolved {
                    for off in [-0.26f32, 0.26, std::f32::consts::FRAC_PI_2, -std::f32::consts::FRAC_PI_2] {
                        let a = base_ang + off;
                        self.fire_line_beam(
                            self.x,
                            self.y,
                            self.x + a.cos() * len,
                            self.y + a.sin() * len,
                            width * 1.15,
                            dmg * 1.25,
                            7,
                            false,
                            source,
                        );
                    }
                } else {
                    self.fire_line_beam(
                        self.x,
                        self.y,
                        self.x + base_ang.cos() * len,
                        self.y + base_ang.sin() * len,
                        width,
                        dmg * 1.2,
                        7,
                        false,
                        source,
                    );
                }
                true
            }
            9 => {
                // Crescent Cleave / Phantom Tempest: wide wind slash slicing enemy bullets
                let Some((_, tx, ty)) = self.nearest_enemy(9.5) else {
                    return false;
                };
                self.run.cast_pulse = 1.0;
                let dx = tx - self.x;
                let dy = ty - self.y;
                let d = dx.hypot(dy).max(0.01);
                let r = (if evolved { 4.2 } else { 2.8 + 0.35 * lv as f32 }) * stats.area_mult;
                let arc_cos = if evolved { -1.0 } else { 0.12 };
                self.fire_crescent_slash(
                    self.x,
                    self.y,
                    dx / d,
                    dy / d,
                    r,
                    arc_cos,
                    dmg * if evolved { 1.4 } else { 1.1 },
                    if evolved { 7 } else { 5 },
                    true,
                    false,
                    source,
                );
                true
            }
            10 => {
                // Homing Wisps / Phoenix Swarm: seeking spirit flames
                self.run.cast_pulse = 0.8;
                let count = if evolved {
                    8 + stats.extra_proj as usize
                } else {
                    (2 + (lv as i32 / 2) + stats.extra_proj) as usize
                };
                let base_ang = randf(&mut self.seed) * TAU;
                for k in 0..count {
                    let a = base_ang + (k as f32 * TAU) / count as f32;
                    self.push_bullet(Bullet {
                        source,
                        uid: 0,
                        enemy: false,
                        style: 6,
                        element: 0,
                        x: self.x,
                        y: self.y,
                        vx: a.cos() * 7.8,
                        vy: a.sin() * 7.8,
                        radius: (if evolved { 0.36 } else { 0.28 }) * stats.area_mult,
                        damage: dmg,
                        pierce: if evolved { 3 } else { 1 },
                        age: 0.0,
                        max_age: 2.3,
                        boomerang: false,
                        hit_uids: vec![],
                        chill: false,
                        burn: true,
                        poison: false,
                        knockback: 0.45 * stats.knockback_mult,
                        splash: (if evolved { 1.5 } else { 1.05 }) * stats.area_mult,
                        grazed: false,
                        homing: true,
                        accel: 0.65,
                        curve: 0.0,
                    });
                }
                true
            }
            11 => {
                // Volt Turret / Tesla Spire: deployable electric totem
                let count = if evolved { 2 } else { 1 };
                for k in 0..count {
                    let ang = self.run.elapsed * 0.9 + k as f32 * std::f32::consts::PI;
                    let tx = (self.x + ang.cos() * 1.4).clamp(1.8, data().maps[self.map].width() as f32 - 1.8);
                    let ty = (self.y + ang.sin() * 1.4).clamp(1.8, data().maps[self.map].height() as f32 - 1.8);
                    self.run.hazards.push(Hazard {
                        source,
                        kind: 7,
                        element: 3,
                        x: tx,
                        y: ty,
                        x2: 0.0,
                        y2: 0.0,
                        radius: (if evolved { 6.8 } else { 5.5 }) * stats.area_mult,
                        damage: dmg * if evolved { 1.35 } else { 1.0 },
                        age: 0.0,
                        duration: (if evolved { 7.5 } else { 6.0 }) * stats.hazard_dur_mult,
                        tick_cd: 0.2,
                        triggered: evolved,
                        clear_bullets: false,
                    });
                }
                true
            }
            12 => {
                // Tidal Geyser / Abyssal Deluge: delayed water geyser erupting beneath foes
                let alive: Vec<(f32, f32)> = self
                    .run
                    .enemies
                    .iter()
                    .filter(|e| e.hp > 0.0)
                    .map(|e| (e.x, e.y))
                    .collect();
                if alive.is_empty() {
                    return false;
                }
                let count = if evolved { 3 } else { 1 + (lv as usize >= 3) as usize };
                for k in 0..count {
                    let (tx, ty) = alive[roll(&mut self.seed, alive.len() as u32) as usize];
                    let jitter = if k == 0 { 0.0 } else { 0.9 };
                    self.run.hazards.push(Hazard {
                        source,
                        kind: 12,
                        element: 1,
                        x: tx + (randf(&mut self.seed) - 0.5) * jitter,
                        y: ty + (randf(&mut self.seed) - 0.5) * jitter,
                        radius: (if evolved { 2.6 } else { 1.7 + 0.16 * lv as f32 }) * stats.area_mult,
                        damage: dmg * if evolved { 1.35 } else { 1.0 },
                        age: -(k as f32 * 0.14),
                        duration: 0.55,
                        triggered: evolved,
                        ..Default::default()
                    });
                }
                true
            }
            13 => {
                // Bramble Bloom / Worldtree Canopy: summons thorny flower familiar
                let count = if evolved { 2 } else { 1 };
                for k in 0..count {
                    let ang = self.run.elapsed * 0.7 + k as f32 * std::f32::consts::PI;
                    let tx = (self.x + ang.cos() * 1.6).clamp(1.8, data().maps[self.map].width() as f32 - 1.8);
                    let ty = (self.y + ang.sin() * 1.6).clamp(1.8, data().maps[self.map].height() as f32 - 1.8);
                    self.run.hazards.push(Hazard {
                        source,
                        kind: 13,
                        element: 2,
                        x: tx,
                        y: ty,
                        radius: (if evolved { 6.2 } else { 4.8 }) * stats.area_mult,
                        damage: dmg * if evolved { 1.25 } else { 0.95 },
                        duration: (if evolved { 8.0 } else { 6.5 }) * stats.hazard_dur_mult,
                        tick_cd: 0.2,
                        triggered: evolved,
                        ..Default::default()
                    });
                }
                if evolved {
                    if let Some(m) = self.team.get_mut(self.active) {
                        let heal = (1.0 * stats.heal_mult).round().max(0.0) as i32;
                        m.hp = (m.hp + heal).min(m.max);
                    }
                }
                true
            }
            15 => {
                // Glacial Prism / Absolute Domain: refracting frost crystal
                let count = if evolved { 2 } else { 1 };
                for k in 0..count {
                    let ang = self.run.elapsed + k as f32 * std::f32::consts::PI;
                    let tx = (self.x + ang.cos() * 1.8).clamp(1.8, data().maps[self.map].width() as f32 - 1.8);
                    let ty = (self.y + ang.sin() * 1.8).clamp(1.8, data().maps[self.map].height() as f32 - 1.8);
                    self.run.hazards.push(Hazard {
                        source,
                        kind: 14,
                        element: 6,
                        x: tx,
                        y: ty,
                        radius: (if evolved { 6.0 } else { 4.8 }) * stats.area_mult,
                        damage: dmg * if evolved { 1.2 } else { 0.95 },
                        duration: (if evolved { 7.0 } else { 5.5 }) * stats.hazard_dur_mult,
                        tick_cd: 0.25,
                        triggered: evolved,
                        ..Default::default()
                    });
                }
                true
            }
            16 => {
                // Magma Mines / Caldera Core: armed volcanic mines
                let count = if evolved { 3 } else { 1 + (lv as usize >= 4) as usize };
                for k in 0..count {
                    let ang = randf(&mut self.seed) * TAU;
                    let dist = if k == 0 { 0.8 } else { 1.6 + randf(&mut self.seed) * 1.4 };
                    let tx = (self.x + ang.cos() * dist).clamp(1.8, data().maps[self.map].width() as f32 - 1.8);
                    let ty = (self.y + ang.sin() * dist).clamp(1.8, data().maps[self.map].height() as f32 - 1.8);
                    self.run.hazards.push(Hazard {
                        source,
                        kind: 15,
                        element: 0,
                        x: tx,
                        y: ty,
                        radius: (if evolved { 2.75 } else { 1.9 + 0.14 * lv as f32 }) * stats.area_mult,
                        damage: dmg * if evolved { 1.35 } else { 1.05 },
                        duration: 6.5 * stats.hazard_dur_mult,
                        tick_cd: 0.35, // arming windup
                        triggered: evolved,
                        ..Default::default()
                    });
                }
                true
            }
            17 => {
                // Astral Ward / Sanctum Nova: consecrated rune circle
                self.run.hazards.push(Hazard {
                    source,
                    kind: 16,
                    element: 7,
                    x: self.x,
                    y: self.y,
                    radius: (if evolved { 4.2 } else { 2.8 + 0.22 * lv as f32 }) * stats.area_mult,
                    damage: dmg * if evolved { 1.25 } else { 0.9 },
                    duration: (if evolved { 6.5 } else { 5.0 }) * stats.hazard_dur_mult,
                    tick_cd: 0.3,
                    triggered: evolved,
                    clear_bullets: true,
                    ..Default::default()
                });
                true
            }
            _ => {
                // Starfall / Celestial Cataclysm
                let count = if evolved {
                    8 + stats.extra_proj as usize
                } else {
                    (2 + lv as i32 + stats.extra_proj) as usize
                };
                let alive: Vec<(f32, f32)> = self
                    .run
                    .enemies
                    .iter()
                    .filter(|e| e.hp > 0.0)
                    .map(|e| (e.x, e.y))
                    .collect();
                if alive.is_empty() {
                    return false;
                }
                for _ in 0..count {
                    let (tx, ty) = alive[roll(&mut self.seed, alive.len() as u32) as usize];
                    self.run.hazards.push(Hazard {
                        source,
                        kind: 1,
                        element: 7,
                        x: tx + (randf(&mut self.seed) - 0.5) * 0.9,
                        y: ty + (randf(&mut self.seed) - 0.5) * 0.9,
                        x2: 0.0,
                        y2: 0.0,
                        radius: (if evolved { 2.2 } else { 1.55 + 0.18 * lv as f32 }) * stats.area_mult,
                        damage: dmg * if evolved { 1.35 } else { 1.0 },
                        age: 0.0,
                        duration: 0.35,
                        tick_cd: 0.0,
                        triggered: false,
                        clear_bullets: false,
                    });
                }
                true
            }
        }
    }

    fn fire_line_beam(
        &mut self,
        x1: f32,
        y1: f32,
        x2: f32,
        y2: f32,
        width: f32,
        dmg: f32,
        elem: usize,
        enemy: bool,
        source: MoveSource,
    ) {
        self.run.moves.push(source.beam(elem, (x1, y1), (x2, y2), width * 0.5));
        self.run.fx.push(FxEvent {
            kind: 11,
            element: elem,
            x: x1,
            y: y1,
            x2,
            y2,
            radius: width,
            value: if enemy { 1.0 } else { 0.0 },
        });
        let seg_dx = x2 - x1;
        let seg_dy = y2 - y1;
        let seg_len2 = (seg_dx * seg_dx + seg_dy * seg_dy).max(1e-4);
        let dist_to_seg = |px: f32, py: f32| -> f32 {
            let t = (((px - x1) * seg_dx + (py - y1) * seg_dy) / seg_len2).clamp(0.0, 1.0);
            let cx = x1 + t * seg_dx;
            let cy = y1 + t * seg_dy;
            (px - cx).hypot(py - cy)
        };
        if enemy {
            if dist_to_seg(self.x, self.y) <= width * 0.5 + PLAYER_RADIUS * 0.7 {
                self.damage_player(dmg);
            }
        } else {
            let mut hit_list = vec![];
            for (ei, e) in self.run.enemies.iter().enumerate() {
                if e.hp > 0.0 && dist_to_seg(e.x, e.y) <= width * 0.5 + if e.boss { 0.85 } else { 0.42 } {
                    hit_list.push(ei);
                }
            }
            let active_sp = self.active_mon().map(|m| m.id).unwrap_or(0);
            let src = source.damage_source(active_sp);
            for ei in hit_list {
                self.apply_enemy_damage_from(ei, dmg, elem, false, src);
            }
        }
    }

    #[allow(clippy::too_many_arguments)]
    fn fire_crescent_slash(
        &mut self,
        x: f32,
        y: f32,
        dx: f32,
        dy: f32,
        radius: f32,
        arc_cos: f32,
        dmg: f32,
        elem: usize,
        slice_bullets: bool,
        enemy: bool,
        source: MoveSource,
    ) {
        self.run.moves.push(source.arc(elem, (x, y), dy.atan2(dx), arc_cos.acos(), radius));
        self.run.fx.push(FxEvent {
            kind: 12,
            element: elem,
            x,
            y,
            x2: dx,
            y2: dy,
            radius,
            value: if enemy { 1.0 } else { 0.0 },
        });
        if slice_bullets && !enemy {
            self.run
                .bullets
                .retain(|b| !b.enemy || (b.x - x).hypot(b.y - y) > radius + 0.35);
        }
        if enemy {
            let ex = self.x - x;
            let ey = self.y - y;
            let d = ex.hypot(ey).max(0.01);
            if d <= radius + PLAYER_RADIUS * 0.5 {
                let dot = (ex / d) * dx + (ey / d) * dy;
                if dot >= arc_cos {
                    self.damage_player(dmg);
                }
            }
        } else {
            let mut hits = vec![];
            for (ei, e) in self.run.enemies.iter().enumerate() {
                if e.hp <= 0.0 {
                    continue;
                }
                let ex = e.x - x;
                let ey = e.y - y;
                let d = ex.hypot(ey).max(0.01);
                if d <= radius + if e.boss { 0.7 } else { 0.35 } {
                    let dot = (ex / d) * dx + (ey / d) * dy;
                    if dot >= arc_cos {
                        hits.push((ei, ex / d, ey / d));
                    }
                }
            }
            let active_sp = self.active_mon().map(|m| m.id).unwrap_or(0);
            let src = source.damage_source(active_sp);
            for (ei, nx, ny) in hits {
                if !self.run.enemies[ei].boss {
                    self.run.enemies[ei].vx += nx * 5.2;
                    self.run.enemies[ei].vy += ny * 5.2;
                }
                if elem == 2 {
                    self.run.enemies[ei].poison_t = self.run.enemies[ei].poison_t.max(2.5);
                }
                self.apply_enemy_damage_from(ei, dmg, elem, false, src);
            }
        }
    }

    fn next_uid(&mut self) -> u32 {
        self.serial += 1;
        self.serial
    }

    fn push_bullet(&mut self, mut b: Bullet) {
        if b.uid == 0 {
            b.uid = self.next_uid();
        }
        if self.run.bullets.len() >= 300 {
            if let Some(idx) = self.run.bullets.iter().position(|x| x.enemy == b.enemy) {
                self.run.bullets.remove(idx);
            }
        }
        self.run.bullets.push(b);
    }

    fn perfect_dash(&mut self, stats: &Stats) {
        // Perfect Dash Counter!
        self.run.haste_t = 2.5;
        self.run.resonance = (self.run.resonance + 15.0 * stats.res_mult).min(100.0);
        self.run.perfect_dash_cd = 1.0;
        self.run.graze_count += 1;
        let gale_tier = self.crest_tier(0);
        let assist_gain = 20.0 * match self.crest_tier(3) { 1 => 1.2, 2 => 1.35, 3 => 1.5, _ => 1.0 };
        for i in 0..self.team.len().min(6) {
            if i != self.active && self.team[i].hp > 0 {
                self.run.assist_charge[i] = (self.run.assist_charge[i] + assist_gain).min(100.0);
            }
        }
        let wave_r = match gale_tier { 1 => 5.5, 2 => 6.2, 3 => 7.0, _ => 4.5 };
        let wave_mult = match gale_tier { 1 => 1.3, 2 => 1.55, 3 => 1.85, _ => 1.0 };
        let shred_amt: u8 = if gale_tier >= 3 { 2 } else { 1 };
        let wave_dmg = 28.0 * stats.dmg_mult * wave_mult;
        let px = self.x;
        let py = self.y;
        let active_elem = self.active_mon().map(|m| creature_kind(m.id)).unwrap_or(5);
        let mut shred_targets = Vec::new();
        for (ei, e) in self.run.enemies.iter_mut().enumerate() {
            if e.hp > 0.0 && (e.x - px).hypot(e.y - py) <= wave_r {
                e.hp -= wave_dmg;
                e.hit_flash = 0.16;
                if (e.boss || e.mini_boss || e.elite) && e.shield > 0 {
                    shred_targets.push(ei);
                }
            }
        }
        for ei in shred_targets {
            self.damage_break_shield(ei, shred_amt, true);
        }
        self.record_bounty_event("perfect_dash_counter", 1);
        if self.relic_count(1) > 0 {
            for s in &mut self.run.active_skills { s.cd *= 0.70; }
        }
        if self.relic_tag_counts()[3] >= 2 {
            self.run.tempo_crit_t = 3.0;
        }
        self.run.fx.push(FxEvent {
            kind: 10,
            element: 5,
            x: self.x,
            y: self.y,
            value: 7.0,
            ..Default::default()
        });
        self.run.fx.push(FxEvent {
            kind: 17,
            element: active_elem,
            x: self.x,
            y: self.y,
            radius: wave_r,
            value: 0.06,
            ..Default::default()
        });
    }

    fn tick_bullets(&mut self, dt: f32, stats: &Stats) {
        let map = &data().maps[self.map];
        let w = map.width() as f32;
        let h = map.height() as f32;
        let mut keep = vec![];
        let mut splash_events: Vec<(f32, f32, f32, f32, usize, bool, bool, MoveSource)> = vec![];
        let mut hit_player = 0.0f32;
        let mut graze_zap = false;
        let bullets = std::mem::take(&mut self.run.bullets);
        let active_sp = self.active_mon().map(|m| m.id).unwrap_or(0);

        for mut b in bullets {
            b.age += dt;
            if b.age >= b.max_age {
                continue;
            }
            if b.style == RETURN_BLADE && !b.enemy && b.age >= 0.48 {
                if b.age - dt < 0.48 {
                    b.hit_uids.clear();
                    b.damage *= 1.35;
                }
                let d = (self.x - b.x).hypot(self.y - b.y);
                if d < 0.55 { continue; }
                b.vx = (self.x - b.x) * 13.0 / d;
                b.vy = (self.y - b.y) * 13.0 / d;
            } else if b.boomerang && b.age >= 0.48 {
                let dx = self.x - b.x;
                let dy = self.y - b.y;
                let d = dx.hypot(dy).max(0.1);
                b.vx += (dx / d) * 34.0 * dt;
                b.vy += (dy / d) * 34.0 * dt;
                if d < 0.65 && b.age > 0.65 {
                    continue;
                }
            }
            if b.homing && !b.enemy {
                let mut target: Option<(f32, f32, f32)> = None;
                for e in &self.run.enemies {
                    if e.hp <= 0.0 || b.hit_uids.contains(&e.uid) {
                        continue;
                    }
                    let d = (e.x - b.x).hypot(e.y - b.y);
                    if d <= 10.5 && target.is_none_or(|t| d < t.2) {
                        target = Some((e.x, e.y, d));
                    }
                }
                if let Some((tx, ty, _)) = target {
                    let cur_spd = b.vx.hypot(b.vy).max(4.5);
                    let cur_a = b.vy.atan2(b.vx);
                    let want_a = (ty - b.y).atan2(tx - b.x);
                    let mut diff = want_a - cur_a;
                    while diff > std::f32::consts::PI {
                        diff -= TAU;
                    }
                    while diff < -std::f32::consts::PI {
                        diff += TAU;
                    }
                    let next_a = cur_a + diff.clamp(-7.5 * dt, 7.5 * dt);
                    b.vx = next_a.cos() * cur_spd;
                    b.vy = next_a.sin() * cur_spd;
                }
            }
            if b.curve != 0.0 {
                let ca = (b.curve * dt).cos();
                let sa = (b.curve * dt).sin();
                let nvx = b.vx * ca - b.vy * sa;
                let nvy = b.vx * sa + b.vy * ca;
                b.vx = nvx;
                b.vy = nvy;
            }
            if b.accel != 0.0 {
                let factor = (1.0 + b.accel * dt).min(1.06);
                let spd = b.vx.hypot(b.vy);
                if spd > 0.1 && spd < 12.0 {
                    b.vx *= factor;
                    b.vy *= factor;
                }
            }
            let step_dt = if b.enemy { dt * stats.enemy_bullet_spd_mult } else { dt };
            b.x += b.vx * step_dt;
            b.y += b.vy * step_dt;
            if b.x < 0.4 || b.y < 0.4 || b.x > w - 0.5 || b.y > h - 0.5 {
                continue;
            }
            if map.tile(b.x.round() as isize, b.y.round() as isize) == 'T' && !b.boomerang {
                continue;
            }
            if b.enemy {
                if self.run.hazards.iter().any(|h| h.kind == ICE_WALL && (b.x-h.x).hypot(b.y-h.y) <= h.radius + b.radius) {
                    self.run.fx.push(FxEvent{kind:8,element:6,x:b.x,y:b.y,..Default::default()});
                    continue;
                }
                // Crystal Aegis orbiting prisms intercept enemy bullets and spray retaliatory shards!
                if self.run.crystal_orbs > 0 {
                    let orb_r = 1.65 * stats.area_mult.min(1.35);
                    let mut blocked = false;
                    for oi in 0..self.run.crystal_orbs as usize {
                        let ang = self.run.crystal_phase + (oi as f32 * TAU) / (self.run.crystal_orbs.max(1) as f32);
                        let ox = self.x + ang.cos() * orb_r;
                        let oy = self.y + ang.sin() * orb_r;
                        if (b.x - ox).hypot(b.y - oy) <= 0.65 + b.radius {
                            blocked = true;
                            let evo_aegis = self.run.crystal_max_orbs >= 4;
                            let shard_cnt = if evo_aegis { 3 } else { 1 };
                            for k in 0..shard_cnt {
                                let sa = ang + (k as f32 - (shard_cnt - 1) as f32 * 0.5) * 0.45;
                                self.push_bullet(Bullet {
                                    source: self.skill_source(14),
                                    enemy: false,
                                    style: 1,
                                    element: 4,
                                    x: ox,
                                    y: oy,
                                    vx: sa.cos() * 10.5,
                                    vy: sa.sin() * 10.5,
                                    radius: 0.25,
                                    damage: 18.0 * stats.dmg_mult,
                                    pierce: if evo_aegis { 3 } else { 1 },
                                    max_age: 1.0,
                                    knockback: 0.6 * stats.knockback_mult,
                                    ..Default::default()
                                });
                            }
                            self.run.moves.push(self.skill_source(14).impact(4, ox, oy, 0.65));
                            self.run.fx.push(FxEvent { kind: 8, element: 4, x: ox, y: oy, ..Default::default() });
                            break;
                        }
                    }
                    if blocked {
                        self.run.crystal_orbs = self.run.crystal_orbs.saturating_sub(1);
                        self.run.crystal_regen_cd = self.run.crystal_regen_cd.max(1.8);
                        continue;
                    }
                }
                let d = (b.x - self.x).hypot(b.y - self.y);
                let hit_r = b.radius + PLAYER_RADIUS * 0.82;
                if d <= hit_r {
                    if self.run.dash_t > 0.0 && self.run.perfect_dash_cd <= 0.0 {
                        self.perfect_dash(stats);
                        continue;
                    }
                    hit_player = hit_player.max(b.damage);
                    self.run.moves.push(b.impact(b.x, b.y));
                    self.run.fx.push(FxEvent {
                        kind: 0,
                        element: b.element,
                        x: b.x,
                        y: b.y,
                        radius: 0.4,
                        ..Default::default()
                    });
                    continue;
                } else if !b.grazed && d <= hit_r + 0.58 * stats.graze_radius_mult {
                    b.grazed = true;
                    if self.run.dash_t > 0.0 && self.run.perfect_dash_cd <= 0.0 {
                        self.run.haste_t = 2.5;
                        self.run.resonance = (self.run.resonance + 15.0 * stats.res_mult).min(100.0);
                        self.run.perfect_dash_cd = 1.0;
                        if self.relic_count(1) > 0 {
                            for s in &mut self.run.active_skills { s.cd *= 0.70; }
                        }
                        if self.relic_tag_counts()[3] >= 2 {
                            self.run.tempo_crit_t = 3.0;
                        }
                        self.run.fx.push(FxEvent {
                            kind: 10,
                            element: 5,
                            x: self.x,
                            y: self.y,
                            value: 7.0,
                            ..Default::default()
                        });
                    } else {
                        self.run.resonance = (self.run.resonance + 4.0 * stats.res_mult * stats.graze_res_mult).min(100.0);
                        self.run.run_xp += 3;
                        self.run.dash_cd = (self.run.dash_cd - 0.15).max(0.0);
                        self.run.graze_count += 1;
                        if self.relic_tag_counts()[3] >= 4 {
                            self.run.graze_proc += 1;
                            if self.run.graze_proc % 3 == 0 {
                                let base = self.nearest_enemy(12.0)
                                    .map(|(_, tx, ty)| (ty - self.y).atan2(tx - self.x))
                                    .unwrap_or(0.0);
                                for off in [-0.28f32, 0.0, 0.28] {
                                    let a = base + off;
                                    self.push_bullet(Bullet {
                                        source: MoveSource::counter(),
                                        enemy: false,
                                        style: 4,
                                        element: 5,
                                        x: self.x,
                                        y: self.y,
                                        vx: a.cos() * 12.0,
                                        vy: a.sin() * 12.0,
                                        radius: 0.34,
                                        damage: 20.0 * stats.dmg_mult,
                                        pierce: 4,
                                        max_age: 1.1,
                                        knockback: 0.5,
                                        ..Default::default()
                                    });
                                }
                            }
                        }
                        if self.run.graze_cd <= 0.0 {
                            self.run.graze_cd = 0.35;
                            self.run.fx.push(FxEvent {
                                kind: 10,
                                element: 3,
                                x: self.x,
                                y: self.y,
                                value: 6.0,
                                ..Default::default()
                            });
                        }
                        if active_sp == 3 {
                            graze_zap = true;
                        }
                    }
                }
                keep.push(b);
            } else {
                let mut alive = true;
                for ei in 0..self.run.enemies.len() {
                    if self.run.enemies[ei].hp <= 0.0 || b.hit_uids.contains(&self.run.enemies[ei].uid) {
                        continue;
                    }
                    let er = if self.run.enemies[ei].boss {
                        0.85
                    } else if self.run.enemies[ei].elite {
                        0.55
                    } else {
                        0.42
                    };
                    if (b.x - self.run.enemies[ei].x).hypot(b.y - self.run.enemies[ei].y) <= b.radius + er {
                        let target = &mut self.run.enemies[ei];
                        if target.species == MOLE && target.state == EnemyState::Windup { continue; }
                        if target.species == MIRROR && target.state == EnemyState::Windup
                            && b.vx*target.aim_x + b.vy*target.aim_y < 0.0 && target.burst_left > 0 {
                            target.burst_left -= 1;
                            b.enemy = true;
                            b.source = target.move_source(82);
                            b.style = 0;
                            b.vx *= -0.55;
                            b.vy *= -0.55;
                            b.homing = false;
                            b.boomerang = false;
                            b.damage = 5.0;
                            b.age = 0.0;
                            b.max_age = 1.8;
                            break;
                        }
                        if b.style == STAR { target.mark_t = 4.0; }
                        b.hit_uids.push(target.uid);
                        let (ex, ey) = (self.run.enemies[ei].x, self.run.enemies[ei].y);
                        self.run.moves.push(b.impact(ex, ey));
                        if b.source.is_fault_lance() {
                            self.damage_break_shield(ei, 1, true);
                        }
                        if b.splash > 0.0 {
                            splash_events.push((ex, ey, b.splash, b.damage, b.element, b.burn, b.chill, b.source));
                        } else {
                            self.apply_enemy_damage_from(ei, b.damage, b.element, false, b.source.damage_source(active_sp));
                            if b.chill {
                                self.apply_chill(ei, stats);
                            }
                            if b.burn {
                                self.run.enemies[ei].burn_t = self.run.enemies[ei].burn_t.max(2.6);
                            }
                            if b.poison {
                                self.run.enemies[ei].poison_t =
                                    self.run.enemies[ei].poison_t.max(3.2 * stats.trait_scale);
                            }
                            if b.knockback > 0.0 && !self.run.enemies[ei].boss {
                                let mag = b.vx.hypot(b.vy).max(0.1);
                                self.run.enemies[ei].vx += (b.vx / mag) * b.knockback * 3.2;
                                self.run.enemies[ei].vy += (b.vy / mag) * b.knockback * 3.2;
                            }
                        }
                        if b.pierce <= 1 {
                            alive = false;
                            break;
                        } else {
                            b.pierce -= 1;
                        }
                    }
                }
                if alive {
                    keep.push(b);
                }
            }
        }
        // Shield breaks during collision may already have queued counter shots.
        keep.append(&mut self.run.bullets);
        keep.truncate(300);
        self.run.bullets = keep;

        if graze_zap {
            if let Some((ei, tx, ty)) = self.nearest_enemy(7.5) {
                self.run.moves.push(MoveSource::spirit(3, self.team[self.active].evo, 0).beam(3, (self.x, self.y), (tx, ty), 0.15));
                self.run.fx.push(FxEvent {
                    kind: 1,
                    element: 3,
                    x: self.x,
                    y: self.y,
                    x2: tx,
                    y2: ty,
                    radius: 0.15,
                    ..Default::default()
                });
                self.apply_enemy_damage_from(ei, 18.0 * stats.dmg_mult, 3, false, DamageSource::Spirit(3));
            }
        }

        for (sx, sy, rad, dmg, elem, burn, chill, src) in splash_events {
            self.run.fx.push(FxEvent {
                kind: 3,
                element: elem,
                x: sx,
                y: sy,
                radius: rad,
                ..Default::default()
            });
            let dsrc = src.damage_source(active_sp);
            for ei in 0..self.run.enemies.len() {
                if self.run.enemies[ei].hp > 0.0
                    && (self.run.enemies[ei].x - sx).hypot(self.run.enemies[ei].y - sy) <= rad
                {
                    if src.is_resin() {
                        let e = &mut self.run.enemies[ei];
                        e.slow_t = e.slow_t.max(1.2);
                    }
                    if burn {
                        self.run.enemies[ei].burn_t = self.run.enemies[ei].burn_t.max(2.6);
                    }
                    if chill {
                        self.apply_chill(ei, stats);
                    }
                    self.apply_enemy_damage_from(ei, dmg, elem, false, dsrc);
                }
            }
        }
        if hit_player > 0.0 {
            self.damage_player(hit_player);
        }
    }

    fn apply_chill(&mut self, ei: usize, _stats: &Stats) {
        let inc = if self.active_mon().is_some_and(|m| m.id == 6 && m.evo >= 1) {
            2
        } else {
            1
        };
        let e = &mut self.run.enemies[ei];
        e.chill_t = e.chill_t.max(2.8);
        e.slow_t = e.slow_t.max(2.2);
        e.chill_stacks = e.chill_stacks.saturating_add(inc);
        if e.chill_stacks >= 3 {
            e.chill_stacks = 0;
            e.freeze_t = e.freeze_t.max(1.6);
        }
    }

    fn tick_hazards(&mut self, dt: f32, stats: &Stats) {
        let mut keep = vec![];
        let hazards = std::mem::take(&mut self.run.hazards);
        let mut slam_hit = 0.0f32;
        let rate = stats.hazard_rate_mult;
        let active_sp = self.active_mon().map(|m| m.id).unwrap_or(0);
        for mut h in hazards {
            h.age += dt;
            if h.age < 0.0 {
                keep.push(h);
                continue;
            }
            let progress = (h.age / h.duration.max(0.01)).clamp(0.0, 1.0);
            match h.kind {
                FAMILIAR | ICE_WALL => {
                    self.tick_field(&mut h, dt);
                    if h.age < h.duration { keep.push(h); }
                }
                17 | 18 => {
                    if h.age >= h.duration {
                        self.biome_hazard_impact(h.kind, h.x, h.y, h.radius, h.damage);
                    } else {
                        keep.push(h);
                    }
                }
                0 | 5 => {
                    // Spore Pool / Venom Bloom Vortex
                    if h.kind == 5 {
                        for e in &mut self.run.enemies {
                            if !e.boss && e.hp > 0.0 {
                                let dx = h.x - e.x;
                                let dy = h.y - e.y;
                                let d = dx.hypot(dy).max(0.15);
                                if d <= h.radius * 1.4 {
                                    e.x += (dx / d) * 1.8 * dt;
                                    e.y += (dy / d) * 1.8 * dt;
                                }
                            }
                        }
                    }
                    h.tick_cd -= dt * rate;
                    if h.tick_cd <= 0.0 {
                        h.tick_cd = 0.45;
                        for ei in 0..self.run.enemies.len() {
                            if self.run.enemies[ei].hp > 0.0
                                && (self.run.enemies[ei].x - h.x).hypot(self.run.enemies[ei].y - h.y) <= h.radius
                            {
                                self.run.enemies[ei].slow_t = self.run.enemies[ei].slow_t.max(0.9);
                                self.run.enemies[ei].poison_t = self.run.enemies[ei].poison_t.max(2.2);
                                self.run.moves.push(h.source.impact(h.element, self.run.enemies[ei].x, self.run.enemies[ei].y, 0.5));
                                self.apply_enemy_damage_from(ei, h.damage, h.element, false, h.source.damage_source(active_sp));
                            }
                        }
                    }
                    if h.age < h.duration {
                        keep.push(h);
                    }
                }
                1 => {
                    if h.age >= h.duration {
                        self.run.moves.push(h.impact());
                        self.run.fx.push(FxEvent {
                            kind: 3,
                            element: h.element,
                            x: h.x,
                            y: h.y,
                            radius: h.radius,
                            ..Default::default()
                        });
                        for ei in 0..self.run.enemies.len() {
                            if self.run.enemies[ei].hp > 0.0
                                && (self.run.enemies[ei].x - h.x).hypot(self.run.enemies[ei].y - h.y) <= h.radius
                            {
                                self.apply_enemy_damage_from(ei, h.damage, h.element, false, h.source.damage_source(active_sp));
                            }
                        }
                    } else {
                        keep.push(h);
                    }
                }
                2 => {
                    if h.age >= h.duration {
                        self.run.moves.push(h.impact());
                        self.run.fx.push(FxEvent {
                            kind: 2,
                            element: h.element,
                            x: h.x,
                            y: h.y,
                            radius: h.radius,
                            ..Default::default()
                        });
                        if (self.x - h.x).hypot(self.y - h.y) <= h.radius + PLAYER_RADIUS * 0.5 {
                            slam_hit = slam_hit.max(h.damage);
                        }
                    } else {
                        keep.push(h);
                    }
                }
                3 => {
                    if h.age < h.duration {
                        keep.push(h);
                    }
                }
                6 => {
                    // Enemy Laser Beam Telegraph -> fires piercing beam on completion
                    if h.age >= h.duration {
                        self.fire_line_beam(
                            h.x,
                            h.y,
                            h.x2,
                            h.y2,
                            h.radius,
                            h.damage,
                            h.element,
                            true,
                            h.source,
                        );
                    } else {
                        keep.push(h);
                    }
                }
                7 => {
                    // Player Volt Turret / Tesla Spire
                    h.tick_cd -= dt * rate;
                    if h.tick_cd <= 0.0 {
                        h.tick_cd = if h.triggered { 0.42 } else { 0.65 };
                        let mut targets = vec![];
                        for (ei, e) in self.run.enemies.iter().enumerate() {
                            if e.hp > 0.0 && (e.x - h.x).hypot(e.y - h.y) <= h.radius {
                                targets.push((ei, e.x, e.y));
                                if targets.len() >= 2 {
                                    break;
                                }
                            }
                        }
                        if !targets.is_empty() {
                            self.run.fx.push(FxEvent {
                                kind: 4,
                                element: 3,
                                x: h.x,
                                y: h.y,
                                radius: 1.0,
                                ..Default::default()
                            });
                        }
                        for (ei, tx, ty) in targets {
                            self.run.moves.push(h.source.beam(3, (h.x, h.y), (tx, ty), 0.15));
                            self.run.fx.push(FxEvent {
                                kind: 1,
                                element: 3,
                                x: h.x,
                                y: h.y,
                                x2: tx,
                                y2: ty,
                                radius: 0.14,
                                ..Default::default()
                            });
                            self.apply_enemy_damage_from(ei, h.damage, 3, false, h.source.damage_source(active_sp));
                        }
                    }
                    if h.age < h.duration {
                        keep.push(h);
                    }
                }
                12 => {
                    // Tidal Geyser: delayed erupting water column applying Wet + knockback
                    if h.age >= h.duration {
                        self.run.moves.push(h.impact());
                        self.run.fx.push(FxEvent {
                            kind: 3,
                            element: 1,
                            x: h.x,
                            y: h.y,
                            radius: h.radius,
                            ..Default::default()
                        });
                        if h.triggered {
                            self.run.fx.push(FxEvent {
                                kind: 4,
                                element: 1,
                                x: h.x,
                                y: h.y,
                                radius: h.radius * 1.25,
                                ..Default::default()
                            });
                        }
                        for ei in 0..self.run.enemies.len() {
                            let dx = self.run.enemies[ei].x - h.x;
                            let dy = self.run.enemies[ei].y - h.y;
                            let d = dx.hypot(dy).max(0.08);
                            if self.run.enemies[ei].hp > 0.0 && d <= h.radius {
                                self.run.enemies[ei].wet_t = self.run.enemies[ei].wet_t.max(3.8);
                                if !self.run.enemies[ei].boss {
                                    self.run.enemies[ei].vx += (dx / d) * 4.8 * stats.knockback_mult;
                                    self.run.enemies[ei].vy += (dy / d) * 4.8 * stats.knockback_mult;
                                }
                                self.apply_enemy_damage_from(ei, h.damage, 1, false, h.source.damage_source(active_sp));
                            }
                        }
                    } else {
                        keep.push(h);
                    }
                }
                13 => {
                    // Bramble Bloom: flower familiar lashing nearby foes with poison vines
                    h.tick_cd -= dt * rate;
                    if h.tick_cd <= 0.0 {
                        h.tick_cd = if h.triggered { 0.45 } else { 0.65 };
                        let mut target: Option<(f32, f32, f32)> = None;
                        for e in &self.run.enemies {
                            if e.hp > 0.0 {
                                let d = (e.x - h.x).hypot(e.y - h.y);
                                if d <= h.radius && target.is_none_or(|t| d < t.2) {
                                    target = Some((e.x, e.y, d));
                                }
                            }
                        }
                        if let Some((tx, ty, _)) = target {
                            let ang = (ty - h.y).atan2(tx - h.x);
                            let cnt = if h.triggered { 2 } else { 1 };
                            for k in 0..cnt {
                                let off = (k as f32 - (cnt - 1) as f32 * 0.5) * 0.25;
                                let a = ang + off;
                                self.push_bullet(Bullet {
                                    source: h.source,
                                    enemy: false,
                                    style: if h.triggered { 4 } else { 1 },
                                    element: 2,
                                    x: h.x,
                                    y: h.y,
                                    vx: a.cos() * 10.5,
                                    vy: a.sin() * 10.5,
                                    radius: 0.28,
                                    damage: h.damage,
                                    pierce: if h.triggered { 4 } else { 2 },
                                    max_age: 1.0,
                                    poison: true,
                                    knockback: 0.4,
                                    ..Default::default()
                                });
                            }
                        }
                    }
                    if h.age < h.duration {
                        keep.push(h);
                    }
                }
                14 => {
                    // Glacial Prism: refracting frost beams between nearby foes
                    h.tick_cd -= dt * rate;
                    if h.tick_cd <= 0.0 {
                        h.tick_cd = if h.triggered { 0.55 } else { 0.8 };
                        let mut targets = vec![];
                        for (ei, e) in self.run.enemies.iter().enumerate() {
                            if e.hp > 0.0 && (e.x - h.x).hypot(e.y - h.y) <= h.radius {
                                targets.push((ei, e.x, e.y));
                                if targets.len() >= (if h.triggered { 4 } else { 2 }) {
                                    break;
                                }
                            }
                        }
                        let mut prev = (h.x, h.y);
                        for (ei, tx, ty) in targets {
                            self.run.moves.push(h.source.beam(6, prev, (tx, ty), 0.15));
                            self.run.fx.push(FxEvent {
                                kind: 1,
                                element: 6,
                                x: prev.0,
                                y: prev.1,
                                x2: tx,
                                y2: ty,
                                radius: 0.14,
                                ..Default::default()
                            });
                            prev = (tx, ty);
                            if h.triggered {
                                self.run.enemies[ei].freeze_t = self.run.enemies[ei].freeze_t.max(1.2);
                                self.damage_break_shield(ei, 1, false);
                            } else {
                                self.apply_chill(ei, stats);
                            }
                            self.apply_enemy_damage_from(ei, h.damage, 6, false, h.source.damage_source(active_sp));
                        }
                    }
                    if h.age < h.duration {
                        keep.push(h);
                    }
                }
                15 => {
                    // Magma Mine: arms after 0.35s, explodes on contact or expiry
                    if h.tick_cd > 0.0 {
                        h.tick_cd -= dt;
                    }
                    let triggered = h.age >= h.duration
                        || (h.tick_cd <= 0.0
                            && self.run.enemies.iter().any(|e| {
                                e.hp > 0.0 && (e.x - h.x).hypot(e.y - h.y) <= h.radius * 0.65
                            }));
                    if triggered {
                        self.run.moves.push(h.impact());
                        self.run.fx.push(FxEvent {
                            kind: 3,
                            element: 0,
                            x: h.x,
                            y: h.y,
                            radius: h.radius,
                            ..Default::default()
                        });
                        if h.triggered {
                            self.run.fx.push(FxEvent {
                                kind: 4,
                                element: 0,
                                x: h.x,
                                y: h.y,
                                radius: h.radius * 1.15,
                                ..Default::default()
                            });
                        }
                        for ei in 0..self.run.enemies.len() {
                            let dx = self.run.enemies[ei].x - h.x;
                            let dy = self.run.enemies[ei].y - h.y;
                            let d = dx.hypot(dy).max(0.08);
                            if self.run.enemies[ei].hp > 0.0 && d <= h.radius {
                                self.run.enemies[ei].burn_t = self.run.enemies[ei].burn_t.max(3.2);
                                if h.triggered && !self.run.enemies[ei].boss {
                                    self.run.enemies[ei].vx += (dx / d) * 6.0 * stats.knockback_mult;
                                    self.run.enemies[ei].vy += (dy / d) * 6.0 * stats.knockback_mult;
                                }
                                self.apply_enemy_damage_from(ei, h.damage, 0, false, h.source.damage_source(active_sp));
                            }
                        }
                    } else {
                        keep.push(h);
                    }
                }
                16 => {
                    // Astral Ward: consecrated rune circle shredding Break shields & clearing bullets
                    h.tick_cd -= dt * rate;
                    if h.tick_cd <= 0.0 {
                        h.tick_cd = if h.triggered { 0.45 } else { 0.72 };
                        if h.clear_bullets {
                            self.run.bullets.retain(|b| !b.enemy || (b.x - h.x).hypot(b.y - h.y) > h.radius);
                        }
                        self.run.moves.push(h.impact());
                        self.run.fx.push(FxEvent {
                            kind: 4,
                            element: 7,
                            x: h.x,
                            y: h.y,
                            radius: h.radius,
                            ..Default::default()
                        });
                        let mut hit_any = false;
                        for ei in 0..self.run.enemies.len() {
                            if self.run.enemies[ei].hp > 0.0
                                && (self.run.enemies[ei].x - h.x).hypot(self.run.enemies[ei].y - h.y) <= h.radius
                            {
                                hit_any = true;
                                self.damage_break_shield(ei, 1, false);
                                self.apply_enemy_damage_from(ei, h.damage, 7, false, h.source.damage_source(active_sp));
                            }
                        }
                        if h.triggered && hit_any {
                            self.run.resonance = (self.run.resonance + 3.0 * stats.res_mult).min(100.0);
                        }
                    }
                    if h.age < h.duration {
                        keep.push(h);
                    }
                }
                8 => {
                    // Enemy Mortar / Frost-Mine blast + radial shrapnel
                    if h.age >= h.duration {
                        self.run.moves.push(h.impact());
                        self.run.fx.push(FxEvent {
                            kind: 3,
                            element: h.element,
                            x: h.x,
                            y: h.y,
                            radius: h.radius,
                            ..Default::default()
                        });
                        if (self.x - h.x).hypot(self.y - h.y) <= h.radius + PLAYER_RADIUS * 0.45 {
                            slam_hit = slam_hit.max(h.damage);
                        }
                        let cnt = if h.element == 6 { 6 } else { 4 };
                        for k in 0..cnt {
                            let a = (k as f32 * TAU) / cnt as f32 + 0.4;
                            self.push_bullet(Bullet {
                                source: h.source.shrapnel(),
                                uid: 0,
                                enemy: true,
                                style: if h.element == 6 { 5 } else { 0 },
                                element: h.element,
                                x: h.x,
                                y: h.y,
                                vx: a.cos() * 4.2,
                                vy: a.sin() * 4.2,
                                radius: 0.2,
                                damage: h.damage * 0.72,
                                pierce: 1,
                                age: 0.0,
                                max_age: 2.2,
                                boomerang: false,
                                hit_uids: vec![],
                                chill: false,
                                burn: false,
                                poison: false,
                                knockback: 0.0,
                                splash: 0.0,
                                grazed: false,
                                homing: false,
                                accel: 0.0,
                                curve: 0.0,
                            });
                        }
                    } else {
                        keep.push(h);
                    }
                }
                _ => {
                    let cur_r = 0.4 + (h.radius - 0.4) * progress;
                    if h.clear_bullets {
                        self.run
                            .bullets
                            .retain(|b| !b.enemy || (b.x - h.x).hypot(b.y - h.y) > cur_r + 0.35);
                    }
                    if !h.triggered && progress >= 0.35 {
                        h.triggered = true;
                        self.run.moves.push(h.impact());
                        for ei in 0..self.run.enemies.len() {
                            let dx = self.run.enemies[ei].x - h.x;
                            let dy = self.run.enemies[ei].y - h.y;
                            let d = dx.hypot(dy).max(0.05);
                            if self.run.enemies[ei].hp > 0.0 && d <= h.radius {
                                if !self.run.enemies[ei].boss {
                                    self.run.enemies[ei].vx += (dx / d) * 6.5;
                                    self.run.enemies[ei].vy += (dy / d) * 6.5;
                                }
                                self.apply_enemy_damage_from(ei, h.damage, 1, false, h.source.damage_source(active_sp));
                            }
                        }
                    }
                    if h.age < h.duration {
                        keep.push(h);
                    }
                }
            }
        }
        self.run.hazards = keep;
        if slam_hit > 0.0 && self.run.dash_t > 0.0 && self.run.perfect_dash_cd <= 0.0 {
            self.perfect_dash(stats);
        } else if slam_hit > 0.0 {
            self.damage_player(slam_hit);
        }
    }

    fn tick_enemies(&mut self, dt: f32, _stats: &Stats) {
        let px = self.x;
        let py = self.y;
        let map = &data().maps[self.map];
        let scaling = self.enemy_scaling();
        let tier_spd = scaling.bullet_spd;
        let mut new_bullets: Vec<Bullet> = vec![];
        let mut new_hazards: Vec<Hazard> = vec![];
        let mut player_hit = 0.0f32;
        let mut dot_hits: Vec<(usize, f32, usize)> = vec![];
        let mut apex_pull = (0.0f32, 0.0f32);
        let mut blizzard_dmg = 0.0f32;

        let drums: Vec<_> = self.run.enemies.iter()
            .filter(|e| e.species == DRUM && e.hp > 0.0 && e.state == EnemyState::Windup && e.freeze_t <= 0.0)
            .map(|e| (e.x, e.y)).collect();
        let n = self.run.enemies.len();
        for i in 0..n {
            let e = &mut self.run.enemies[i];
            if e.hp <= 0.0 {
                continue;
            }
            for tr in [
                &mut e.mark_t,
                &mut e.orbit_cd,
                &mut e.touch_cd,
                &mut e.slow_t,
                &mut e.wet_t,
                &mut e.shock_t,
                &mut e.chill_t,
                &mut e.freeze_t,
                &mut e.reaction_cd,
                &mut e.shield_icd,
            ] {
                if *tr > 0.0 {
                    *tr = (*tr - dt).max(0.0);
                }
            }
            if e.break_t > 0.0 {
                e.break_t = (e.break_t - dt).max(0.0);
                if e.break_t <= 0.0 && e.shield_max > 0 {
                    e.shield = if e.boss && e.enraged { 14 } else { e.shield_max };
                }
            }
            if e.hit_flash > 0.0 {
                e.hit_flash = (e.hit_flash - dt * 6.0).max(0.0);
            }
            if e.boss && !e.enraged && e.hp <= e.max_hp * 0.5 {
                e.enraged = true;
                e.attack_cd = 0.4;
            }
            if e.burn_t > 0.0 || e.poison_t > 0.0 {
                e.burn_t = (e.burn_t - dt).max(0.0);
                e.poison_t = (e.poison_t - dt).max(0.0);
                e.dot_cd -= dt;
                if e.dot_cd <= 0.0 {
                    e.dot_cd = 0.6;
                    if e.burn_t > 0.0 {
                        dot_hits.push((i, 3.0 + self.run.wave as f32, 0));
                    } else {
                        dot_hits.push((i, 2.5 + self.run.wave as f32, 2));
                    }
                }
            }

            // Frozen or Broken enemies cannot act or move!
            let damp = (-8.0 * dt).exp();
            e.vx *= damp;
            e.vy *= damp;
            if e.freeze_t > 0.0 || e.break_t > 0.0 {
                e.x += e.vx * dt;
                e.y += e.vy * dt;
                resolve_tile_collisions(map, &mut e.x, &mut e.y, if e.boss { 0.72 } else { 0.36 }, true);
                continue;
            }

            // Treasure Wisp flees away from the player for 18s
            if e.treasure {
                e.state_t -= dt;
                if e.state_t <= 0.0 {
                    e.hp = 0.0;
                    continue;
                }
                let fdx = e.x - px;
                let fdy = e.y - py;
                let fd = fdx.hypot(fdy).max(0.05);
                let spd = 3.2;
                e.x += (fdx / fd) * spd * dt + e.vx * dt;
                e.y += (fdy / fd) * spd * dt + e.vy * dt;
                e.face = if fdx >= 0.0 { 1.0 } else { -1.0 };
                resolve_tile_collisions(map, &mut e.x, &mut e.y, 0.36, true);
                continue;
            }

            let rallied = e.species != DRUM && drums.iter().any(|&(x,y)| (e.x-x).hypot(e.y-y) < 4.5);
            let slow_mult = (if rallied { 1.35 } else { 1.0 }) * (if e.slow_t > 0.0 { 0.6 } else { 1.0 })
                * (if e.has_affix(director::SWIFT) { 1.25 } else { 1.0 })
                * scaling.spd_mult;
            let dx = px - e.x;
            let dy = py - e.y;
            let dist = dx.hypot(dy).max(0.01);
            e.face = if dx >= 0.0 { 1.0 } else { -1.0 };

            let base_dmg = scaling.dmg_base
                * if e.boss {
                    1.6
                } else if e.mini_boss {
                    1.35
                } else if e.elite {
                    1.25
                } else {
                    1.0
                };
            let elem = creature_kind(e.species);
            let cd_rate = (if e.enraged { 1.35 } else { 1.0 }) * scaling.cd_rate;

            if e.swarm {
                let pace = 1.65 + (e.uid % 7) as f32 * 0.14 + (self.run.wave.min(24) as f32 - 1.0) * 0.065;
                let travel = pace * slow_mult * dt;
                e.x += dx / dist * travel;
                e.y += dy / dist * travel;
            } else if e.species >= PARTNERS {
                e.tick_special(dt,(px,py),slow_mult,base_dmg,&mut new_hazards,&mut self.run.fx);
                if e.species == MOLE && e.state == EnemyState::Windup { continue; }
            } else if e.boss {
                if e.tick_apex_lord(
                    dt,
                    (px, py),
                    slow_mult,
                    base_dmg,
                    tier_spd,
                    &mut self.serial,
                    &mut new_bullets,
                    &mut new_hazards,
                    &mut self.run.fx,
                    &mut apex_pull,
                    &mut blizzard_dmg,
                ) {
                    continue;
                }
                match e.state {
                    EnemyState::Chase => {
                        let spd = 2.0 * slow_mult;
                        if dist > 4.2 {
                            e.x += (dx / dist) * spd * dt;
                            e.y += (dy / dist) * spd * dt;
                        }
                        e.attack_cd -= dt * cd_rate;
                        if e.attack_cd <= 0.0 {
                            e.boss_phase = (e.boss_phase + 1) % 4;
                            match e.boss_phase {
                                0 => {
                                    e.state = EnemyState::Windup;
                                    e.state_t = 1.8;
                                    e.burst_cd = 0.0;
                                    e.attack_cd = 1.8;
                                }
                                1 => {
                                    e.state = EnemyState::Windup;
                                    e.state_t = 0.6;
                                    e.aim_x = dx / dist;
                                    e.aim_y = dy / dist;
                                    e.attack_cd = 1.9;
                                    new_hazards.push(Hazard {
                                        source: e.move_source(89),
                                        kind: 3,
                                        element: elem,
                                        x: e.x,
                                        y: e.y,
                                        x2: e.x + e.aim_x * 6.0,
                                        y2: e.y + e.aim_y * 6.0,
                                        radius: 0.72,
                                        damage: base_dmg * 1.1,
                                        age: 0.0,
                                        duration: 0.6,
                                        tick_cd: 0.0,
                                        triggered: false,
                                        clear_bullets: false,
                                    });
                                }
                                2 => {
                                    e.state = EnemyState::Windup;
                                    e.state_t = 0.5;
                                    e.burst_left = 2;
                                    e.burst_cd = 0.0;
                                    e.attack_cd = 1.9;
                                }
                                _ => {
                                    // Phase 3: Cross-laser beams + 3 mortar rings
                                    e.attack_cd = 2.4;
                                    let base_a = dy.atan2(dx);
                                    for off in [0.0f32, std::f32::consts::FRAC_PI_2] {
                                        let a = base_a + off;
                                        new_hazards.push(Hazard {
                                            source: e.move_source(92),
                                            kind: 6,
                                            element: elem,
                                            x: e.x,
                                            y: e.y,
                                            x2: e.x + a.cos() * 12.0,
                                            y2: e.y + a.sin() * 12.0,
                                            radius: 0.65,
                                            damage: base_dmg * 1.2,
                                            age: 0.0,
                                            duration: 0.85,
                                            tick_cd: 0.0,
                                            triggered: false,
                                            clear_bullets: false,
                                        });
                                    }
                                    for k in 0..3 {
                                        let ma = (k as f32 * TAU) / 3.0 + e.spiral_angle;
                                        let rad = if k == 0 { 0.0 } else { 2.4 };
                                        new_hazards.push(Hazard {
                                            source: e.move_source(93),
                                            kind: 8,
                                            element: elem,
                                            x: px + ma.cos() * rad,
                                            y: py + ma.sin() * rad,
                                            x2: 0.0,
                                            y2: 0.0,
                                            radius: 1.5,
                                            damage: base_dmg,
                                            age: 0.0,
                                            duration: 0.95,
                                            tick_cd: 0.0,
                                            triggered: false,
                                            clear_bullets: false,
                                        });
                                    }
                                }
                            }
                        }
                    }
                    EnemyState::Windup => {
                        e.state_t -= dt;
                        if e.boss_phase == 0 {
                            e.burst_cd -= dt;
                            if e.burst_cd <= 0.0 {
                                e.burst_cd = if e.enraged { 0.19 } else { 0.24 };
                                e.spiral_angle += director::spiral_step(elem);
                                let arms = if e.enraged { 5 } else { 3 };
                                for s in 0..arms {
                                    let a = e.spiral_angle + (s as f32 * TAU) / arms as f32;
                                    self.serial += 1;
                                    new_bullets.push(Bullet {
                                        source: e.move_source(88),
                                        uid: self.serial,
                                        enemy: true,
                                        style: 0,
                                        element: elem,
                                        x: e.x,
                                        y: e.y,
                                        vx: a.cos() * 4.8 * tier_spd,
                                        vy: a.sin() * 4.8 * tier_spd,
                                        radius: 0.24,
                                        damage: base_dmg * 0.85,
                                        pierce: 1,
                                        age: 0.0,
                                        max_age: 3.4,
                                        boomerang: false,
                                        hit_uids: vec![],
                                        chill: false,
                                        burn: false,
                                        poison: false,
                                        knockback: 0.0,
                                        splash: 0.0,
                                        grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                                    });
                                }
                            }
                            if e.state_t <= 0.0 {
                                e.state = EnemyState::Chase;
                            }
                        } else if e.boss_phase == 1 {
                            if e.state_t <= 0.0 {
                                e.state = EnemyState::Charge;
                                e.state_t = 0.5;
                                e.burst_cd = 0.14;
                            }
                        } else {
                            e.burst_cd -= dt;
                            if e.burst_cd <= 0.0 && e.burst_left > 0 {
                                e.burst_cd = 0.42;
                                let cnt = if e.enraged { 14 } else { 10 } + if matches!(elem, 3 | 7) { 2 } else { 0 };
                                let offset = if e.burst_left == 1 { TAU / (cnt as f32 * 2.0) } else { 0.0 };
                                e.burst_left -= 1;
                                for s in 0..cnt {
                                    let a = offset + (s as f32 * TAU) / cnt as f32;
                                    self.serial += 1;
                                    new_bullets.push(Bullet {
                                        source: e.move_source(91),
                                        uid: self.serial,
                                        enemy: true,
                                        style: 0,
                                        element: elem,
                                        x: e.x,
                                        y: e.y,
                                        vx: a.cos() * 4.6 * tier_spd,
                                        vy: a.sin() * 4.6 * tier_spd,
                                        radius: 0.24,
                                        damage: base_dmg * 0.9,
                                        pierce: 1,
                                        age: 0.0,
                                        max_age: 3.4,
                                        boomerang: false,
                                        hit_uids: vec![],
                                        chill: false,
                                        burn: false,
                                        poison: false,
                                        knockback: 0.0,
                                        splash: 0.0,
                                        grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                                    });
                                }
                            }
                            if e.state_t <= 0.0 && e.burst_left == 0 {
                                e.state = EnemyState::Chase;
                            }
                        }
                    }
                    EnemyState::Charge => {
                        e.state_t -= dt;
                        e.x += e.aim_x * 11.5 * scaling.spd_mult * dt;
                        e.y += e.aim_y * 11.5 * scaling.spd_mult * dt;
                        e.burst_cd -= dt;
                        if e.burst_cd <= 0.0 {
                            e.burst_cd = 0.14;
                            for s in 0..4 {
                                let a = (s as f32 * TAU) / 4.0 + e.state_t * 3.0;
                                self.serial += 1;
                                new_bullets.push(Bullet {
                                    source: e.move_source(90),
                                    uid: self.serial,
                                    enemy: true,
                                    style: 0,
                                    element: elem,
                                    x: e.x,
                                    y: e.y,
                                    vx: a.cos() * 3.6 * tier_spd,
                                    vy: a.sin() * 3.6 * tier_spd,
                                    radius: 0.22,
                                    damage: base_dmg * 0.75,
                                    pierce: 1,
                                    age: 0.0,
                                    max_age: 2.5,
                                    boomerang: false,
                                    hit_uids: vec![],
                                    chill: false,
                                    burn: false,
                                    poison: false,
                                    knockback: 0.0,
                                    splash: 0.0,
                                    grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                                });
                            }
                        }
                        if e.state_t <= 0.0 {
                            e.state = EnemyState::Chase;
                        }
                    }
                }
            } else {
                match e.state {
                    EnemyState::Chase => {
                        let (spd, min_pref, max_pref) = match elem {
                            4 => (1.9, 0.0, 1.5),
                            0 => (2.8, 0.0, 3.6),
                            2 => (2.2, 1.6, 5.2),
                            3 => (2.9, 4.5, 7.5),
                            1 => (2.1, 4.5, 7.0),
                            6 => (2.3, 4.2, 7.2),
                            7 => (2.7, 5.0, 8.2),
                            _ => (3.0, 5.0, 8.0),
                        };
                        let move_s = spd * slow_mult;
                        if dist > max_pref {
                            e.x += (dx / dist) * move_s * dt;
                            e.y += (dy / dist) * move_s * dt;
                        } else if dist < min_pref {
                            e.x -= (dx / dist) * move_s * 0.65 * dt;
                            e.y -= (dy / dist) * move_s * 0.65 * dt;
                        } else if matches!(elem, 1 | 3 | 5 | 6 | 7) {
                            let strafe = if e.uid % 2 == 0 { 1.0 } else { -1.0 };
                            e.x += (-dy / dist) * move_s * 0.45 * strafe * dt;
                            e.y += (dx / dist) * move_s * 0.45 * strafe * dt;
                        }
                        e.attack_cd -= dt * scaling.cd_rate;
                        if e.attack_cd <= 0.0 {
                            match elem {
                                4 if dist < 2.15 => {
                                    e.state = EnemyState::Windup;
                                    e.state_t = 0.55;
                                    e.attack_cd = 2.6;
                                    new_hazards.push(Hazard {
                                        source: e.move_source(75),
                                        kind: 2,
                                        element: elem,
                                        x: e.x,
                                        y: e.y,
                                        x2: 0.0,
                                        y2: 0.0,
                                        radius: if e.elite { 2.1 } else { 1.75 },
                                        damage: base_dmg * 1.15,
                                        age: 0.0,
                                        duration: 0.55,
                                        tick_cd: 0.0,
                                        triggered: false,
                                        clear_bullets: false,
                                    });
                                }
                                0 if dist < 4.5 => {
                                    e.state = EnemyState::Windup;
                                    e.state_t = if e.has_affix(director::SWIFT) { 0.32 } else { 0.45 };
                                    e.aim_x = dx / dist;
                                    e.aim_y = dy / dist;
                                    e.attack_cd = 2.8;
                                    new_hazards.push(Hazard {
                                        source: e.move_source(67),
                                        kind: 3,
                                        element: elem,
                                        x: e.x,
                                        y: e.y,
                                        x2: e.x + e.aim_x * 3.15,
                                        y2: e.y + e.aim_y * 3.15,
                                        radius: 0.5,
                                        damage: base_dmg,
                                        age: 0.0,
                                        duration: e.state_t,
                                        tick_cd: 0.0,
                                        triggered: false,
                                        clear_bullets: false,
                                    });
                                }
                                0 if (4.5..=8.2).contains(&dist) => {
                                    // Kindlet fiery mortar lob
                                    e.attack_cd = 3.4;
                                    new_hazards.push(Hazard {
                                        source: e.move_source(69),
                                        kind: 8,
                                        element: 0,
                                        x: px,
                                        y: py,
                                        x2: 0.0,
                                        y2: 0.0,
                                        radius: 1.45,
                                        damage: base_dmg,
                                        age: 0.0,
                                        duration: 0.9,
                                        tick_cd: 0.0,
                                        triggered: false,
                                        clear_bullets: false,
                                    });
                                }
                                6 if e.uid % 2 == 0 && dist <= 9.0 => {
                                    // Frostel delayed frost-mine drop near player
                                    e.attack_cd = 3.1;
                                    for side in [-1.1f32, 1.1] {
                                        new_hazards.push(Hazard {
                                            source: e.move_source(77),
                                            kind: 8,
                                            element: 6,
                                            x: px + (-dy / dist) * side,
                                            y: py + (dx / dist) * side,
                                            x2: 0.0,
                                            y2: 0.0,
                                            radius: 1.35,
                                            damage: base_dmg * 0.95,
                                            age: 0.0,
                                            duration: 0.95,
                                            tick_cd: 0.0,
                                            triggered: false,
                                            clear_bullets: false,
                                        });
                                    }
                                }
                                3 if e.uid % 3 == 0 && dist <= 9.2 => {
                                    // Zipkit telegraphed lightning laser
                                    e.attack_cd = 3.3;
                                    let ang = dy.atan2(dx);
                                    new_hazards.push(Hazard {
                                        source: e.move_source(73),
                                        kind: 6,
                                        element: 3,
                                        x: e.x,
                                        y: e.y,
                                        x2: e.x + ang.cos() * 9.5,
                                        y2: e.y + ang.sin() * 9.5,
                                        radius: 0.52,
                                        damage: base_dmg * 1.1,
                                        age: 0.0,
                                        duration: 0.72,
                                        tick_cd: 0.0,
                                        triggered: false,
                                        clear_bullets: false,
                                    });
                                }
                                7 if e.uid % 3 == 0 && dist <= 9.2 => {
                                    // Luminel cross-laser telegraph
                                    e.attack_cd = 3.6;
                                    let base_a = dy.atan2(dx);
                                    for off in [0.0f32, std::f32::consts::FRAC_PI_2] {
                                        let a = base_a + off;
                                        new_hazards.push(Hazard {
                                            source: e.move_source(79),
                                            kind: 6,
                                            element: 7,
                                            x: e.x,
                                            y: e.y,
                                            x2: e.x + a.cos() * 9.0,
                                            y2: e.y + a.sin() * 9.0,
                                            radius: 0.55,
                                            damage: base_dmg * 1.05,
                                            age: 0.0,
                                            duration: 0.85,
                                            tick_cd: 0.0,
                                            triggered: false,
                                            clear_bullets: false,
                                        });
                                    }
                                }
                                2 if dist < 1.9 => {
                                    e.state = EnemyState::Windup;
                                    e.state_t = 0.4;
                                    e.attack_cd = 2.2;
                                    new_hazards.push(Hazard {
                                        source: e.move_source(71),
                                        kind: 2,
                                        element: elem,
                                        x: e.x,
                                        y: e.y,
                                        x2: 0.0,
                                        y2: 0.0,
                                        radius: 1.5,
                                        damage: base_dmg * 0.9,
                                        age: 0.0,
                                        duration: 0.4,
                                        tick_cd: 0.0,
                                        triggered: false,
                                        clear_bullets: false,
                                    });
                                }
                                2 if (2.1..=7.0).contains(&dist) => {
                                    e.state = EnemyState::Windup;
                                    e.state_t = 0.42;
                                    e.aim_x = dx / dist;
                                    e.aim_y = dy / dist;
                                    e.attack_cd = 2.8;
                                }
                                3 | 5 | 6 | 7 if dist <= 9.5 => {
                                    e.state = EnemyState::Windup;
                                    e.state_t = 0.48;
                                    e.aim_x = dx / dist;
                                    e.aim_y = dy / dist;
                                    e.attack_cd = if e.mini_boss { 1.9 } else { 2.75 };
                                }
                                1 if dist <= 8.8 => {
                                    e.state = EnemyState::Windup;
                                    e.state_t = 0.55;
                                    e.attack_cd = 3.1;
                                }
                                _ => {}
                            }
                        }
                    }
                    EnemyState::Windup => {
                        e.state_t -= dt;
                        if e.state_t <= 0.0 {
                            match elem {
                                0 => {
                                    e.state = EnemyState::Charge;
                                    e.state_t = 0.38;
                                    e.burst_cd = 0.14;
                                }
                                2 if dist >= 2.0 => {
                                    let ang = e.aim_y.atan2(e.aim_x);
                                    for k in -1..=1 {
                                        let a = ang + k as f32 * 0.28;
                                        self.serial += 1;
                                        new_bullets.push(Bullet {
                                            source: e.move_source(72),
                                            uid: self.serial,
                                            enemy: true,
                                            style: 0,
                                            element: elem,
                                            x: e.x,
                                            y: e.y,
                                            vx: a.cos() * 4.5 * tier_spd,
                                            vy: a.sin() * 4.5 * tier_spd,
                                            radius: 0.21,
                                            damage: base_dmg * 0.85,
                                            pierce: 1,
                                            age: 0.0,
                                            max_age: 2.8,
                                            boomerang: false,
                                            hit_uids: vec![],
                                            chill: false,
                                            burn: false,
                                            poison: false,
                                            knockback: 0.0,
                                            splash: 0.0,
                                            grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                                        });
                                    }
                                    e.state = EnemyState::Chase;
                                }
                                3 | 5 => {
                                    let ang = e.aim_y.atan2(e.aim_x);
                                    let cnt = if elem == 5 {
                                        if e.elite { 7 } else { 5 }
                                    } else if e.elite {
                                        5
                                    } else {
                                        3
                                    };
                                    let spd = if elem == 5 { 6.0 } else { 5.6 };
                                    for k in 0..cnt {
                                        let off = (k as f32 - (cnt - 1) as f32 * 0.5) * 0.2;
                                        let a = ang + off;
                                        self.serial += 1;
                                        new_bullets.push(Bullet {
                                            source: e.move_source(if elem == 3 { 74 } else { 76 }),
                                            uid: self.serial,
                                            enemy: true,
                                            style: 0,
                                            element: elem,
                                            x: e.x,
                                            y: e.y,
                                            vx: a.cos() * spd * tier_spd,
                                            vy: a.sin() * spd * tier_spd,
                                            radius: 0.2,
                                            damage: base_dmg * 0.85,
                                            pierce: 1,
                                            age: 0.0,
                                            max_age: 2.6,
                                            boomerang: false,
                                            hit_uids: vec![],
                                            chill: false,
                                            burn: false,
                                            poison: false,
                                            knockback: 0.0,
                                            splash: 0.0,
                                            grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                                        });
                                    }
                                    e.state = EnemyState::Chase;
                                }
                                1 | 6 => {
                                    let cnt = if e.mini_boss {
                                        10
                                    } else if e.elite {
                                        8
                                    } else if elem == 6 {
                                        4
                                    } else {
                                        6
                                    };
                                    let base_ang = dy.atan2(dx);
                                    for k in 0..cnt {
                                        let a = base_ang + (k as f32 * TAU) / cnt as f32;
                                        self.serial += 1;
                                        new_bullets.push(Bullet {
                                            source: e.move_source(if elem == 1 { 70 } else { 78 }),
                                            uid: self.serial,
                                            enemy: true,
                                            style: 0,
                                            element: elem,
                                            x: e.x,
                                            y: e.y,
                                            vx: a.cos() * 4.5 * tier_spd,
                                            vy: a.sin() * 4.5 * tier_spd,
                                            radius: 0.21,
                                            damage: base_dmg * 0.85,
                                            pierce: 1,
                                            age: 0.0,
                                            max_age: 3.1,
                                            boomerang: false,
                                            hit_uids: vec![],
                                            chill: false,
                                            burn: false,
                                            poison: false,
                                            knockback: 0.0,
                                            splash: 0.0,
                                            grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                                        });
                                    }
                                    e.state = EnemyState::Chase;
                                }
                                7 => {
                                    // Luminel 8-way cross/diagonal star burst
                                    let cnt = if e.elite { 12 } else { 8 };
                                    let base_ang = if e.uid % 2 == 0 { 0.0 } else { TAU / 16.0 };
                                    for k in 0..cnt {
                                        let a = base_ang + (k as f32 * TAU) / cnt as f32;
                                        self.serial += 1;
                                        new_bullets.push(Bullet {
                                            source: e.move_source(80),
                                            uid: self.serial,
                                            enemy: true,
                                            style: 0,
                                            element: 7,
                                            x: e.x,
                                            y: e.y,
                                            vx: a.cos() * 4.9 * tier_spd,
                                            vy: a.sin() * 4.9 * tier_spd,
                                            radius: 0.22,
                                            damage: base_dmg * 0.9,
                                            pierce: 1,
                                            age: 0.0,
                                            max_age: 3.0,
                                            boomerang: false,
                                            hit_uids: vec![],
                                            chill: false,
                                            burn: false,
                                            poison: false,
                                            knockback: 0.0,
                                            splash: 0.0,
                                            grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                                        });
                                    }
                                    e.state = EnemyState::Chase;
                                }
                                _ => {
                                    e.state = EnemyState::Chase;
                                }
                            }
                        }
                    }
                    EnemyState::Charge => {
                        e.state_t -= dt;
                        e.x += e.aim_x * 8.2 * scaling.spd_mult * dt;
                        e.y += e.aim_y * 8.2 * scaling.spd_mult * dt;
                        e.burst_cd -= dt;
                        if e.burst_cd <= 0.0 {
                            e.burst_cd = 0.2;
                            self.serial += 1;
                            new_bullets.push(Bullet {
                                source: e.move_source(68),
                                uid: self.serial,
                                enemy: true,
                                style: 0,
                                element: 0,
                                x: e.x,
                                y: e.y,
                                vx: -e.aim_x * 1.4 * tier_spd,
                                vy: -e.aim_y * 1.4 * tier_spd,
                                radius: 0.2,
                                damage: base_dmg * 0.65,
                                pierce: 1,
                                age: 0.0,
                                max_age: 1.5,
                                boomerang: false,
                                hit_uids: vec![],
                                chill: false,
                                burn: false,
                                poison: false,
                                knockback: 0.0,
                                splash: 0.0,
                                grazed: false,
homing: false,
accel: 0.0,
curve: 0.0,
                            });
                        }
                        if e.state_t <= 0.0 {
                            e.state = EnemyState::Chase;
                        }
                    }
                }
            }

            e.x += e.vx * dt;
            e.y += e.vy * dt;
            resolve_tile_collisions(
                map,
                &mut e.x,
                &mut e.y,
                if e.boss { 0.72 } else { 0.36 },
                true,
            );

            let hit_dist = PLAYER_RADIUS + e.contact_radius();
            if (e.x - px).hypot(e.y - py) <= hit_dist && e.touch_cd <= 0.0 {
                e.touch_cd = 0.6;
                self.run.moves.push(e.move_source(e.contact_id()).impact(elem, e.x, e.y, e.contact_radius()));
                player_hit = player_hit.max(if e.swarm { base_dmg * 0.38 } else { base_dmg });
            }
        }

        horde::separate(&mut self.run.enemies,dt);

        for b in new_bullets {
            self.push_bullet(b);
        }
        self.run.hazards.extend(new_hazards);
        for (ei, dmg, elem) in dot_hits {
            self.apply_enemy_damage_from(ei, dmg, elem, true, DamageSource::Other);
        }
        if player_hit > 0.0 {
            self.damage_player(player_hit);
        }
        if apex_pull.0 != 0.0 || apex_pull.1 != 0.0 {
            let map = &data().maps[self.map];
            let nx = (self.x + apex_pull.0).clamp(2.0, map.width() as f32 - 3.0);
            let ny = (self.y + apex_pull.1).clamp(2.0, map.height() as f32 - 3.0);
            if !enemy_solid_tile(map.tile(nx.round() as isize, ny.round() as isize)) {
                self.x = nx;
                self.y = ny;
            }
        }
        if blizzard_dmg > 0.0 && !self.inside_ice_shelter() && self.run.invuln <= 0.0 {
            self.damage_player(blizzard_dmg);
        }
    }

    pub(crate) fn apply_enemy_damage(&mut self, ei: usize, raw: f32, elem: usize, is_dot: bool) {
        let src = if is_dot {
            DamageSource::Other
        } else {
            DamageSource::Spirit(self.active_mon().map_or(0, |m| m.id))
        };
        self.apply_enemy_damage_from(ei, raw, elem, is_dot, src);
    }

    pub(crate) fn apply_enemy_damage_from(
        &mut self,
        ei: usize,
        raw: f32,
        elem: usize,
        is_dot: bool,
        source: DamageSource,
    ) {
        if ei >= self.run.enemies.len() || self.run.enemies[ei].hp <= 0.0 {
            return;
        }
        let victim = &self.run.enemies[ei];
        if victim.species == MOLE && victim.state == EnemyState::Windup { return; }
        let stats = self.stats();
        let (def_kind, is_broken, is_weak, is_boss_or_elite, is_burn_dot, is_low_hp) = {
            let e = &self.run.enemies[ei];
            let dk = creature_kind(e.species);
            let weak = (e.weak_mask & (1u8 << elem.min(7))) != 0;
            (
                dk,
                e.break_t > 0.0,
                weak,
                e.boss || e.mini_boss || e.elite,
                is_dot && elem == 0,
                e.hp <= e.max_hp * 0.35,
            )
        };
        let mult = type_mult(elem, def_kind);
        let tags = self.relic_tag_counts();
        let has_syn1 = self.active_synergies().contains(&1);
        let has_rel0 = self.relic_count(0) > 0;
        let has_rel3 = self.relic_count(3) > 0;
        let has_rel6 = self.relic_count(6) > 0;
        let has_rel7 = self.relic_count(7) > 0;
        let has_rel13 = self.relic_count(13) > 0;
        let has_rel19 = self.relic_count(19) > 0;
        let has_rel20 = self.relic_count(20) > 0;
        let has_rel25 = self.relic_count(25) > 0;
        let has_rel30 = self.relic_count(30) > 0;

        let break_mult = (if is_broken {
            victim.break_damage() * stats.break_dmg_mult
        } else if victim.ward_t > 0.0 {
            0.55
        } else {
            1.0
        }) * (if victim.molten_armor { 0.55 } else { 1.0 })
            * (if victim.vuln_t > 0.0 { 1.35 } else { 1.0 });
        let hunter_mult = if is_boss_or_elite {
            (if has_rel13 { 1.35 } else { 1.0 })
                * (if has_rel30 { 1.65 } else { 1.0 })
                * (if stats.break_dmg_mult > 1.0 { 1.0 + (stats.break_dmg_mult - 1.0) * 0.5 } else { 1.0 })
        } else {
            1.0
        };
        let exec_mult = if has_rel20 && is_low_hp { 1.40 } else { 1.0 };
        let burn_mult = if is_burn_dot {
            1.0 + (if has_syn1 { 0.25 } else { 0.0 }) + (if has_rel6 { 0.35 } else { 0.0 })
        } else {
            1.0
        };
        let crit_chance = stats.crit_chance + (if is_broken && has_rel3 { 0.40 } else { 0.0 });
        let ks_react_over = self.has_keystone(1);
        let crit_mult = if ks_react_over {
            1.0
        } else {
            stats.crit_mult + (if is_broken && has_rel3 { 0.45 } else { 0.0 })
        };
        let allow_crit = !is_dot || (self.has_awaken(2, 1) >= 2 && elem == 2) || self.has_keystone(4);
        let crit = allow_crit && randf(&mut self.seed) < crit_chance.min(0.98);
        let ks_domain_basic = if self.has_keystone(4) && matches!(source, DamageSource::Spirit(_)) { 0.65 } else { 1.0 };
        let ks_shatter_pen = if self.has_keystone(5) && !is_boss_or_elite && victim.shield_max == 0 { 0.82 } else { 1.0 };
        let dmg = (raw * mult * break_mult * hunter_mult * exec_mult * burn_mult * ks_domain_basic * ks_shatter_pen * if crit { crit_mult } else { 1.0 }).max(1.0);
        let (ex, ey, dealt, react_id, partner) = {
            let e = &mut self.run.enemies[ei];
            let prev_hp = e.hp;
            e.hp = (prev_hp - dmg).max(0.0);
            let dealt = prev_hp - e.hp;
            e.hit_flash = 1.0;

            let mut react = 0u8;
            let mut partner = 0;
            if !is_dot && e.reaction_cd <= 0.0 {
                if (elem == 0 && e.wet_t > 0.0) || (elem == 1 && e.burn_t > 0.0) {
                    react = 1; // Vaporize
                    partner = 1 - elem;
                    e.wet_t = 0.0;
                    e.burn_t = 0.0;
                } else if (elem == 0 && e.shock_t > 0.0) || (elem == 3 && e.burn_t > 0.0) {
                    react = 2; // Overload
                    partner = 3 - elem;
                    e.shock_t = 0.0;
                    e.burn_t = 0.0;
                } else if (elem == 1 && e.shock_t > 0.0) || (elem == 3 && e.wet_t > 0.0) {
                    react = 3; // Electro-Charge
                    partner = 4 - elem;
                    e.shock_t = 0.0;
                    e.wet_t = 0.0;
                } else if elem == 2 && (e.wet_t > 0.0 || e.shock_t > 0.0) {
                    react = 4; // Bloom
                    partner = if e.wet_t > 0.0 { 1 } else { 3 };
                    e.wet_t = 0.0;
                    e.shock_t = 0.0;
                } else if (elem == 4 || elem == 0) && (e.freeze_t > 0.0 || e.chill_t > 0.0) {
                    react = 5; // Shatter
                    partner = 6;
                    e.freeze_t = 0.0;
                    e.chill_t = 0.0;
                    e.chill_stacks = 0;
                }
                if react > 0 {
                    e.reaction_cd = 0.45;
                }
            }
            // Refresh elemental aura on target
            if !is_dot {
                match elem {
                    0 => e.burn_t = e.burn_t.max(2.5),
                    1 => e.wet_t = e.wet_t.max(3.5),
                    2 => e.poison_t = e.poison_t.max(3.0),
                    3 => e.shock_t = e.shock_t.max(3.0),
                    6 => e.chill_t = e.chill_t.max(3.0),
                    _ => {}
                }
            }
            (e.x, e.y, dealt, react, partner)
        };
        self.run.damage_recap.record(source, dealt);

        // Strip Break shield on weakness hit (boosted by Titan's Gavel / Breaker's Edge)
        if !is_dot && is_weak {
            self.damage_break_shield(ei, 1 + stats.extra_break_shred, false);
        }
        // Shatter Oath 2pc: crits strip +1 Break shield on 1.5s ICD
        if crit && tags[1] >= 2 && self.run.break_crit_icd <= 0.0 {
            self.run.break_crit_icd = 1.5;
            self.damage_break_shield(ei, 1, true);
        }

        // Relic 6: Wildfire Seed — burning hits spread burn to nearby foes
        if !is_dot && has_rel6 && (elem == 0 || self.run.enemies[ei].burn_t > 0.0) {
            for j in 0..self.run.enemies.len() {
                if j != ei && self.run.enemies[j].hp > 0.0 && (self.run.enemies[j].x - ex).hypot(self.run.enemies[j].y - ey) <= 2.6 {
                    self.run.enemies[j].burn_t = self.run.enemies[j].burn_t.max(2.5);
                }
            }
        }

        let flags = (if crit { 1.0 } else { 0.0 }) + (if mult > 1.0 || is_broken { 2.0 } else { 0.0 });
        self.run.fx.push(FxEvent {
            kind: 9,
            element: elem,
            x: ex,
            y: ey,
            radius: flags,
            value: dmg.round(),
            ..Default::default()
        });
        if !is_dot {
            self.run.fx.push(FxEvent {
                kind: 0,
                element: elem,
                x: ex,
                y: ey,
                // Outward impact direction and flags share the existing FX stride.
                x2: ex - self.x,
                y2: ey - self.y,
                radius: 0.45,
                value: flags,
            });
        }

        if crit && !is_dot {
            self.on_awaken_crit(ex, ey, elem, dmg);
        }

        if react_id > 0 {
            self.on_awaken_reaction(ex, ey, elem, dmg, &stats);
            if self.has_keystone(1) && randf(&mut self.seed) < stats.crit_chance.min(0.95) {
                let nova_r = if self.keystone_overloaded() { 3.6 } else { 2.4 };
                let nova_d = dmg * (if self.keystone_overloaded() { 0.85 } else { 0.55 });
                if self.keystone_overloaded() {
                    self.run.resonance = (self.run.resonance + 8.0 * stats.res_mult).min(100.0);
                }
                self.run.fx.push(FxEvent {
                    kind: 4,
                    element: elem,
                    x: ex,
                    y: ey,
                    radius: nova_r,
                    ..Default::default()
                });
                let chain_hits: Vec<usize> = self
                    .run
                    .enemies
                    .iter()
                    .enumerate()
                    .filter(|(j, e)| *j != ei && e.hp > 0.0 && (e.x - ex).hypot(e.y - ey) <= nova_r)
                    .map(|(j, _)| j)
                    .take(5)
                    .collect();
                for j in chain_hits {
                    let dealt_c = nova_d.min(self.run.enemies[j].hp);
                    self.run.enemies[j].hp = (self.run.enemies[j].hp - nova_d).max(0.0);
                    self.run.damage_recap.record(DamageSource::Keystone(1), dealt_c);
                }
            }
            self.run.damage_recap.reactions = self.run.damage_recap.reactions.saturating_add(1);
            let flux4_res = if tags[0] >= 4 { 8.0 } else { 0.0 };
            self.run.resonance = (self.run.resonance + 5.0 * stats.res_mult + flux4_res).min(100.0);
            // Assist Switch +20 charge on elemental reaction
            let assist_gain = 20.0
                * (if self.active_synergies().contains(&0) { 1.25 } else { 1.0 })
                * (if self.relic_count(2) > 0 { 1.50 } else { 1.0 })
                * (if self.relic_count(23) > 0 { 1.35 } else { 1.0 })
                * (if tags[4] >= 2 { 1.30 } else { 1.0 });
            for i in 0..self.team.len().min(6) {
                if i != self.active && self.team[i].hp > 0 {
                    self.run.assist_charge[i] = (self.run.assist_charge[i] + assist_gain).min(100.0);
                }
            }
            // Elemental reaction strips 1 Break shield (+1 extra with Dawn Prism)
            self.damage_break_shield(ei, if has_rel0 { 2 } else { 1 }, true);

            // Relic 7: Permafrost Core — Shatter launches 6 homing frost shards
            if react_id == 5 && has_rel7 {
                for k in 0..6 {
                    let ang = (k as f32 / 6.0) * TAU;
                    self.push_bullet(Bullet {
                        source: MoveSource::reaction(),
                        uid: 0,
                        enemy: false,
                        style: 1,
                        element: 6,
                        x: ex,
                        y: ey,
                        vx: ang.cos() * 7.2,
                        vy: ang.sin() * 7.2,
                        radius: 0.24,
                        damage: dmg * 0.55,
                        pierce: 0,
                        age: 0.0,
                        max_age: 1.8,
                        boomerang: false,
                        hit_uids: vec![],
                        chill: true,
                        burn: false,
                        poison: false,
                        knockback: 0.5,
                        splash: 0.0,
                        grazed: false,
                        homing: true,
                        accel: 0.0,
                        curve: 0.0,
                    });
                }
            }

            self.run.fx.push(FxEvent {
                kind: 10,
                element: elem,
                x: ex,
                y: ey,
                x2: partner as f32, // Secondary element for the reaction afterglow
                value: react_id as f32,
                ..Default::default()
            });
            let bonus = match react_id {
                1 => dmg * 0.6 * stats.reaction_mult,
                2 => dmg * 0.45 * stats.reaction_mult,
                3 => dmg * 0.4 * stats.reaction_mult,
                4 => dmg * 0.55 * stats.reaction_mult,
                _ => dmg * 0.8 * stats.shatter_mult * stats.reaction_mult,
            };
            let aoe_mult = stats.reaction_aoe_mult;
            let aoe = match react_id {
                2 => 2.1,
                4 | 5 => 1.8,
                _ => 1.5,
            } * aoe_mult;
            // Flux Covenant 4pc: secondary blast wave
            if tags[0] >= 4 {
                self.run.fx.push(FxEvent {
                    kind: 4,
                    element: elem,
                    x: ex,
                    y: ey,
                    radius: aoe * 1.2,
                    ..Default::default()
                });
            }
            if react_id == 3 || has_rel19 {
                // Chain Electro-Charge / Voltaic Coil lightning to nearby enemies
                let mut chained = 0;
                for j in 0..self.run.enemies.len() {
                    if j == ei || self.run.enemies[j].hp <= 0.0 {
                        continue;
                    }
                    let tx = self.run.enemies[j].x;
                    let ty = self.run.enemies[j].y;
                    if (tx - ex).hypot(ty - ey) <= 3.6 * aoe_mult {
                        let prev = self.run.enemies[j].hp;
                        self.run.enemies[j].hp = (prev - bonus).max(0.0);
                        self.run.damage_recap.record(DamageSource::Reaction, prev - self.run.enemies[j].hp);
                        self.run.enemies[j].hit_flash = 0.8;
                        if has_rel25 {
                            self.damage_break_shield(j, 1, false);
                        }
                        self.run.moves.push(MoveSource::reaction().beam(3, (ex, ey), (tx, ty), 0.15));
                        self.run.fx.push(FxEvent {
                            kind: 1,
                            element: 3,
                            x: ex,
                            y: ey,
                            x2: tx,
                            y2: ty,
                            radius: 0.15,
                            ..Default::default()
                        });
                        chained += 1;
                        if chained >= 3 {
                            break;
                        }
                    }
                }
            }
            if react_id != 3 {
                self.run.moves.push(MoveSource::reaction().impact(elem, ex, ey, aoe));
                self.run.fx.push(FxEvent {
                    kind: 3,
                    element: elem,
                    x: ex,
                    y: ey,
                    radius: aoe,
                    ..Default::default()
                });
                let sec_mult = if tags[0] >= 4 { 1.35 } else { 1.0 };
                for j in 0..self.run.enemies.len() {
                    if self.run.enemies[j].hp <= 0.0 {
                        continue;
                    }
                    let dx = self.run.enemies[j].x - ex;
                    let dy = self.run.enemies[j].y - ey;
                    let d = dx.hypot(dy).max(0.1);
                    if d <= aoe {
                        let prev = self.run.enemies[j].hp;
                        self.run.enemies[j].hp = (prev - bonus * sec_mult).max(0.0);
                        self.run.damage_recap.record(DamageSource::Reaction, prev - self.run.enemies[j].hp);
                        self.run.enemies[j].hit_flash = 0.8;
                        if has_rel25 {
                            self.damage_break_shield(j, 1, false);
                        }
                        if react_id == 2 && !self.run.enemies[j].boss {
                            self.run.enemies[j].vx += (dx / d) * 6.0;
                            self.run.enemies[j].vy += (dy / d) * 6.0;
                        }
                    }
                }
            }
        }
    }

    pub(crate) fn damage_player(&mut self, raw: f32) {
        if self.run.invuln > 0.0
            || self.run.status != RunStatus::Fighting
            || self.active >= self.team.len()
        {
            return;
        }
        let stats = self.stats();
        let mut after_armor = (raw * stats.dmg_taken_mult).max(1.0);
        if self.team[self.active].id == 9 {
            self.run.pressure = (self.run.pressure + after_armor * 0.4).min(18.0);
            after_armor *= 0.75;
        }
        if self.run.shield_hp > 0.0 {
            // Mirror Carapace: taking damage while shielded fires 6 piercing ice counter-shards
            if self.relic_count(21) > 0 {
                for k in 0..6 {
                    let a = (k as f32 * TAU) / 6.0;
                    self.push_bullet(Bullet {
                        source: MoveSource::counter(),
                        enemy: false,
                        style: 5,
                        element: 6,
                        x: self.x,
                        y: self.y,
                        vx: a.cos() * 11.0,
                        vy: a.sin() * 11.0,
                        radius: 0.28,
                        damage: 22.0 * stats.dmg_mult,
                        pierce: 3,
                        max_age: 1.0,
                        chill: true,
                        ..Default::default()
                    });
                }
            }
            let absorbed = self.run.shield_hp.min(after_armor);
            self.run.shield_hp -= absorbed;
            if self.run.shield_hp <= 0.0 {
                if self.team[self.active].id == 12 {
                    self.shatter_armor(&stats);
                }
                if self.has_keystone(3) && self.keystone_overloaded() && self.run.aegis_overload_icd <= 0.0 {
                    self.run.aegis_overload_icd = 10.0;
                    let (px, py) = (self.x, self.y);
                    self.run.bullets.retain(|b| !b.enemy || (b.x - px).hypot(b.y - py) > 4.5);
                    self.add_shield(self.max_shield_cap() * 0.5);
                    self.run.fx.push(FxEvent {
                        kind: 13,
                        element: 4,
                        x: px,
                        y: py,
                        radius: 4.5,
                        value: 1.0,
                        ..Default::default()
                    });
                }
                // Iron Bastion 4pc: losing shield unleashes a bullet-clearing stone shockwave
                if self.relic_tag_counts()[2] >= 4 {
                    let (px, py) = (self.x, self.y);
                    self.run.bullets.retain(|b| !b.enemy || (b.x - px).hypot(b.y - py) > 5.0);
                    self.run.hazards.push(Hazard {
                        source: MoveSource::counter(),
                        kind: 4,
                        element: 4,
                        x: px,
                        y: py,
                        radius: 5.0,
                        damage: 32.0 * stats.dmg_mult,
                        duration: 0.45,
                        clear_bullets: true,
                        ..Default::default()
                    });
                }
            }
            after_armor -= absorbed;
            if after_armor <= 0.01 {
                self.run.invuln = 0.35;
                return;
            }
        }

        let eff_dmg = after_armor / stats.max_hp_mult;
        self.run.dmg_acc += eff_dmg;
        let int_dmg = self.run.dmg_acc.floor() as i32;
        self.run.dmg_acc -= int_dmg as f32;
        let display_dmg = after_armor.round().max(1.0);
        self.run.invuln = 0.65;
        self.run.hit_flash = 1.0;
        if self.relic_count(8) > 0 {
            let (px, py) = (self.x, self.y);
            self.run.bullets.retain(|b| !b.enemy || (b.x - px).hypot(b.y - py) > 4.2);
            self.run.resonance = (self.run.resonance + 25.0).min(100.0);
            self.run.fx.push(FxEvent {
                kind: 4,
                element: 2,
                x: px,
                y: py,
                radius: 4.2,
                ..Default::default()
            });
        }
        self.run.fx.push(FxEvent {
            kind: 9,
            element: 0,
            x: self.x,
            y: self.y,
            radius: 4.0,
            value: display_dmg,
            ..Default::default()
        });
        let m = &mut self.team[self.active];
        m.hp = (m.hp - int_dmg.max(1)).max(0);
        if m.hp == 0 {
            self.run.dmg_acc = 0.0;
            if let Some(next_idx) = self.team.iter().take(6).position(|s| s.hp > 0) {
                self.active = next_idx;
                self.run.invuln = 1.2;
                let elem = data().species[self.team[next_idx].id].kind;
                self.run.fx.push(FxEvent {
                    kind: 6,
                    element: elem,
                    x: self.x,
                    y: self.y,
                    radius: 3.0,
                    ..Default::default()
                });
                let (px, py) = (self.x, self.y);
                for e in &mut self.run.enemies {
                    let dx = e.x - px;
                    let dy = e.y - py;
                    let d = dx.hypot(dy).max(0.1);
                    if d <= 3.5 && !e.boss {
                        e.vx += (dx / d) * 8.0;
                        e.vy += (dy / d) * 8.0;
                    }
                }
            } else if self.run.revives_left > 0 {
                // Aegis Revival!
                self.run.revives_left -= 1;
                self.run.invuln = 2.5;
                for s in &mut self.team {
                    s.hp = ((s.max as f32) * 0.6).round().max(1.0) as i32;
                }
                self.active = 0;
                self.run.bullets.retain(|b| !b.enemy);
                let (px, py) = (self.x, self.y);
                for e in &mut self.run.enemies {
                    let dx = e.x - px;
                    let dy = e.y - py;
                    let d = dx.hypot(dy).max(0.1);
                    if d <= 5.5 && !e.boss {
                        e.vx += (dx / d) * 10.0;
                        e.vy += (dy / d) * 10.0;
                    }
                }
                self.run.fx.push(FxEvent {
                    kind: 7,
                    element: 7,
                    x: px,
                    y: py,
                    radius: 4.5,
                    ..Default::default()
                });
            } else {
                self.run.status = RunStatus::Defeat;
            }
        }
    }

    pub(crate) fn cleanup_dead_enemies(&mut self, events: &mut Vec<String>) {
        let stats = self.stats();
        let tier_idx = (self.run.threat_tier as usize).min(data().threat_tiers.len() - 1);
        let tier_egg = data().threat_tiers[tier_idx].egg_mult;
        let active_sp = self.active_mon().map(|m| m.id).unwrap_or(0);
        let mut alive = vec![];
        let mut drops = vec![];
        let mut boss_killed = false;
        let mut mini_boss_killed = false;
        let mut splits = vec![];
        let enemies = std::mem::take(&mut self.run.enemies);
        for e in enemies {
            if e.hp > 0.0 {
                alive.push(e);
                continue;
            }
            if e.has_affix(director::VOLATILE) {
                self.volatile_blast(&e);
            }
            if e.treasure && e.state_t <= 0.0 {
                continue;
            }
            if active_sp == 11 && self.team[self.active].evo >= 1 { self.run.dash_cd = 0.0; }
            if e.species == SLIME && !e.fragment { splits.push((e.x,e.y)); }
            self.run.kills += 1;
            self.total_kills += 1;
            self.record_bounty_event("run_kills", 1);
            self.seen[e.species] = self.seen[e.species].max(1);
            self.on_awaken_kill(e.x, e.y, e.poison_t > 0.0, &stats);
            self.run.resonance = (self.run.resonance + (if e.swarm { 0.65 } else { 2.0 }) * stats.res_mult).min(100.0);

            // Track spirit kills & award Evolution Core every 1200 kills
            self.meta.roster[active_sp].kills += 1;
            if self.meta.roster[active_sp].kills % 1200 == 0 {
                self.meta.roster[active_sp].cores += 1;
                self.run.earned_cores[active_sp] += 1;
            }
            // Briar Spore Leech heals on kill
            if active_sp == 2 && (!e.swarm || self.run.kills % 6 == 0) {
                if let Some(m) = self.team.get_mut(self.active) {
                    m.hp = (m.hp + stats.trait_scale.round() as i32).min(m.max);
                }
            }

            let bounty_claimed = e.bounty
                && self.run.poi.as_ref().is_some_and(|p| {
                    p.kind == PoiKind::BountyTarget
                        && p.target_uid == Some(e.uid)
                        && p.timer > 0.0
                });
            if bounty_claimed {
                self.run.poi = None;
                if e.species < PARTNERS {
                    self.meta.roster[e.species].cores += 1;
                    self.run.earned_cores[e.species] += 1;
                    events.push(format!(
                        "Bounty Claimed: {}! +1 Egg · +1 Core",
                        data().species[e.species].name
                    ));
                }
            }

            // Shards banked directly to meta!
            let base_shards = if e.treasure {
                24.0
            } else if bounty_claimed {
                16.0
            } else if e.boss {
                70.0
            } else if e.mini_boss {
                18.0
            } else if e.elite {
                5.0
            } else if e.fragment {
                0.0
            } else if self.run.kills <= 200 {
                0.16
            } else {
                0.032
            };
            // Carry fractions between kills so common packs can pay less than one shard per kill.
            self.run.shard_fraction += base_shards * stats.shard_mult;
            let s_gain = self.run.shard_fraction.floor() as u32;
            self.run.shard_fraction -= s_gain as f32;
            self.meta.shards += s_gain;
            self.meta.total_shards_earned += s_gain;
            self.run.earned_shards += s_gain;

            let xp_tier = if e.boss || e.treasure {
                2
            } else if e.elite {
                1
            } else {
                0
            };
            let xp_val = if e.boss {
                160
            } else if e.treasure {
                110
            } else if e.mini_boss {
                90
            } else if e.elite {
                45
            } else if e.swarm {
                2
            } else {
                3
            };
            drops.push((0u8, xp_val, e.x, e.y, xp_tier));

            let unlocked = e.species < PARTNERS && (self.meta.roster[e.species].unlocked
                || self.meta.eggs[e.species] > 0);
            let egg_chance = if e.boss {
                1.0
            } else if e.treasure {
                0.65
            } else if e.mini_boss {
                0.85
            } else if e.elite {
                (if !unlocked { 0.45 } else { 0.14 }) * tier_egg
            } else {
                (if !unlocked { 0.0012 } else { 0.0004 }) * tier_egg * stats.egg_bonus
            };
            if bounty_claimed && e.species < PARTNERS {
                drops.push((1, e.species as u32, e.x, e.y, 0));
            } else if e.species < PARTNERS && randf(&mut self.seed) < egg_chance {
                drops.push((
                    1,
                    e.species as u32,
                    e.x + (randf(&mut self.seed) - 0.5) * 0.4,
                    e.y + (randf(&mut self.seed) - 0.5) * 0.4,
                    0,
                ));
            }
            if e.treasure || e.mini_boss || (e.elite && !e.boss && randf(&mut self.seed) < 0.35) {
                drops.push((4, 0, e.x + 0.35, e.y - 0.35, 1));
            }
            if e.mini_boss && !e.boss {
                mini_boss_killed = true;
                self.run.mini_boss_kills += 1;
            }
            if e.boss {
                drops.push((2, 0, e.x + 0.5, e.y, 0));
                drops.push((4, 0, e.x + 0.35, e.y - 0.35, 2));
                boss_killed = true;
                if let Some(lord_id) = e.apex_lord {
                    let lid = (lord_id as usize).min(BIOME_COUNT - 1);
                    let sigil_gain = 1 + self.run.threat_tier as u32;
                    self.meta.sigils[lid] += sigil_gain;
                    self.run.earned_sigils[lid] += sigil_gain;
                    self.meta.apex_kills[lid] += 1;
                    self.record_bounty_event("apex_kill", 1);
                    events.push(format!(
                        "+{sigil_gain} {}",
                        data().apex_lords[lid].sigil_name
                    ));
                }
            } else {
                let r = randf(&mut self.seed);
                if r < (if self.run.wave <= 2 { 0.019 } else { 0.008 }) {
                    drops.push((2, 0, e.x - 0.3, e.y + 0.3, 0));
                } else if r > 0.997 {
                    drops.push((3, 0, e.x + 0.3, e.y - 0.3, 0));
                }
            }
            self.run.fx.push(FxEvent {
                kind: 14, // Enemy disintegration
                value: if e.boss { 1.0 } else { 0.0 },
                element: creature_kind(e.species),
                x: e.x,
                y: e.y,
                radius: if e.boss { 2.2 } else { 0.75 },
                ..Default::default()
            });
        }
        self.run.enemies = alive;
        for (x,y) in splits {
            for dx in [-0.48,0.48] {
                if self.run.enemies.len() >= horde::ENTITY_LIMIT - 6 { break; }
                self.spawn_enemy_at(SLIME,x+dx,y,false,false,false);
                let child=self.run.enemies.last_mut().unwrap();
                child.fragment=true;
                child.max_hp *= 0.35;
                child.hp=child.max_hp;
            }
        }
        for (kind, value, x, y, tier) in drops {
            self.spawn_drop(kind, value, x, y, tier);
        }
        if boss_killed {
            self.run.boss_kills += 1;
            self.meta.runs_completed += 1;
            let interval =
                (110.0 - (self.run.boss_kills.saturating_sub(1) as f32) * 12.0).max(55.0);
            self.run.next_boss_time = self.run.elapsed + interval;
            // Award +1 Evolution Core to every spirit in current squad
            for &sp in &self.meta.squad {
                if sp < PARTNERS {
                    self.meta.roster[sp].cores += 1;
                    self.run.earned_cores[sp] += 1;
                }
            }
            // Unlock next Threat Tier based on the tier just cleared
            if self.run.threat_tier < 8 {
                self.meta.tier_clears |= 1u8 << self.run.threat_tier;
            }
            let max_tier = (data().threat_tiers.len() - 1) as u8;
            let next_tier = (self.run.threat_tier + 1).min(max_tier);
            if next_tier > self.meta.threat_unlocked {
                self.meta.threat_unlocked = next_tier;
                self.run.new_threat = Some(next_tier);
            }
            if !self.run.endless {
                self.run.status = RunStatus::Victory;
                if !self.won {
                    self.won = true;
                    self.run.first_crest = true;
                    events.push("Wind crest won! Return to the lab.".into());
                } else {
                    let tier_idx = (self.run.threat_tier as usize).min(data().threat_tiers.len() - 1);
                    events.push(format!("{} cleared!", data().threat_tiers[tier_idx].name));
                }
            } else {
                events.push("Boss defeated!".into());
                self.on_endless_boss_killed(events);
                self.open_route_draft(true, events);
            }
        } else if mini_boss_killed && !self.run.endless && self.run.act < 2 {
            self.open_route_draft(false, events);
        }
    }

    fn tick_drops(&mut self, dt: f32, stats: &Stats, events: &mut Vec<String>) {
        let mut keep = vec![];
        let mut magnet_all = false;
        let drops = std::mem::take(&mut self.run.drops);
        for mut d in drops {
            d.age += dt;
            let dx = self.x - d.x;
            let dy = self.y - d.y;
            let dist = dx.hypot(dy).max(0.01);
            let pull_r = if d.kind == 0 {
                stats.pickup_radius
            } else {
                1.8
            };
            if d.kind == 0 && d.age > 12.0 && dist > 24.0 { continue; }
            if d.kind != 0 && d.age > 15.0 { d.magnet = true; }
            if d.magnet || dist <= pull_r {
                let speed = if d.magnet { 13.5 } else { 8.8 };
                d.x += (dx / dist) * speed * dt;
                d.y += (dy / dist) * speed * dt;
            }
            let collect_r = if d.kind == 0 { 0.65 } else { 0.78 };
            if dist <= collect_r {
                if self.relic_count(4) > 0 {
                    if let Some(m) = self.team.get_mut(self.active) {
                        if m.hp > 0 && m.hp < m.max {
                            m.hp = (m.hp + 1).min(m.max);
                        }
                    }
                }
                match d.kind {
                    0 => {
                        let gain = ((d.value as f32) * stats.xp_mult).round().max(1.0) as u32;
                        self.run.run_xp += gain;
                        self.run.fx.push(FxEvent {
                            kind: 8,
                            element: if d.tier > 0 { 7 } else { 1 },
                            x: d.x,
                            y: d.y,
                            radius: 0.4,
                            ..Default::default()
                        });
                    }
                    1 => {
                        // Eggs stored in Meta Incubator (NOT auto-hatched mid-run!)
                        let sp = d.value as usize;
                        if sp >= WILD_PARTNERS { continue; }
                        self.meta.eggs[sp] += 1;
                        self.run.collected_eggs[sp] += 1;
                        self.run.run_xp += 15;
                        self.run.resonance = (self.run.resonance + 10.0 * stats.res_mult).min(100.0);
                        self.run.fx.push(FxEvent {
                            kind: 5,
                            element: data().species[sp].kind,
                            x: self.x,
                            y: self.y,
                            radius: 1.5,
                            ..Default::default()
                        });
                        events.push(format!(
                            "Collected {} Egg! Stored in Incubator",
                            data().species[sp].name
                        ));
                    }
                    2 => {
                        if let Some(m) = self.team.get_mut(self.active) {
                            let heal = ((m.max as f32) * 0.28 * stats.heal_mult).round().max(1.0) as i32;
                            m.hp = (m.hp + heal).min(m.max);
                        }
                        self.run.fx.push(FxEvent {
                            kind: 8,
                            element: 2,
                            x: self.x,
                            y: self.y,
                            radius: 0.9,
                            ..Default::default()
                        });
                    }
                    4 => {
                        // Relic Chest!
                        self.run.fx.push(FxEvent {
                            kind: 7,
                            element: 7,
                            x: self.x,
                            y: self.y,
                            radius: 2.0,
                            ..Default::default()
                        });
                        self.open_relic_draft_tier(d.tier);
                        events.push("Relic Blessing!".into());
                    }
                    _ => {
                        magnet_all = true;
                        self.run.fx.push(FxEvent {
                            kind: 4,
                            element: 7,
                            x: self.x,
                            y: self.y,
                            radius: 2.0,
                            ..Default::default()
                        });
                    }
                }
            } else {
                keep.push(d);
            }
        }
        if magnet_all {
            for d in &mut keep {
                if d.kind == 0 {
                    d.magnet = true;
                }
            }
        }
        self.run.drops = keep;
    }

    fn trigger_level_up(&mut self) {
        let need = self.xp_next();
        self.run.run_xp = self.run.run_xp.saturating_sub(need);
        self.run.run_level += 1;
        if self.run.run_level % 2 == 0 {
            let target = (3 + (self.run.run_level as i32) / 2).min(99);
            for m in &mut self.team {
                m.level_up_to(target);
            }
        }
        let st = self.stats();
        self.on_awaken_level_up(&st);
        self.roll_level_choices();
        self.run.status = RunStatus::LevelUp;
        self.run.fx.push(FxEvent {
            kind: 7,
            element: 7,
            x: self.x,
            y: self.y,
            radius: 2.2,
            ..Default::default()
        });
    }

    fn roll_level_choices(&mut self) {
        let db = data();
        let mut evo_offers = vec![];
        for s in &self.run.active_skills {
            if s.level == 5 {
                let pair = db.active_skills[s.id].pair_passive;
                if self.run.passive_skills.iter().any(|p| p.id == pair) {
                    evo_offers.push(UpgradeChoice {
                        kind: UpgradeKind::EvolveActive,
                        id: s.id,
                        next_level: 6,
                    });
                }
            }
        }

        let mut squad_elem_mask: u8 = 0;
        for m in &self.team {
            squad_elem_mask |= 1u8 << db.species[m.id].kind.min(7);
        }

        let max_act = self.max_active_slots();
        let mut actives: Vec<(UpgradeChoice, u32)> = vec![];
        for id in 0..db.active_skills.len() {
            if self.is_active_banished(id) {
                continue;
            }
            if let Some(s) = self.run.active_skills.iter().find(|x| x.id == id) {
                if s.level < 5 {
                    let pair_owned = self.run.passive_skills.iter().any(|p| p.id == db.active_skills[id].pair_passive);
                    let w = if s.level >= 3 && pair_owned { 6 } else { 4 };
                    actives.push((
                        UpgradeChoice {
                            kind: UpgradeKind::Active,
                            id,
                            next_level: s.level + 1,
                        },
                        w,
                    ));
                }
            } else if self.run.active_skills.len() < max_act {
                let kind_bit = 1u8 << db.active_skills[id].kind.min(7);
                let w = if squad_elem_mask & kind_bit != 0 { 2 } else { 1 };
                actives.push((
                    UpgradeChoice {
                        kind: UpgradeKind::Active,
                        id,
                        next_level: 1,
                    },
                    w,
                ));
            }
        }

        let mut passives: Vec<(UpgradeChoice, u32)> = vec![];
        for id in 0..db.passive_skills.len() {
            if self.is_passive_banished(id) {
                continue;
            }
            let mut max_pair_lv = 0u8;
            for s in &self.run.active_skills {
                if s.level < 6 && db.active_skills[s.id].pair_passive == id {
                    max_pair_lv = max_pair_lv.max(s.level);
                }
            }
            if let Some(p) = self.run.passive_skills.iter().find(|x| x.id == id) {
                if p.level < 5 {
                    let w = if max_pair_lv >= 3 { 5 } else { 3 };
                    passives.push((
                        UpgradeChoice {
                            kind: UpgradeKind::Passive,
                            id,
                            next_level: p.level + 1,
                        },
                        w,
                    ));
                }
            } else if self.run.passive_skills.len() < 6 {
                let w = if max_pair_lv >= 3 {
                    7
                } else if max_pair_lv >= 1 {
                    5
                } else {
                    1
                };
                passives.push((
                    UpgradeChoice {
                        kind: UpgradeKind::Passive,
                        id,
                        next_level: 1,
                    },
                    w,
                ));
            }
        }

        let pop_weighted = |seed: &mut u32, items: &mut Vec<(UpgradeChoice, u32)>| -> Option<UpgradeChoice> {
            let total_w: u32 = items.iter().map(|x| x.1).sum();
            if total_w == 0 || items.is_empty() {
                return None;
            }
            let mut ticket = roll(seed, total_w);
            let mut pick_idx = items.len() - 1;
            for (i, &(_, w)) in items.iter().enumerate() {
                if ticket < w {
                    pick_idx = i;
                    break;
                }
                ticket -= w;
            }
            Some(items.swap_remove(pick_idx).0)
        };

        let mut choices = vec![];
        // Prioritize Super-Skill Evolutions!
        if !evo_offers.is_empty() {
            choices.push(evo_offers.remove(0));
        }
        if !actives.is_empty() && choices.len() < 3 {
            if let Some(ch) = pop_weighted(&mut self.seed, &mut actives) {
                choices.push(ch);
            }
        }
        if !passives.is_empty() && choices.len() < 3 {
            if let Some(ch) = pop_weighted(&mut self.seed, &mut passives) {
                choices.push(ch);
            }
        }
        let mut rest: Vec<(UpgradeChoice, u32)> = vec![];
        rest.extend(evo_offers.into_iter().map(|c| (c, 10)));
        rest.extend(actives);
        rest.extend(passives);
        while choices.len() < 3 && !rest.is_empty() {
            if let Some(ch) = pop_weighted(&mut self.seed, &mut rest) {
                choices.push(ch);
            }
        }
        while choices.len() < 3 {
            choices.push(UpgradeChoice {
                kind: UpgradeKind::HealBonus,
                id: 0,
                next_level: 1,
            });
        }
        self.run.level_choices = choices;
    }

    pub fn hud(&self) -> HudSnapshot {
        let stats = self.stats();
        let db = data();
        let hp_mult = if is_wild_map(self.map) { stats.max_hp_mult } else { 1.0 };
        let team = self
            .team
            .iter()
            .take(6)
            .map(|m| TeamView {
                id: m.id,
                uid: m.uid,
                level: m.level,
                hp: ((m.hp as f32) * hp_mult).round() as i32,
                max: ((m.max as f32) * hp_mult).round() as i32,
                shiny: m.shiny,
                stars: m.stars,
                evo: m.evo,
            })
            .collect();
        let active_skills = self
            .run
            .active_skills
            .iter()
            .map(|s| {
                let total = db.active_skills[s.id].cooldown * stats.cdr;
                ActiveSkillView {
                    id: s.id,
                    level: s.level,
                    cd_ratio: if total > 0.01 {
                        (s.cd / total).clamp(0.0, 1.0)
                    } else {
                        0.0
                    },
                }
            })
            .collect();
        let boss = self
            .run
            .enemies
            .iter()
            .find(|e| e.boss)
            .or_else(|| self.run.enemies.iter().find(|e| e.mini_boss))
            .map(|b| BossView {
                species: b.species,
                hp: b.hp,
                max_hp: b.max_hp,
                enraged: b.enraged,
                shield: b.shield,
                shield_max: b.shield_max,
                weak_mask: b.weak_mask,
                broken: b.break_t > 0.0,
                mini_boss: b.mini_boss && !b.boss,
                apex_lord: b.apex_lord,
                apex_p2: b.apex_p2,
                molten_armor: b.molten_armor,
                channel_t: b.channel_t,
                channel_kind: b.channel_kind,
                vuln_t: b.vuln_t,
            });
        let shrine = if self.run.shrine_active {
            Some([self.run.shrine_x, self.run.shrine_y, self.run.shrine_prog])
        } else {
            None
        };
        let treasure_pos = self
            .run
            .enemies
            .iter()
            .find(|e| e.treasure && e.hp > 0.0)
            .map(|e| [e.x, e.y]);
        HudSnapshot {
            shift: self.run.shift,
            report: matches!(self.run.status, RunStatus::Victory | RunStatus::Defeat)
                .then(|| RunReport {
                    cores: self.run.earned_cores,
                    practice: self.run.earned_practice,
                    first_crest: self.run.first_crest,
                    unlocked: self.run.new_threat,
                    recap: self.run.damage_recap.build_recap(),
                    extracted: self.run.extracted,
                    extraction_mult: if self.run.endless {
                        self.run.extraction_mult
                    } else {
                        1.0
                    },
                    extraction_bonus_shards: self.run.extraction_bonus_shards,
                    awakenings: (0..PARTNERS)
                        .filter_map(|sp| {
                            (self.run.awakenings[sp] > 0)
                                .then_some((sp, self.run.awakenings[sp], self.run.awaken_tiers[sp]))
                        })
                        .collect(),
                    keystone: self.run.keystone.map(|k| (k as usize, self.run.keystone_overloaded)),
                }),
            milestones: [MINI_TIMES[0], MINI_TIMES[1], REGION_TIME],
            next_target: if !is_wild_map(self.map) || boss.as_ref().is_some_and(|b| !b.mini_boss) {
                None
            } else if self.run.endless {
                Some(("endless", self.run.next_boss_time))
            } else if let Some(&time) = MINI_TIMES.get(self.run.mini_boss_count as usize) {
                Some(("mini", time))
            } else {
                Some(("region", self.run.next_boss_time))
            },
            map: self.map,
            minutes: (self.minutes as u32) % 1440,
            quest: self.quest(),
            team,
            active: self.active,
            seen: self.seen,
            won: self.won,
            done: self.done,
            best_time: self.best_time,
            total_kills: self.total_kills,
            eggs_hatched: self.eggs_hatched,
            near_npc: self.near_npc(),
            status: self.run.status,
            elapsed: self.run.elapsed,
            mob_count: self.run.enemies.len(),
            wave: self.run.wave,
            kills: self.run.kills,
            run_level: self.run.run_level,
            run_xp: self.run.run_xp,
            xp_next: self.xp_next(),
            active_skills,
            passive_skills: self.run.passive_skills.clone(),
            level_choices: self.run.level_choices.clone(),
            dash_cd_ratio: (self.run.dash_cd / stats.dash_cd_max).clamp(0.0, 1.0),
            switch_cd_ratio: (self.run.switch_cd / 0.6).clamp(0.0, 1.0),
            resonance: self.run.resonance,
            haste_active: self.run.haste_t > 0.0,
            tag_active: self.run.tag_buff_t > 0.0,
            shield_hp: self.run.shield_hp,
            rerolls_left: self.run.rerolls_left,
            revives_left: self.run.revives_left,
            earned_shards: self.run.earned_shards,
            collected_eggs_total: self.run.collected_eggs.iter().sum(),
            graze_count: self.run.graze_count,
            threat_tier: self.run.threat_tier,
            endless: self.run.endless,
            boss_kills: self.run.boss_kills,
            enemy_scale: self.enemy_scaling().display_scale,
            auto_cast: self.auto_cast,
            assist_charge: self.run.assist_charge,
            relics: self.run.relics.clone(),
            relic_choices: self.run.relic_choices.clone(),
            relic_tag_counts: self.relic_tag_counts(),
            synergies: self.active_synergies(),
            phenomenon: self.run.phenomenon,
            phenomenon_t: self.run.phenomenon_t,
            shrine,
            treasure_pos,
            poi: self.poi_view(),
            extraction: self.extraction_view(),
            extraction_mult: if self.run.endless {
                self.run.extraction_mult
            } else {
                1.0
            },
            extraction_next_cd: if self.run.endless && self.run.extraction.is_none() {
                self.run.extraction_cd.max(0.0)
            } else {
                0.0
            },
            terrain_buff: self.terrain_buff_view(),
            banishes_left: self.run.banishes_left,
            awakenings: self.run.awakenings,
            awaken_tiers: self.run.awaken_tiers,
            keystone: self.run.keystone,
            keystone_overloaded: self.run.keystone_overloaded,
            awaken_choices: self.run.awaken_choices.clone(),
            keystone_choices: self.run.keystone_choices.clone(),
            shrine_choices: self.run.shrine_choices.clone(),
            frenzy_trial_t: self.run.frenzy_trial_t,
            act: self.run.act,
            route_modifier: self.run.route_modifier,
            route_choices: self.run.route_choices.clone(),
            contraptions: self.contraption_views(),
            context_prompt: self.context_prompt_view(),
            roaming_pos: self
                .run
                .enemies
                .iter()
                .find(|e| e.roaming && e.hp > 0.0)
                .map(|e| [e.x, e.y, if is_capturable(e) { 1.0 } else { 0.0 }]),
            bond_count: self.run.bond_companions.len() as u8,
            captured_count: self.run.captured_count,
            camp_budget: self.camp_budget(),
            camp_buys_left: self.run.camp_buys_left,
            camp_offers: self.run.camp_offers.clone(),
            earned_sigils: self.run.earned_sigils,
            boss,
            meta: self.meta_snapshot(),
        }
    }
}
