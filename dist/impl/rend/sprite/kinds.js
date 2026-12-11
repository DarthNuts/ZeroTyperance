const ENEMY_DESCRIPTORS_FORMAT = "zt-data/1";
const ENEMY_DESCRIPTORS_NAME = "enemy_descriptors";
const IN_USE_BIT = 1;
function isInt(v) {
    return typeof v === "number" && Number.isInteger(v);
}
export function enemyKindsFrom(doc) {
    const file = "enemy_descriptors.json";
    const d = doc;
    if (!d || typeof d !== "object")
        throw new Error(`${file}: not an object`);
    if (d.format !== ENEMY_DESCRIPTORS_FORMAT)
        throw new Error(`${file}: format ${String(d.format)}, expected ${ENEMY_DESCRIPTORS_FORMAT}`);
    if (d.name !== ENEMY_DESCRIPTORS_NAME)
        throw new Error(`${file}: name ${String(d.name)}, expected ${ENEMY_DESCRIPTORS_NAME}`);
    const types = d.data?.types;
    if (!Array.isArray(types))
        throw new Error(`${file}: no data.types list`);
    const out = new Map();
    for (const row of types) {
        const l = row.live;
        if (typeof row.type !== "string" || !l)
            throw new Error(`${file}: a row without type or live record`);
        const v = l.vectors;
        if (!isInt(l.spawn_marker_class) || !isInt(l.flags) || !isInt(l.hp) || !isInt(l.z) || !isInt(l.corpse_tile_class) || !isInt(l.spawn_sound_id)) {
            throw new Error(`${file}: the live record of ${row.type} lacks an integer member (spawn_marker_class, flags, hp, z, corpse_tile_class, spawn_sound_id)`);
        }
        if (!v || typeof v.ai !== "string" || typeof v.draw !== "string" || typeof v.damage !== "string" || typeof v.death !== "string") {
            throw new Error(`${file}: the live record of ${row.type} lacks the four vector names`);
        }
        if (out.has(l.spawn_marker_class))
            throw new Error(`${file}: two rows share the marker class ${l.spawn_marker_class}`);
        const cv = row.corpse?.vectors;
        const corpseVectors = cv && typeof cv.ai === "string" && typeof cv.draw === "string" && typeof cv.damage === "string" && typeof cv.death === "string" ? Object.freeze({ ai: cv.ai, draw: cv.draw, damage: cv.damage, death: cv.death }) : null;
        out.set(l.spawn_marker_class, Object.freeze({
            type: row.type,
            markerClass: l.spawn_marker_class,
            flags: l.flags | IN_USE_BIT,
            vectors: Object.freeze({ ai: v.ai, draw: v.draw, damage: v.damage, death: v.death }),
            hp: l.hp,
            z: l.z,
            corpseClass: l.corpse_tile_class,
            sound: l.spawn_sound_id,
            art: `${row.type}.art`,
            corpseVectors,
        }));
    }
    return out;
}
