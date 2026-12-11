export function u16(v) {
    return v & 0xffff;
}
export function s16(v) {
    return ((v & 0xffff) ^ 0x8000) - 0x8000;
}
export function u8(v) {
    return v & 0xff;
}
export function s32(v) {
    return v | 0;
}
export function abs16(v) {
    const s = s16(v);
    return s < 0 ? -s : s;
}
export function sar(v, n) {
    return v >> n;
}
export function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
}
export function octDist(dx, dy) {
    const ax = abs16(dx);
    const ay = abs16(dy);
    const m = ax > ay ? ax : ay;
    const s = u16(ax + ay + m);
    return u16(sar(s16(s), 1));
}
export function octDistBetween(ax, ay, bx, by) {
    return octDist(s16(ax - bx), s16(ay - by));
}
export function divTrunc(a, b) {
    if (b === 0)
        throw new RangeError("divTrunc: division by zero (the caller skips the division when the divisor is 0)");
    return Math.trunc(a / b);
}
export function mul16(a, b) {
    return Math.imul(s16(a), s16(b));
}
export function cellIndex(x, y, stride) {
    return sar(s16(x), 8) + stride * sar(s16(y), 8);
}
export function cellAtIndex(map, index, stride) {
    const { col, row } = colRowOfIndex(index, stride);
    return map.cellAt(col, row);
}
export function classAtPos(map, x, y, stride) {
    return cellAtIndex(map, cellIndex(x, y, stride), stride).cls;
}
export function cellAtPos(map, x, y, stride) {
    return cellAtIndex(map, cellIndex(x, y, stride), stride);
}
export function cellWindow(cells) {
    const side = Math.round(Math.sqrt(cells.length));
    if (side * side !== cells.length || side % 2 === 0) {
        throw new RangeError(`cells_around has ${cells.length} entries, not an odd square`);
    }
    return { side, radius: (side - 1) / 2, cells };
}
export function windowCell(w, dx, dy) {
    if (dx < -w.radius || dx > w.radius || dy < -w.radius || dy > w.radius) {
        throw new RangeError(`cell (${dx}, ${dy}) is outside the ${w.side}x${w.side} window of the record`);
    }
    return w.cells[(dy + w.radius) * w.side + (dx + w.radius)];
}
export function colRowOfIndex(index, stride) {
    const row = Math.floor(index / stride);
    return { col: index - row * stride, row };
}
export function draw(rng) {
    return rng.next() >>> 0;
}
export function bits(R, shift, mask) {
    return (R >>> shift) & mask;
}
export function signedShift(R, shift) {
    return sar(s32(R), shift);
}
