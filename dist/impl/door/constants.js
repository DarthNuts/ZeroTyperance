export const DOOR_DATA_FORMAT = "zt-spec-data/1";
const PREFIX = "DOOR.";
const IDS = [
    "QUEUE_SIZE", "BOX", "OPEN_TIMER", "TIMER_STEP", "TIMER_MAX", "TIMER_REMOVE", "REOPEN",
    "CLOSED_CLASS_X", "CLOSED_CLASS_Y", "OPEN_CLASS_X", "OPEN_CLASS_Y", "ENTRY_TYPE", "SFX_ID", "SFX_NOTE",
];
function isInt(v) {
    return typeof v === "number" && Number.isInteger(v);
}
export function doorConstantsFrom(doc) {
    const d = doc;
    if (!d || typeof d !== "object")
        throw new Error("door.json: not an object");
    if (d.format !== DOOR_DATA_FORMAT)
        throw new Error(`door.json: format ${String(d.format)}, expected ${DOOR_DATA_FORMAT}`);
    if (!Array.isArray(d.constants))
        throw new Error("door.json: no constants list");
    const values = new Map();
    for (const c of d.constants) {
        if (typeof c.id !== "string" || !c.id.startsWith(PREFIX))
            throw new Error(`door.json: constant id ${String(c.id)} is not a DOOR.* id`);
        values.set(c.id.slice(PREFIX.length), c.value);
    }
    const known = new Set(IDS);
    for (const id of values.keys())
        if (!known.has(id))
            throw new Error(`door.json: unknown constant ${PREFIX}${id}`);
    const out = {};
    for (const id of IDS) {
        const v = values.get(id);
        if (!isInt(v))
            throw new Error(`door.json: ${PREFIX}${id} is missing or not an integer`);
        out[id] = v;
    }
    const C = out;
    if (C.REOPEN !== 1)
        throw new Error("door.json: DOOR.REOPEN must be 1 (0 needs a hidden closing state that the original does not have, spec 4.3)");
    return Object.freeze(C);
}
