import { s16, u16 } from "../hydaca/arith.js";
export class OutsideSpecError extends Error {
    constructor(message) {
        super(message);
        this.name = "OutsideSpecError";
    }
}
export const GRID_SIDE = 32;
export const FLOOR_BYTES = GRID_SIDE * GRID_SIDE;
export const FLOOR_COUNT = 16;
export const WINDOW_SIDE = 5;
export const WINDOW_RADIUS = 2;
export const FRACTION_MAX = 255;
export function moveIndex(x, y) {
    return s16((s16(x) >> 8) + (s16(y & 0xff00) >> 3));
}
export function losIndex(qx, qy) {
    return u16((u16(qx) >>> 8) + ((u16(qy) & 0xff00) >>> 3));
}
export function blockAt(ctx, flatIndex, floor) {
    if (floor === ctx.e.floor) {
        const w = windowByteAt(ctx, flatIndex);
        if (w !== undefined)
            return w;
    }
    return ctx.inputs.cells.block(flatIndex, floor);
}
function windowByteAt(ctx, flatIndex) {
    const rel = flatIndex - ctx.startIndex;
    for (let dy = -WINDOW_RADIUS; dy <= WINDOW_RADIUS; dy++) {
        const dx = rel - dy * GRID_SIDE;
        if (dx >= -WINDOW_RADIUS && dx <= WINDOW_RADIUS)
            return windowByte(ctx, dx, dy);
    }
    return undefined;
}
export function windowByte(ctx, dx, dy) {
    const cells = ctx.e.cellsAround;
    if (cells.length !== WINDOW_SIDE * WINDOW_SIDE)
        throw new OutsideSpecError(`hidden.cells_around has ${cells.length} entries, not ${WINDOW_SIDE * WINDOW_SIDE}`);
    if (dx < -WINDOW_RADIUS || dx > WINDOW_RADIUS || dy < -WINDOW_RADIUS || dy > WINDOW_RADIUS) {
        throw new OutsideSpecError(`cell (${dx}, ${dy}) is outside the ${WINDOW_SIDE} x ${WINDOW_SIDE} window`);
    }
    const b = cells[(dy + WINDOW_RADIUS) * WINDOW_SIDE + (dx + WINDOW_RADIUS)];
    if (b === null)
        throw new OutsideSpecError(`window byte (${dx}, ${dy}) is null: a cell outside the floors' storage (4.8, 8.1)`);
    return b;
}
export function classAt(ctx, flatIndex, floor) {
    return ctx.inputs.cells.classOf(blockAt(ctx, flatIndex, floor));
}
export function soundRequest(ctx, request) {
    ctx.emit({ type: "Audio.Request", request });
}
export function cuePair(ctx) {
    if (ctx.e.floor !== ctx.inputs.playerFloor)
        return;
    soundRequest(ctx, ctx.C.AI.SOUND_A);
    soundRequest(ctx, ctx.C.AI.SOUND_B);
}
export function combatHitPlayer(ctx, dx, dy, impulse) {
    ctx.emit({ type: "Combat.Hit", target: "player", impulse, dx, dy });
}
export function floorRecount(ctx) {
    ctx.emit({ type: "Floor.Recount" });
}
export function mapWrite(ctx, floor, x, y, block) {
    ctx.emit({ type: "Map.Write", floor, x, y, block });
}
export function targetOf(inputs) {
    const a = inputs.player.angle;
    const vx = inputs.view.sin256[a];
    const vy = inputs.view.neg_cos256[a];
    if (vx === undefined || vy === undefined)
        throw new RangeError(`player.angle ${a} is outside the view-vector table`);
    return { x: inputs.player.x, y: inputs.player.y, vx, vy };
}
