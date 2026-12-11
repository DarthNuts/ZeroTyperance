const STANDARD = "standard";
const NAME_MAX = 40;
export function listDevices(pads) {
    const seen = new Map();
    const out = [];
    for (const p of Array.from(pads)) {
        if (p === null || p === undefined)
            continue;
        const id = typeof p.id === "string" ? p.id : "";
        const rank = (seen.get(id) ?? 0) + 1;
        seen.set(id, rank);
        out.push({ dev: p, id, rank, standard: p.mapping === STANDARD });
    }
    return out;
}
const sameDevice = (d, ch) => ch !== "auto" && d.id === ch.id && d.rank === ch.rank;
export function autoDevice(list) {
    return list.find((d) => d.standard) ?? null;
}
export function pickDevice(list, choice) {
    if (choice !== "auto") {
        const chosen = list.find((d) => sameDevice(d, choice));
        if (chosen)
            return chosen;
    }
    return autoDevice(list);
}
export function deviceName(id) {
    const at = id.indexOf(" (");
    return (at >= 0 ? id.slice(0, at) : id).slice(0, NAME_MAX);
}
function listedText(list, d) {
    const name = deviceName(d.id);
    const same = list.filter((x) => deviceName(x.id) === name);
    const k = same.indexOf(d) + 1;
    return name + (same.length > 1 ? ` (${k} of ${same.length})` : "") + (d.standard ? "" : " - not a standard pad");
}
export const DEVICE_AUTO_NONE = "Auto: no pad - press a button on it";
export function deviceRowText(list, choice) {
    if (choice !== "auto") {
        const chosen = list.find((d) => sameDevice(d, choice));
        return chosen ? listedText(list, chosen) : `${deviceName(choice.id)} - not connected`;
    }
    const a = autoDevice(list);
    return a ? `Auto: ${listedText(list, a)}` : DEVICE_AUTO_NONE;
}
export function stepDevice(list, choice, delta) {
    const values = ["auto", ...list.map((d) => ({ id: d.id, rank: d.rank }))];
    const at = choice === "auto" ? 0 : Math.max(0, list.findIndex((d) => sameDevice(d, choice)) + 1);
    return values[(at + delta + values.length) % values.length];
}
export function normalizePadDevice(v) {
    if (typeof v !== "object" || v === null || Array.isArray(v))
        return "auto";
    const o = v;
    if (typeof o.id !== "string" || typeof o.rank !== "number" || !Number.isInteger(o.rank) || o.rank < 1)
        return "auto";
    return { id: o.id, rank: o.rank };
}
