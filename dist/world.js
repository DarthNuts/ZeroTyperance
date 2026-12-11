export const EPISODE_NAMES = ["basement", "highrise", "spaceship", "unknown"];
export const CHARACTER_NAMES = ["gjoerup", "haile", "ishii", "ramos", "wolf", "unknown"];
export const WEAPON_NAMES = [
    "bio_scanner", "bullet_proof_vest", "fire_extinguisher", "fire_proof_suit", "fists",
    "flame_thrower", "flash_light", "hand_grenade", "handgun", "laser_aimed_gun", "mine",
    "night_vision", "none", "pulse_laser", "rocket_launcher", "shotgun", "unknown",
];
export const ITEM_NAMES = [
    "bio_scanner", "bullet_proof_vest", "empty", "fire_extinguisher", "fire_proof_suit",
    "flame_thrower", "flash_light", "hand_grenade", "handgun", "laser_aimed_gun", "mine",
    "night_vision", "pulse_laser", "rocket_launcher", "shotgun", "unknown",
];
export const LINK_ROLE_NAMES = ["role1", "role2", "single", "unknown"];
export const POOL_CHAIN_STATES = ["ok", "cycle", "bad_pointer"];
const REC_DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
const OTHER_ENTITY_TYPES = ["enemy.gib", "projectile.rocket", "unknown"];
export const ENTITY_TYPES = [...REC_DIGITS.map((d) => `enemy.rec${d}`), ...OTHER_ENTITY_TYPES];
export const TYPE_ALIASES = ["hydaca", "boss", null];
export const ENTITY_FORMS = ["live", "corpse", "unknown"];
const REC_VECTOR_SUFFIXES = [
    "ai", "corpse.ai", "corpse.damage", "corpse.draw", "damage", "draw", "mp_secondary", "mp_spawn_init",
];
const OTHER_VECTORS = [
    "enemy.corpse_death.a", "enemy.corpse_death.b", "enemy.death.a", "enemy.death.b",
    "enemy.rec3.ai_alt1",
    "enemy.gib.ai", "enemy.gib.damage", "enemy.gib.draw", "enemy.gib.secondary",
    "flame.ground.ai", "flame.ground.draw", "flame.stream.ai", "flame.stream.ai_in_wall",
    "impact.hit.ai", "impact.hit.draw",
    "mine.blast.ai", "mine.blast.draw", "mine.placed.ai", "mine.placed.damage", "mine.placed.draw",
    "projectile.rocket.ai", "projectile.rocket.draw", "projectile.shot.ai", "projectile.shot.draw", "grenade.thrown.ai", "grenade.thrown.ai_alt", "grenade.thrown.draw", "camera.ai", "camera.draw", "camera.pop.ai", "camera.pop.draw", "camera.damage", "camera.death",
    "link.mirror.event10_tag0a", "link.mirror.event10_tag0b",
    "link.player_mirror.damage", "link.player_mirror.draw",
    "none", "particle.burst.ai", "particle.burst.despawn", "particle.burst.draw", "remove", "unknown",
];
export const VECTOR_NAMES = [
    ...REC_DIGITS.flatMap((d) => REC_VECTOR_SUFFIXES.map((s) => `enemy.rec${d}.${s}`)),
    ...OTHER_VECTORS,
];
const OTHER_ARTS = ["enemy.rec1.art_alt1", "enemy.gib.art", "link.player.art", "none", "unknown"];
export const ART_NAMES = [
    ...REC_DIGITS.map((d) => `enemy.rec${d}.art`), ...OTHER_ARTS,
];
export const HIDDEN_TARGET_NAMES = ["none", "player", "unknown"];
const NAMED_INT = { value: true };
const VEC2 = { x: true, y: true };
const VEC3 = { x: true, y: true, z: true };
export const ENTITY_SHAPE = {
    slot: true,
    type: ENTITY_TYPES,
    type_alias: TYPE_ALIASES,
    form: ENTITY_FORMS,
    flags: { value: true, in_use: true, on_floor: true, alive: true, link_mirror: true },
    vec: { damage: VECTOR_NAMES, draw: VECTOR_NAMES, ai: VECTOR_NAMES, death: VECTOR_NAMES, secondary: VECTOR_NAMES },
    timer: true,
    pos: VEC3,
    prev: VEC2,
    vel: VEC3,
    floor: true,
    state: true,
    counter: true,
    hp: true,
    anim: true,
    tag: true,
    art: ART_NAMES,
    cell_class: { alive: true, dead: true },
    hidden: { waypoint: VEC2, bite_cooldown: true, change_timer: true, second_life: true, origin: VEC2, hit_mark: true, target: HIDDEN_TARGET_NAMES, cells_around: [true] },
};
export const PLAYER_SHAPE = {
    pos: VEC2,
    angle: true,
    hp: true,
    eye_offset: true,
    z_vel: true,
    jump_timer: true,
    knockback: VEC2,
    speed: { forward: true, side: true },
    bob_acc: true,
    character: { ...NAMED_INT, name: CHARACTER_NAMES },
    weapon: {
        current: { ...NAMED_INT, name: WEAPON_NAMES },
        pending: { ...NAMED_INT, name: WEAPON_NAMES },
    },
    passive: { night_vision: true, flash_light: true, bio_scanner: true, bullet_proof_vest: true, fire_proof_suit: true },
};
export const CORE_SHAPE = { frame: true, rng: { seed: true }, phase: true };
export const WORLD_SHAPE = {
    schema: ["world/1"],
    core: CORE_SHAPE,
    options: { sound: { value: true, music: true, voice_announce: true, sfx: true, pcm_voice: true } },
    level: { episode: { ...NAMED_INT, name: EPISODE_NAMES }, sub_id: true, byte: true },
    map: { floor: true },
    player: PLAYER_SHAPE,
    team: { alive: { ishii: true, haile: true, wolf: true, ramos: true, gjoerup: true } },
    floor: { secured: true, secured_phase: true, enemies_remaining: true },
    intro: { camera: { angle: true, distance: true } },
    message: { voice_timer: true },
    link: { role: { ...NAMED_INT, name: LINK_ROLE_NAMES }, health: true },
    entity_pool: { count: true, head_slot: true, walked: true, chain: POOL_CHAIN_STATES },
    entities: [ENTITY_SHAPE],
    inventory: [{ slot: true, item: { ...NAMED_INT, name: ITEM_NAMES }, amount: true }],
};
