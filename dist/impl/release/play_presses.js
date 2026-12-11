import { PAD_BIT } from "../tick/constants.js";
export const START_BIT = 1 << PAD_BIT.START;
export function screenByte(byte, modern, pauseOpen) {
    if (modern === null)
        return byte;
    const start = modern.screenStart();
    return pauseOpen && start ? byte | START_BIT : byte;
}
export function ownPauseOpen(page, seat) {
    if (page.phase !== "running" || page.core === null)
        return false;
    const seats = page.core.state?.session?.run?.state.seats;
    return seats !== undefined && seats.pause[seat] === true && seats.out[seat] !== true;
}
