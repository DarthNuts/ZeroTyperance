export const LIGHT_PREFIX = "LIGHT.";
const LIGHT_IDS = ["ITEM", "ABSENT", "GRANT", "CAP", "DRAIN_PHASE", "DRAIN_MASK", "DRAIN_STEP", "NIGHT_VISION_ITEM", "NIGHT_VISION_PHASE"];
function isInt(v) {
    return typeof v === "number" && Number.isInteger(v);
}
export function lightConstantsFrom(doc) {
    const d = doc;
    if (!d || typeof d !== "object" || !Array.isArray(d.light_constants))
        throw new Error("weapon.json: no light_constants table (ZT-PLAYER-WEAPON 4.9a)");
    const values = new Map();
    for (const c of d.light_constants) {
        if (typeof c.id !== "string" || !c.id.startsWith(LIGHT_PREFIX))
            throw new Error(`weapon.json: light constant id ${String(c.id)} is not a LIGHT.* id`);
        const id = c.id.slice(LIGHT_PREFIX.length);
        if (values.has(id))
            throw new Error(`weapon.json: light constant ${c.id} is doubled`);
        values.set(id, c.value);
    }
    const out = {};
    for (const id of LIGHT_IDS) {
        const v = values.get(id);
        if (!isInt(v))
            throw new Error(`weapon.json: ${LIGHT_PREFIX}${id} is missing or not an integer`);
        out[id] = v;
    }
    for (const id of values.keys())
        if (!LIGHT_IDS.includes(id))
            throw new Error(`weapon.json: unknown light constant ${LIGHT_PREFIX}${id}`);
    return Object.freeze(out);
}
