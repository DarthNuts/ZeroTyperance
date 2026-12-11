import { PAD_BIT } from "../tick/constants.js";
const ORDER = ["menu", "start", "fullscreen", "a", "b", "c", "fire", "jump", "crouch", "next", "dpad", "stick"];
export function landscapeStage(w, h, c) {
    return w >= c.touch.landscapeRatio * h;
}
export function touchSizes(w, h, c) {
    const t = c.touch;
    return landscapeStage(w, h, c) ? { dpad: t.dpadSizeLandscape, button: t.buttonSizeLandscape } : { dpad: t.dpadSize, button: t.buttonSize };
}
export function layout(w, h, c, opt = {}) {
    const t = c.touch;
    const s = Math.min(w, h);
    const m = t.margin * s;
    const size = opt.sizes035 ? { dpad: t.dpadSize, button: t.buttonSize } : touchSizes(w, h, c);
    const dr = (size.dpad * s) / 2;
    const br = (size.button * s) / 2;
    const mr = br / 2;
    const out = [];
    const startMenu = [{ id: "start", cx: m + mr, cy: m + mr, r: mr }, { id: "menu", cx: w - m - mr, cy: m + mr, r: mr }];
    if (opt.actions) {
        const d = t.diamondSpread * 2 * br;
        const cx = w - m - br - d, cy = h - m - br - d;
        out.push({ id: "stick", cx: m + dr, cy: h - m - dr, r: dr }, { id: "fire", cx: cx + d, cy, r: br }, { id: "jump", cx, cy: cy - d, r: br }, { id: "crouch", cx, cy: cy + d, r: br }, { id: "next", cx: cx - d, cy, r: br });
        if (opt.startMenu)
            out.push(...startMenu);
    }
    else {
        const gap = m;
        const by = h - m - br;
        const step = 2 * br + gap;
        const cRight = w - m - br;
        out.push({ id: "dpad", cx: m + dr, cy: h - m - dr, r: dr }, { id: "a", cx: cRight - 2 * step, cy: by, r: br }, { id: "b", cx: cRight - step, cy: by, r: br }, { id: "c", cx: cRight, cy: by, r: br }, ...startMenu);
    }
    if (opt.fullscreen)
        out.push({ id: "fullscreen", cx: w / 2, cy: fullscreenTop(w, h, c, opt.cards ?? null, mr, m) + mr, r: mr });
    return out;
}
function fullscreenTop(w, h, c, cards, mr, m) {
    if (cards !== null && cards.x <= w / 2 && cards.x + cards.w >= w / 2) {
        const top = cards.y + cards.h + m;
        if (top >= m && top + 2 * mr <= h / 2)
            return top;
    }
    return m;
}
const SECTORS = [
    ["right"], ["right", "down"], ["down"], ["left", "down"], ["left"], ["left", "up"], ["up"], ["right", "up"],
];
export function dpadDirections(dx, dy, r, deadzone) {
    const d = Math.hypot(dx, dy);
    if (d > r || d <= deadzone * r)
        return [];
    const sector = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
    return SECTORS[sector];
}
const BIT = {
    up: 1 << PAD_BIT.UP, down: 1 << PAD_BIT.DOWN, left: 1 << PAD_BIT.LEFT, right: 1 << PAD_BIT.RIGHT,
    a: 1 << PAD_BIT.A, b: 1 << PAD_BIT.B, c: 1 << PAD_BIT.C, start: 1 << PAD_BIT.START,
};
const ORIGINAL_CONTROLS = ["dpad", "a", "b", "c", "start", "menu"];
function isOriginalControl(id) { return ORIGINAL_CONTROLS.includes(id); }
export function controlAt(p, controls) {
    for (const id of ORDER) {
        const k = controls.find((x) => x.id === id);
        if (k && Math.hypot(p.x - k.cx, p.y - k.cy) <= k.r)
            return k;
    }
    return null;
}
export function hit(points, controls, c) {
    const out = { actions: new Set(), pressed: new Set(), bits: 0 };
    for (const p of points) {
        const k = controlAt(p, controls);
        if (!k)
            continue;
        if (!isOriginalControl(k.id))
            continue;
        if (k.id === "dpad") {
            const dirs = dpadDirections(p.x - k.cx, p.y - k.cy, k.r, c.touch.dpadDeadzone);
            if (dirs.length === 0)
                continue;
            for (const a of dirs)
                out.actions.add(a);
        }
        else {
            out.actions.add(k.id);
        }
        out.pressed.add(k.id);
    }
    for (const a of out.actions)
        out.bits |= BIT[a] ?? 0;
    return out;
}
export function opacityOf(pressed, c) {
    return Math.min(1, pressed ? 2 * c.touch.opacity : c.touch.opacity);
}
export class TouchVisibility {
    mode;
    shown = false;
    constructor(mode) {
        this.mode = mode;
    }
    setMode(m) { this.mode = m; }
    touched() { this.shown = true; }
    keyOrPad() { this.shown = false; }
    get visible() { return this.mode === "on" || (this.mode === "auto" && this.shown); }
}
