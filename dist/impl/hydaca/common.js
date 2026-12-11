export function noteOutside(ctx, what) {
    ctx.outside.push(what);
}
export function hasTarget(ctx) {
    return ctx.h.target === "player";
}
export function targetPos(ctx) {
    return { x: ctx.view.player.pos.x, y: ctx.view.player.pos.y };
}
export function currentFloor(view) {
    return view.level.sub_id;
}
export function phaseCounter(view) {
    return view.core.phase;
}
function syncFlagBooleans(e, C) {
    e.flags.alive = (e.flags.value & C.FLAG_ALIVE_BIT) !== 0;
}
export function setFlagBits(ctx, bitsToSet) {
    ctx.e.flags.value = (ctx.e.flags.value | bitsToSet) & 0xffff;
    syncFlagBooleans(ctx.e, ctx.C);
}
export function clearFlagBits(ctx, bitsToClear) {
    ctx.e.flags.value = (ctx.e.flags.value & ~bitsToClear) & 0xffff;
    syncFlagBooleans(ctx.e, ctx.C);
}
export function soundRequest(ctx, requestId) {
    if (ctx.e.floor !== currentFloor(ctx.view))
        return;
    ctx.events.emit({ type: "Audio.Request", request: requestId });
}
export function combatHitPlayer(ctx, impulse, dx, dy) {
    ctx.events.emit({ type: "Combat.Hit", target: "player", impulse, dx, dy });
}
export function floorRecount(ctx) {
    ctx.events.emit({ type: "Floor.Recount" });
}
export function mapWrite(ctx, floor, x, y, block) {
    ctx.events.emit({ type: "Map.Write", floor, x, y, block });
}
