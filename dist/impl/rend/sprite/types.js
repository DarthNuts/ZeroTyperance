export const SOLDIER_KIND = "enemy.rec1";
export const GUARD_KIND = "enemy.rec4";
export function octagon(dx, dy) {
    const ax = Math.abs(dx) & 0xffff;
    const ay = Math.abs(dy) & 0xffff;
    const sum = (Math.max(ax, ay) + ax + ay) & 0xffff;
    return (((sum << 16) >> 16) >> 1) & 0xffff;
}
