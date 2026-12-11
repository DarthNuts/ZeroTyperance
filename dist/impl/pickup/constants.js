const PICKUP_INT_IDS = [
    "CLASS_LOW_LIMIT", "CLASS_HIGH_LIMIT", "CLASS_ITEM_BASE", "SLOTS", "ITEM_SOUND", "HP_MAX", "LOOT_ITEM", "QUEUE_SIZE",
];
const PICKUP_MEDIPACK_INT_IDS = ["CLASS", "HEAL", "HEAL_CHAR2", "CHAR2", "SOUND"];
const PICKUP_DISPLAY_INT_IDS = ["RELOAD", "STEP_BASE"];
const PICKUP_HEALTH_INT_IDS = ["HIGH", "LOW"];
const PICKUP_GUARD_INT_IDS = ["ENDS_ANNOUNCEMENT", "DROPS_VOICE"];
const PICKUP_MSG_IDS = ["MEDIPACK", "HANDGUN", "HEALTH_LOW", "HEALTH_CRITICAL", "AMMO_LOW"];
const PICKUP_MSG_WITH_VOICE = ["MEDIPACK", "HEALTH_LOW", "HEALTH_CRITICAL", "AMMO_LOW"];
const PICKUP_CHAIN_INT_IDS = ["START", "PROCEED_AT"];
const PICKUP_FLOW_MSG_IDS = ["ZERO", "PROCEED", "SECURED", "NOT_SECURED"];
const PICKUP_ADD_INT_IDS = ["CLAMP_TO_CAP"];
export const PICKUP_DATA_FORMAT = "zt-spec-data/1";
export const PICKUP_SPEC = "ZT-WORLD-PICKUP";
export const PICKUP_PREFIX = "PICKUP.";
export const PICKUP_ID_COUNT = 40;
function isInt(v) {
    return typeof v === "number" && Number.isInteger(v);
}
function isRows(v) {
    return Array.isArray(v) && v.length > 0 && v.every((r) => typeof r === "string");
}
function isVoiceList(v) {
    return Array.isArray(v) && v.every((e) => Array.isArray(e) && e.length === 2 && e.every(isInt));
}
export function pickupConstantsFrom(doc) {
    const file = "pickup.json";
    const d = doc;
    if (!d || typeof d !== "object")
        throw new Error(`${file}: not an object`);
    if (d.format !== PICKUP_DATA_FORMAT)
        throw new Error(`${file}: format ${String(d.format)}, expected ${PICKUP_DATA_FORMAT}`);
    if (d.spec !== PICKUP_SPEC)
        throw new Error(`${file}: spec ${String(d.spec)}, expected ${PICKUP_SPEC}`);
    if (!Array.isArray(d.constants))
        throw new Error(`${file}: no constants array`);
    const values = new Map();
    for (const c of d.constants) {
        if (typeof c.id !== "string" || !c.id.startsWith(PICKUP_PREFIX))
            throw new Error(`${file}: a constant without a ${PICKUP_PREFIX}* id: ${JSON.stringify(c.id)}`);
        if (values.has(c.id))
            throw new Error(`${file}: ${c.id} appears twice`);
        values.set(c.id, c.value);
    }
    const known = [];
    const take = (id, check, what) => {
        const v = values.get(PICKUP_PREFIX + id);
        if (v === undefined)
            throw new Error(`${file}: ${PICKUP_PREFIX}${id} (used by the spec) is missing`);
        if (!check(v))
            throw new Error(`${file}: ${PICKUP_PREFIX}${id} is not ${what}`);
        known.push(id);
        return v;
    };
    const out = {};
    for (const id of PICKUP_INT_IDS)
        out[id] = take(id, isInt, "an integer");
    const groupOf = (name, ids) => {
        const g = {};
        for (const id of ids)
            g[id] = take(`${name}.${id}`, isInt, "an integer");
        return Object.freeze(g);
    };
    out["MEDIPACK"] = groupOf("MEDIPACK", PICKUP_MEDIPACK_INT_IDS);
    out["DISPLAY"] = groupOf("DISPLAY", PICKUP_DISPLAY_INT_IDS);
    out["HEALTH"] = groupOf("HEALTH", PICKUP_HEALTH_INT_IDS);
    out["GUARD"] = groupOf("GUARD", PICKUP_GUARD_INT_IDS);
    const msg = {};
    for (const id of PICKUP_MSG_IDS) {
        const m = { TEXT: Object.freeze([...take(`MSG.${id}.TEXT`, isRows, "a list of rows")]) };
        if (PICKUP_MSG_WITH_VOICE.includes(id)) {
            m["VOICE"] = Object.freeze(take(`MSG.${id}.VOICE`, isVoiceList, "a voice list of [blanks, request] pairs").map((e) => Object.freeze([e[0], e[1]])));
        }
        msg[id] = Object.freeze(m);
    }
    out["MSG"] = Object.freeze(msg);
    out["CHAIN"] = groupOf("CHAIN", PICKUP_CHAIN_INT_IDS);
    const isTextId = (v) => typeof v === "string" && /^messages\.\d+$/.test(v);
    const flow = {};
    for (const id of PICKUP_FLOW_MSG_IDS) {
        flow[id] = Object.freeze({
            ID: take(`MSG.${id}.ID`, isTextId, "an extractor id messages.NN"),
            VOICE: Object.freeze(take(`MSG.${id}.VOICE`, isVoiceList, "a voice list of [blanks, request] pairs").map((e) => Object.freeze([e[0], e[1]]))),
        });
    }
    out["FLOW_MSG"] = Object.freeze(flow);
    const isVectors = (v) => Array.isArray(v) && v.every((e) => Array.isArray(e) && e.length === 4 && e.slice(0, 3).every(isInt) && (e[3] === null || isInt(e[3])));
    out["ADD"] = Object.freeze({ ...groupOf("ADD", PICKUP_ADD_INT_IDS), VECTORS: Object.freeze(take("ADD.VECTORS", isVectors, "a list of [amount, grant, cap, new amount or null]").map((e) => Object.freeze([e[0], e[1], e[2], e[3]]))) });
    for (const id of values.keys()) {
        if (!known.includes(id.slice(PICKUP_PREFIX.length)))
            throw new Error(`${file}: ${id} is not an id this implementation knows; spec and data file disagree`);
    }
    if (known.length !== PICKUP_ID_COUNT)
        throw new Error(`${file}: this implementation knows ${known.length} ids, the spec says ${PICKUP_ID_COUNT}`);
    return Object.freeze(out);
}
export function pickupMessagesFrom(doc) {
    const d = doc;
    if (!d || !Array.isArray(d.entries))
        throw new Error("pickup_messages.json: no entries array");
    const out = new Map();
    for (const e of d.entries) {
        const m = e.meta;
        if (!m || !isInt(m.item_id) || !isRows(m.lines))
            throw new Error("pickup_messages.json: an entry without meta.item_id and meta.lines");
        if (out.has(m.item_id))
            throw new Error(`pickup_messages.json: item ${m.item_id} has two messages`);
        out.set(m.item_id, Object.freeze([...m.lines]));
    }
    return out;
}
export function messagesFrom(doc) {
    const d = doc;
    if (!d || !Array.isArray(d.entries))
        throw new Error("messages.json: no entries array");
    const out = new Map();
    for (const e of d.entries) {
        if (typeof e.id !== "string" || !e.meta || !isRows(e.meta.lines))
            throw new Error("messages.json: an entry without id and meta.lines");
        if (out.has(e.id))
            throw new Error(`messages.json: ${e.id} appears twice`);
        out.set(e.id, Object.freeze([...e.meta.lines]));
    }
    return out;
}
export function textOf(id, voice, texts) {
    const rows = texts?.get(id);
    if (rows === undefined)
        throw new Error(`${id}: no stored text (the extractor's strings/messages.json was not loaded or lacks it)`);
    return { rows, voice };
}
function voiceOf(v) {
    if (!Array.isArray(v))
        return [];
    const out = [];
    for (const e of v) {
        if (isInt(e.duration) && isInt(e.sound_id))
            out.push(Object.freeze([e.duration, e.sound_id]));
    }
    return out;
}
export function itemsDataFrom(doc, messagesDoc = null) {
    const d = doc;
    const items = d?.data?.items;
    if (!Array.isArray(items))
        throw new Error("items.json: no data.items array");
    const byId = new Map();
    const byClass = new Map();
    for (const it of items) {
        if (!isInt(it.id) || !isInt(it.map_class) || !isInt(it.cap) || !isInt(it.default_grant) || typeof it.name !== "string")
            throw new Error(`items.json: item ${JSON.stringify(it.id)} lacks id, map_class, cap, default_grant or name`);
        const row = Object.freeze({ id: it.id, mapClass: it.map_class, cap: it.cap, defaultGrant: it.default_grant, name: it.name, voice: Object.freeze(voiceOf(it.pickup_voice)) });
        if (byId.has(row.id))
            throw new Error(`items.json: item ${row.id} appears twice`);
        if (byClass.has(row.mapClass))
            throw new Error(`items.json: class ${row.mapClass} names two items`);
        byId.set(row.id, row);
        byClass.set(row.mapClass, row);
    }
    return { byId, byClass, messages: messagesDoc === null ? null : pickupMessagesFrom(messagesDoc) };
}
