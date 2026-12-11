import { PAD_BIT } from "../tick/constants.js";
import type { AppConstants } from "./constants.js";
import type { Action } from "./input.js";
export type ControlId = "dpad" | "a" | "b" | "c" | "start" | "menu" | "stick" | "fire" | "jump" | "crouch" | "next" | "fullscreen";
export interface Control {
    id: ControlId;
    cx: number;
    cy: number;
    r: number;
}
export interface TouchPoint {
    x: number;
    y: number;
}
export interface StageRect {
    x: number;
    y: number;
    w: number;
    h: number;
}
const ORDER: readonly ControlId[] = ["menu", "start", "fullscreen", "a", "b", "c", "fire", "jump", "crouch", "next", "dpad", "stick"];
export function landscapeStage(w: number, h: number, c: AppConstants): boolean {
    return w >= c.touch.landscapeRatio * h;
}
export function touchSizes(w: number, h: number, c: AppConstants): {
    dpad: number;
    button: number;
} {
    const t = c.touch;
    return landscapeStage(w, h, c) ? { dpad: t.dpadSizeLandscape, button: t.buttonSizeLandscape } : { dpad: t.dpadSize, button: t.buttonSize };
}
export interface LayoutOptions {
    actions?: boolean;
    startMenu?: boolean;
    fullscreen?: boolean;
    cards?: StageRect | null;
    sizes035?: boolean;
}
export function layout(w: number, h: number, c: AppConstants, opt: LayoutOptions = {}): Control[] {
    const t = c.touch;
    const s = Math.min(w, h);
    const m = t.margin * s;
    const size = opt.sizes035 ? { dpad: t.dpadSize, button: t.buttonSize } : touchSizes(w, h, c);
    const dr = (size.dpad * s) / 2;
    const br = (size.button * s) / 2;
    const mr = br / 2;
    const out: Control[] = [];
    const startMenu: Control[] = [{ id: "start", cx: m + mr, cy: m + mr, r: mr }, { id: "menu", cx: w - m - mr, cy: m + mr, r: mr }];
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
function fullscreenTop(w: number, h: number, c: AppConstants, cards: StageRect | null, mr: number, m: number): number {
    if (cards !== null && cards.x <= w / 2 && cards.x + cards.w >= w / 2) {
        const top = cards.y + cards.h + m;
        if (top >= m && top + 2 * mr <= h / 2)
            return top;
    }
    return m;
}
const SECTORS: readonly (readonly Action[])[] = [
    ["right"], ["right", "down"], ["down"], ["left", "down"], ["left"], ["left", "up"], ["up"], ["right", "up"],
];
export function dpadDirections(dx: number, dy: number, r: number, deadzone: number): readonly Action[] {
    const d = Math.hypot(dx, dy);
    if (d > r || d <= deadzone * r)
        return [];
    const sector = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8;
    return SECTORS[sector]!;
}
export interface TouchHit {
    actions: Set<Action>;
    pressed: Set<ControlId>;
    bits: number;
}
const BIT: Readonly<Partial<Record<Action, number>>> = {
    up: 1 << PAD_BIT.UP, down: 1 << PAD_BIT.DOWN, left: 1 << PAD_BIT.LEFT, right: 1 << PAD_BIT.RIGHT,
    a: 1 << PAD_BIT.A, b: 1 << PAD_BIT.B, c: 1 << PAD_BIT.C, start: 1 << PAD_BIT.START,
};
const ORIGINAL_CONTROLS: readonly ControlId[] = ["dpad", "a", "b", "c", "start", "menu"];
function isOriginalControl(id: ControlId): id is "dpad" | "a" | "b" | "c" | "start" | "menu" { return ORIGINAL_CONTROLS.includes(id); }
export function controlAt(p: TouchPoint, controls: readonly Control[]): Control | null {
    for (const id of ORDER) {
        const k = controls.find((x) => x.id === id);
        if (k && Math.hypot(p.x - k.cx, p.y - k.cy) <= k.r)
            return k;
    }
    return null;
}
export function hit(points: readonly TouchPoint[], controls: readonly Control[], c: AppConstants): TouchHit {
    const out: TouchHit = { actions: new Set(), pressed: new Set(), bits: 0 };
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
export function opacityOf(pressed: boolean, c: AppConstants): number {
    return Math.min(1, pressed ? 2 * c.touch.opacity : c.touch.opacity);
}
export class TouchVisibility {
    private shown = false;
    constructor(private mode: "auto" | "on" | "off") { }
    setMode(m: "auto" | "on" | "off"): void { this.mode = m; }
    touched(): void { this.shown = true; }
    keyOrPad(): void { this.shown = false; }
    get visible(): boolean { return this.mode === "on" || (this.mode === "auto" && this.shown); }
}
