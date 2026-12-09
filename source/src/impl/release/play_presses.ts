import { PAD_BIT } from "../tick/constants.js";
import type { ModernInputState } from "./modern_input.js";
import type { NetCore } from "../net/core.js";
export const START_BIT = 1 << PAD_BIT.START;
export function screenByte(byte: number, modern: ModernInputState | null, pauseOpen: boolean): number {
    if (modern === null)
        return byte;
    const start = modern.screenStart();
    return pauseOpen && start ? byte | START_BIT : byte;
}
export function ownPauseOpen(page: {
    readonly phase: string;
    readonly core: NetCore | null;
}, seat: 0 | 1): boolean {
    if (page.phase !== "running" || page.core === null)
        return false;
    const seats = (page.core as unknown as {
        state?: {
            session?: {
                run?: {
                    state: {
                        seats?: {
                            pause: readonly boolean[];
                            out: readonly boolean[];
                        };
                    };
                } | null;
            };
        };
    }).state?.session?.run?.state.seats;
    return seats !== undefined && seats.pause[seat] === true && seats.out[seat] !== true;
}
