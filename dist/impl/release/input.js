import { PAD_BIT } from "../tick/constants.js";
export const ACTIONS = [
    "up", "down", "left", "right", "a", "b", "c", "start", "a_up", "a_down", "a_left", "a_right", "menu", "fullscreen", "mute",
    "state_save", "state_load", "pw_save", "renderer", "layout", "moment", "motion_log",
];
export const HOTKEYS = ["menu", "fullscreen", "mute", "state_save", "state_load", "pw_save", "renderer", "layout", "moment", "motion_log"];
export const MOTION_LOG_ACTION = "motion_log";
const STICK_X = 0;
const STICK_Y = 1;
export function defaultKeyBindings(c) {
    const t = c.keys;
    return {
        up: t.up, down: t.down, left: t.left, right: t.right,
        a: t.a, b: t.b, c: t.c, start: t.start,
        a_up: null, a_down: null, a_left: null, a_right: null,
        menu: t.menu, fullscreen: t.fullscreen, mute: t.mute,
        state_save: t.stateSave, state_load: t.stateLoad,
        pw_save: t.savePassword,
        renderer: t.renderer, layout: t.layout, moment: t.moment, motion_log: t.motionLog,
    };
}
export function defaultPadBindings(c) {
    const p = c.pad;
    return {
        up: p.up, down: p.down, left: p.left, right: p.right,
        a: p.a, b: p.b, c: p.c, start: p.start,
        a_up: null, a_down: null, a_left: null, a_right: null,
        menu: p.menu, fullscreen: null, mute: null,
        state_save: null, state_load: null, pw_save: null,
        renderer: null, layout: null, moment: null, motion_log: null,
    };
}
function rebind(b, action, v) {
    const out = { ...b };
    let unbound = null;
    for (const a of ACTIONS) {
        if (a !== action && out[a] === v) {
            out[a] = null;
            unbound = a;
        }
    }
    out[action] = v;
    return { bindings: out, unbound };
}
export function rebindKey(b, action, code) {
    return rebind(b, action, code);
}
export function rebindPad(b, action, button) {
    return rebind(b, action, button);
}
const BITS = (() => {
    const bit = (n) => 1 << n;
    const a = bit(PAD_BIT.A);
    return {
        up: bit(PAD_BIT.UP), down: bit(PAD_BIT.DOWN), left: bit(PAD_BIT.LEFT), right: bit(PAD_BIT.RIGHT),
        a, b: bit(PAD_BIT.B), c: bit(PAD_BIT.C), start: bit(PAD_BIT.START),
        a_up: a | bit(PAD_BIT.UP), a_down: a | bit(PAD_BIT.DOWN), a_left: a | bit(PAD_BIT.LEFT), a_right: a | bit(PAD_BIT.RIGHT),
        menu: 0, fullscreen: 0, mute: 0, state_save: 0, state_load: 0, pw_save: 0, renderer: 0, layout: 0, moment: 0, motion_log: 0,
    };
})();
export const TEST_ONLY_INPUT = { release39: false };
export class InputState {
    deadZone;
    keys;
    pad;
    heldCodes = new Set();
    padButtons = [];
    touch = new Set();
    stick = { left: false, right: false, up: false, down: false };
    stalePad = new Set();
    staleStick = { left: false, right: false, up: false, down: false };
    prevHeld = new Set();
    edges = [];
    constructor(keys, pad, deadZone) {
        this.deadZone = deadZone;
        this.keys = { ...keys };
        this.pad = { ...pad };
    }
    setBindings(keys, pad) {
        this.keys = { ...keys };
        this.pad = { ...pad };
        this.releaseAll();
    }
    actionOf(code) {
        for (const a of ACTIONS)
            if (this.keys[a] === code)
                return a;
        return null;
    }
    keyDown(code) {
        const a = this.actionOf(code);
        if (a === null)
            return null;
        this.heldCodes.add(code);
        this.refreshEdges();
        return a;
    }
    keyUp(code) {
        this.heldCodes.delete(code);
        this.refreshEdges();
    }
    setPad(buttons, axes) {
        const x = axes[STICK_X] ?? 0;
        const y = axes[STICK_Y] ?? 0;
        const dz = this.deadZone;
        const raw = { left: x < -dz, right: x > dz, up: y < -dz, down: y > dz };
        for (const k of [...this.stalePad])
            if (buttons[k] !== true)
                this.stalePad.delete(k);
        const st = this.staleStick;
        this.staleStick = { left: st.left && raw.left, right: st.right && raw.right, up: st.up && raw.up, down: st.down && raw.down };
        this.padButtons = buttons.map((b, k) => b === true && !this.stalePad.has(k));
        this.stick = { left: raw.left && !st.left, right: raw.right && !st.right, up: raw.up && !st.up, down: raw.down && !st.down };
        this.refreshEdges();
    }
    setTouch(actions) {
        this.touch = new Set(actions);
        this.refreshEdges();
    }
    heldActions() {
        const held = new Set(this.touch);
        for (const a of ACTIONS) {
            const k = this.keys[a];
            if (k !== null && this.heldCodes.has(k))
                held.add(a);
            const p = this.pad[a];
            if (p !== null && this.padButtons[p] === true)
                held.add(a);
        }
        if (this.stick.up)
            held.add("up");
        if (this.stick.down)
            held.add("down");
        if (this.stick.left)
            held.add("left");
        if (this.stick.right)
            held.add("right");
        return held;
    }
    refreshEdges() {
        const now = this.heldActions();
        for (const a of now)
            if (!this.prevHeld.has(a))
                this.edges.push(a);
        this.prevHeld = now;
    }
    controllerByte() {
        let v = 0;
        for (const a of this.heldActions())
            v |= BITS[a];
        return v;
    }
    takePresses() {
        const out = this.edges.filter((a) => HOTKEYS.includes(a));
        this.edges = this.edges.filter((a) => !HOTKEYS.includes(a));
        return out;
    }
    takeEdges() {
        const out = this.edges;
        this.edges = [];
        return out;
    }
    releaseAll() {
        if (!TEST_ONLY_INPUT.release39) {
            this.padButtons.forEach((b, k) => {
                if (b)
                    this.stalePad.add(k);
            });
            const s = this.stick, st = this.staleStick;
            this.staleStick = { left: st.left || s.left, right: st.right || s.right, up: st.up || s.up, down: st.down || s.down };
        }
        this.heldCodes.clear();
        this.padButtons = [];
        this.touch = new Set();
        this.stick = { left: false, right: false, up: false, down: false };
        this.prevHeld = new Set();
        this.edges = [];
    }
}
