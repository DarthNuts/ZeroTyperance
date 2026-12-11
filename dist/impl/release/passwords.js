import { decodePassword, episodeOfLevelByte, floorOfLevelByte } from "../password/codec.js";
export const PASSWORD_LENGTH = 9;
export function loadExtraCodes(json, rows) {
    const root = json;
    const list = root?.data?.named ?? root?.named;
    if (!Array.isArray(list))
        return [];
    const known = new Set(rows.map((r) => r.code));
    return list
        .map((r) => ({ code: String(r.code), episode: Number(r.episode), floor: Number(r.floor) }))
        .filter((r) => !known.has(r.code));
}
export function normalizeEntry(text) {
    let out = "";
    for (const ch of text)
        out += ch === "0" ? "O" : ch === "1" || ch === "I" || ch === "l" ? "i" : ch;
    return out;
}
export function checkPassword(tables, code) {
    if ([...code].length !== PASSWORD_LENGTH)
        return null;
    for (const ch of code)
        if (!tables.alphabet.includes(ch) && !tables.literals.some((l) => l.code === code))
            return null;
    const rec = decodePassword(tables, code, [0, 0, 0, 0, 0]);
    if (rec === null)
        return null;
    return { episode: episodeOfLevelByte(rec.level_byte), floor: floorOfLevelByte(rec.level_byte), levelByte: rec.level_byte };
}
export function slotOfLevel(rows, episode, floor) {
    return rows.findIndex((r) => r.episode === episode && r.floor === floor);
}
export function readSlots(saved, slots, check) {
    const list = Array.isArray(saved) ? saved : [];
    return Array.from({ length: slots }, (_, i) => {
        const v = list[i];
        if (typeof v !== "string" || [...v].length !== PASSWORD_LENGTH)
            return "";
        if (check !== null && check(v) === null)
            return "";
        return v;
    });
}
export function storeInSlot(slots, rows, code, target) {
    const slot = slotOfLevel(rows, target.episode, target.floor);
    if (slot < 0 || slot >= slots.length)
        return null;
    const out = [...slots];
    out[slot] = code;
    return { slots: out, slot };
}
export function clearSlot(slots, slot) {
    const out = [...slots];
    if (slot >= 0 && slot < out.length)
        out[slot] = "";
    return out;
}
