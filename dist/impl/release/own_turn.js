import { unpackModernPad } from "../net/scheme.js";
export function predictedTurn(o) {
    if (!o.played)
        return 0;
    const bound = (Math.max(0, o.delay) + 2) * o.mouseTurnMax;
    const v = Math.max(-bound, Math.min(bound, o.stored + o.pending));
    return v === 0 ? 0 : v;
}
export function storedTurnsAfter(p, after) {
    const turns = [];
    let sum = 0;
    if (after === null)
        return { sum, turns };
    for (let t = after + 1; p.local.has(t); t++) {
        const turn = unpackModernPad(p.local.get(t)).mouse_turn;
        if (turn !== 0)
            turns.push({ turn, at: t });
        sum += turn;
    }
    return { sum, turns };
}
export class OwnStepsSinceSnapshot {
    sum_ = 0;
    ran(turn) { this.sum_ += turn; }
    snapshot() { this.sum_ = 0; }
    clear() { this.sum_ = 0; }
    get sum() { return this.sum_; }
}
export function coopSeatPlays(page, seat, menuOpen) {
    if (menuOpen || page.phase !== "running" || page.core === null)
        return false;
    const session = page.core.state?.session;
    const st = session?.run?.state;
    if (!session || !st || session.stage !== "play")
        return false;
    const seats = st.seats;
    if (seats !== undefined && (seats.pause[0] === true || seats.pause[1] === true || seats.out[seat] === true))
        return false;
    if ((session.seatPicture?.(seat) ?? null) !== null || session.choosingSeat === seat)
        return false;
    const hp = seats === undefined || seat === 0 ? st.world.player.hp : seats.data.player.hp;
    return hp > 0;
}
