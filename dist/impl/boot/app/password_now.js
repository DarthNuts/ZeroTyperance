import { encodePassword } from "../../password/codec.js";
import { CHARACTER_BY_INDEX, ROUND } from "../../start/constants.js";
import { pauseEntriesOf } from "../../tick/core.js";
export const TEST_ONLY_PW = { encoder39: false, pauseOutside39: false };
export function pausePassword(p, securedStatus, entryLength) {
    const c = p.countedFloor;
    if (c === 0)
        return p.carried !== "" ? p.carried : null;
    const e = p.entries[c - 1] ?? "";
    return e.length === entryLength && e !== securedStatus.trim() ? e : null;
}
export function passwordToSave(state, floorEntries, carriedEntry) {
    if (TEST_ONLY_PW.encoder39)
        return passwordOfRunningState(state, state.env.passwordCodec);
    const pause = state.env.pause;
    if (!pause)
        return null;
    return pausePassword(pauseEntriesOf(state, floorEntries, carriedEntry), pause.assets.status.secured, pause.C.CAPTION.ENTRY_LENGTH);
}
export function passwordOfRunningState(state, codec) {
    if (!codec)
        return null;
    const w = state.world;
    const inv = w.inventory;
    return encodePassword(codec, {
        alive: CHARACTER_BY_INDEX.map((nm) => (w.team.alive[nm] ? 1 : 0)),
        items: inv.map((slot) => slot.item.value),
        amounts: inv.map((slot) => Math.floor(slot.amount / ROUND)),
        levelByte: 16 * w.level.episode.value + state.floorNumber,
    });
}
