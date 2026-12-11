export const GUARD_PREFIX = "GUARD.";
function isInt(v) {
    return typeof v === "number" && Number.isInteger(v);
}
export function guardConstantsFrom(doc) {
    const d = doc;
    if (!d || typeof d !== "object" || !Array.isArray(d.guard_constants))
        throw new Error("weapon.json: no guard_constants table (ZT-PLAYER-WEAPON 4.4a)");
    const values = new Map();
    for (const c of d.guard_constants) {
        if (typeof c.id !== "string" || !c.id.startsWith(GUARD_PREFIX))
            throw new Error(`weapon.json: guard constant id ${String(c.id)} is not a GUARD.* id`);
        const id = c.id.slice(GUARD_PREFIX.length);
        if (values.has(id))
            throw new Error(`weapon.json: guard constant ${c.id} is doubled`);
        values.set(id, c.value);
    }
    const short = values.get("HOLD_SHORT");
    const long = values.get("HOLD_LONG");
    if (!isInt(short) || !isInt(long))
        throw new Error("weapon.json: GUARD.HOLD_SHORT / GUARD.HOLD_LONG missing or not integers");
    const table = values.get("HOLD_BY_REQUEST");
    if (!Array.isArray(table))
        throw new Error("weapon.json: GUARD.HOLD_BY_REQUEST missing or not a list");
    const byRequest = new Map();
    for (const e of table) {
        if (!isInt(e.request) || !isInt(e.hold))
            throw new Error("weapon.json: a GUARD.HOLD_BY_REQUEST entry without integer request / hold");
        if (e.hold !== short && e.hold !== long)
            throw new Error(`weapon.json: GUARD.HOLD_BY_REQUEST request ${e.request} holds ${e.hold}, neither HOLD_SHORT nor HOLD_LONG`);
        if (byRequest.has(e.request))
            throw new Error(`weapon.json: GUARD.HOLD_BY_REQUEST request ${e.request} is doubled`);
        byRequest.set(e.request, e.hold);
    }
    for (const id of values.keys())
        if (!["HOLD_SHORT", "HOLD_LONG", "HOLD_BY_REQUEST"].includes(id))
            throw new Error(`weapon.json: unknown guard constant ${GUARD_PREFIX}${id}`);
    return Object.freeze({ HOLD_SHORT: short, HOLD_LONG: long, HOLD_BY_REQUEST: byRequest });
}
