const NUMERIC_IDS = [
    "TILE", "ROW_STRIDE", "Z_FLOOR", "Z_CEILING", "Z_SPAWN", "WORLD_LIMIT", "FLOOR_TAG_MAX",
    "HP_SPAWN", "LEG_TIMER_SPAWN", "COOLDOWN_SPAWN", "SPAWN_RANGE", "SPAWN_CELL_CENTER",
    "SPAWN_MARKER_CLASS", "CORPSE_CLASS", "SPECIAL_CORPSE_CLASS", "SPAWN_FLAGS",
    "SPAWN_VIEW_PULLBACK_SHIFT", "BOB_SPEED_MIN", "BOB_PHASE_SHIFT", "BOB_PHASE_MASK",
    "COIN_MASK", "CEILING_DROP_MASK", "CEILING_DROP_CHANCE", "GRAB_MASK", "GRAB_CHANCE",
    "CRAWL_SHIFT", "CRAWL_MASK", "CRAWL_BASE", "LEG_RAND_SHIFT", "LEG_RAND_MASK", "LEG_DIST_SHIFT",
    "LEG_TIMER_MODULUS", "JITTER_SHIFT", "JITTER_HIGH_SHIFT", "JITTER_BYTE_MASK", "JITTER_BIAS", "JITTER_SCALE",
    "CHASE_SHIFT", "SPEED_MAX", "WALL_RUN_SPEED", "FALL_PUSH", "GRAVITY", "FRICTION_SHIFT",
    "PUSHOFF_LOW", "PUSHOFF_HIGH", "MAGNET_LIMIT", "MAGNET_RADIUS",
    "PROBE_REACH", "PROBE_EDGE_LOW", "PROBE_EDGE_HIGH", "PROBE_SPAN_LOW", "PROBE_SPAN_HIGH", "GRAB_CLASS",
    "CLOSE_RANGE", "BITE_RANGE", "BITE_COOLDOWN", "BITE_IMPULSE", "DIAGONAL_CLASS_MIN", "DIAGONAL_CLASS_MAX",
    "DAMAGE_BASE", "HIT_HOP", "KNOCK_LOSS_SHIFT", "UNIT_SHIFT", "KNOCK_OUT_SHIFT",
    "RETARGET_MASK", "PHASE_MODULUS", "DESPAWN_RANGE",
    "CORPSE_ART_STATE", "CORPSE_FRAME_MASK", "CORPSE_CELL_FRAME_MASK", "CORPSE_RETARGET_MASK", "CORPSE_FOLD_RANGE",
    "CORPSE_KNOCK_LOSS_SHIFT",
    "FLAG_CEILING_BIT", "FLAG_FAR_BIT", "FLAG_FLOOR_BIT", "FLAG_MOVING_BITS", "FLAG_ALIVE_BIT",
    "STATE_FLOOR", "STATE_CEILING", "STATE_AIR", "STATE_N_EAST", "STATE_N_WEST", "STATE_S_EAST",
    "STATE_S_WEST", "STATE_E_NORTH", "STATE_E_SOUTH", "STATE_W_NORTH", "STATE_W_SOUTH",
    "SPAWN_SOUND", "BITE_SOUND", "DEATH_SOUND", "VOICE_CHANNEL", "BITE_VOICE_ID", "SPAWN_VOICE_ID",
    "DEATH_VOICE_ID", "VOICE_PARAM",
    "POSE_FLOOR", "POSE_CEILING", "POSE_TUMBLE", "POSE_HOP", "POSE_DYING", "VARIANT_CYCLE", "VARIANT_A",
    "VARIANT_B", "DYING_Z_SPLIT", "POSE_WALL_FRONT_A", "POSE_WALL_FRONT_B", "POSE_WALL_SIDE_A1",
    "POSE_WALL_SIDE_A2", "POSE_WALL_SIDE_B1", "POSE_WALL_SIDE_B2",
];
const LIST_IDS = ["WALL_POSES", "CREATURE_BLOCKED_CLASSES", "BOB_ANGLE_OFFSETS"];
const PREFIX = "HYD.";
export function hydConstantsFrom(docIn) {
    const doc = docIn;
    const where = "hydaca";
    if (!doc || doc.format !== "zt-spec-data/1" || doc.spec !== "ZT-ENT-HYD") {
        throw new Error(`${where}: not the zt-spec-data/1 file of ZT-ENT-HYD`);
    }
    const byId = new Map();
    for (const c of doc.constants) {
        if (!c.id.startsWith(PREFIX))
            throw new Error(`${where}: id ${c.id} does not start with ${PREFIX}`);
        const key = c.id.slice(PREFIX.length);
        if (byId.has(key))
            throw new Error(`${where}: duplicate id ${c.id}`);
        byId.set(key, c.value);
    }
    const out = {};
    for (const id of NUMERIC_IDS) {
        const v = byId.get(id);
        if (typeof v !== "number")
            throw new Error(`${where}: ${PREFIX}${id} missing or not a number`);
        out[id] = v;
    }
    for (const id of LIST_IDS) {
        const v = byId.get(id);
        if (!Array.isArray(v) || !v.every((x) => typeof x === "number"))
            throw new Error(`${where}: ${PREFIX}${id} missing or not a list of numbers`);
        out[id] = Object.freeze([...v]);
    }
    return Object.freeze(out);
}
const blockedCache = new WeakMap();
export function blockedClassesOf(C) {
    let s = blockedCache.get(C);
    if (!s) {
        s = new Set(C.CREATURE_BLOCKED_CLASSES);
        blockedCache.set(C, s);
    }
    return s;
}
export const VECTORS = {
    live: {
        aiFirst: "enemy.rec3.ai",
        ai: "enemy.rec3.ai_alt1",
        draw: "enemy.rec3.draw",
        damage: "enemy.rec3.damage",
        death: "enemy.death.a",
    },
    corpse: {
        ai: "enemy.rec3.corpse.ai",
        draw: "enemy.rec3.corpse.draw",
        damage: "enemy.rec3.corpse.damage",
        death: "enemy.corpse_death.a",
    },
    special: {
        ai: "enemy.gib.ai",
        draw: "enemy.gib.draw",
        damage: "enemy.gib.damage",
        death: "enemy.corpse_death.a",
    },
};
export const SPECIAL_CORPSE = {
    type: "enemy.gib",
    art: "enemy.gib.art",
};
