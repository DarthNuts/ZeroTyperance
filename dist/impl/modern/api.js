import { modernPadByte, modernSeatOf } from "./seat.js";
export function setModern(state, seat, d) {
    if (d !== null && state.env.MODERN === undefined)
        throw new Error("setModern: the environment has no MODERN constants (player_modern)");
    const seats = state.seats;
    if (seat === 1 && seats === undefined)
        throw new Error("setModern: seat 1 needs a two-seat world");
    const holder = seat === 0 ? (seats === undefined || seats.live === 0 ? state : seats.data) : seats.live === 1 ? state : seats.data;
    if (d === null)
        delete holder.modern;
    else
        holder.modern = modernSeatOf(holder.modern, d);
}
export function modernOfSeat(state, seat) {
    const seats = state.seats;
    if (seat === 0)
        return seats === undefined || seats.live === 0 ? state.modern : seats.data.modern;
    return seats === undefined ? undefined : seats.live === 1 ? state.modern : seats.data.modern;
}
export { modernPadByte };
