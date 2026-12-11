import { heldPadInputs, isRightStick, isStickCode, stickDeflection, stickTurnShare } from "./modern_pad.js";
export const MODERN_ACTIONS = [
    "forward", "back", "strafeLeft", "strafeRight", "turnLeft", "turnRight", "jump", "crouch", "fire",
    "nextItem", "prevItem", "slot1", "slot2", "slot3", "slot4", "slot5", "pause",
];
export const WHEEL_UP = "WheelUp";
export const WHEEL_DOWN = "WheelDown";
export const mouseCode = (button) => `Mouse${button}`;
export const wheelCode = (deltaY) => (deltaY < 0 ? WHEEL_UP : deltaY > 0 ? WHEEL_DOWN : null);
export function defaultModernBindings(c) {
    const out = {};
    for (const a of MODERN_ACTIONS)
        out[a] = [...c.modern.keys[a]];
    return out;
}
export function rebindModern(b, action, code) {
    const out = {};
    const unbound = [];
    for (const a of MODERN_ACTIONS) {
        if (a === action) {
            out[a] = [code];
            continue;
        }
        out[a] = b[a].filter((x) => x !== code);
        if (out[a].length !== b[a].length && out[a].length === 0)
            unbound.push(a);
    }
    return { bindings: out, unbound };
}
export { decodeModernInput, encodeModernInput } from "../modern/canonical.js";
export function modernCapsFrom(doc) {
    const cs = doc?.constants;
    if (!Array.isArray(cs))
        throw new Error("player_modern.json: no constants array");
    const get = (id) => {
        const v = cs.find((x) => x.id === id)?.value;
        if (typeof v !== "number" || !Number.isInteger(v))
            throw new Error(`player_modern.json: ${id} is not an integer`);
        return v;
    };
    return { original: get("MODERN.TURN_CAP_ORIGINAL"), fast: get("MODERN.TURN_CAP_FAST"), mouseTurnMax: get("MODERN.MOUSE_TURN_MAX") };
}
const TOUCH_PREFIX = "Touch:";
export const touchCode = (a) => TOUCH_PREFIX + a;
function touchActionOf(code) {
    if (!code.startsWith(TOUCH_PREFIX))
        return null;
    const a = code.slice(TOUCH_PREFIX.length);
    return MODERN_ACTIONS.includes(a) ? a : null;
}
const STICK_TURN_GRAIN = 1e6;
export const TEST_ONLY = { rule334: false, capPending: false, wholePending: false };
const PERCENT = 100;
export class ModernInputState {
    now;
    cfg;
    caps;
    held = new Set();
    latched = new Set();
    pulses = new Set();
    selectCmd = "none";
    crouchOn = false;
    counts = 0;
    history = [];
    frac = 0;
    prevTurn = 0;
    backlogCut = 0;
    padHeld = new Set();
    padAway = true;
    padStale = new Set();
    stickTurn = 0;
    lastStepAt = null;
    stepGap = 0;
    startTap = false;
    constructor(cfg, caps, now = null) {
        this.now = now;
        this.cfg = { bindings: cfg.bindings, mouse: { ...cfg.mouse }, turnCap: cfg.turnCap, crouchToggle: cfg.crouchToggle, turnBacklogSteps: cfg.turnBacklogSteps ?? null, pad: cfg.pad ?? null };
        this.caps = caps;
    }
    configure(cfg) {
        if (this.cfg.crouchToggle && !cfg.crouchToggle)
            this.crouchOn = false;
        this.cfg = { bindings: cfg.bindings, mouse: { ...cfg.mouse }, turnCap: cfg.turnCap, crouchToggle: cfg.crouchToggle, turnBacklogSteps: cfg.turnBacklogSteps ?? null, pad: cfg.pad ?? null };
        if (this.cfg.pad === null)
            this.dropPad();
    }
    padCodeOf(a) {
        const code = this.cfg.pad?.bindings[a] ?? null;
        if ((a === "turnLeft" || a === "turnRight") && isRightStick(code))
            return null;
        return code;
    }
    actionsOf(code) {
        const t = touchActionOf(code);
        if (t !== null)
            return [t];
        return MODERN_ACTIONS.filter((a) => this.cfg.bindings[a].includes(code) || this.padCodeOf(a) === code);
    }
    isPause(code) {
        return code === touchCode("pause") || this.cfg.bindings.pause.includes(code) || this.padCodeOf("pause") === code;
    }
    dropPad() {
        for (const code of this.padHeld)
            this.held.delete(code);
        this.padHeld.clear();
        this.padStale.clear();
        this.padAway = true;
        this.stickTurn = 0;
    }
    setPad(frame, stepsRun = true) {
        const p = this.cfg.pad;
        if (frame === null || p === null || p === undefined) {
            this.dropPad();
            return;
        }
        const now = heldPadInputs(frame, p.stickDeadZone, p.trigger);
        const back = this.padAway;
        this.padAway = false;
        if (back)
            for (const code of now)
                if (!isStickCode(code))
                    this.padStale.add(code);
        for (const code of this.padStale)
            if (!now.has(code))
                this.padStale.delete(code);
        for (const code of this.padStale)
            now.delete(code);
        for (const code of this.padHeld)
            if (!now.has(code)) {
                this.padHeld.delete(code);
                this.release(code);
            }
        for (const code of now)
            if (!this.padHeld.has(code)) {
                this.padHeld.add(code);
                this.press(code, stepsRun && !back);
            }
        let d = 0;
        for (const [a, sign] of [["turnRight", 1], ["turnLeft", -1]]) {
            const code = p.bindings[a];
            if (isRightStick(code))
                d += sign * stickTurnShare(stickDeflection(code, frame.axes), p.turnDeadZone);
        }
        this.stickTurn = Math.round(((d * this.caps.original * p.stickSpeed) / PERCENT) * STICK_TURN_GRAIN) / STICK_TURN_GRAIN;
    }
    edge(code) {
        for (const a of this.actionsOf(code)) {
            if (a === "crouch" && this.cfg.crouchToggle)
                this.crouchOn = !this.crouchOn;
            else if (a === "nextItem")
                this.selectCmd = "next";
            else if (a === "prevItem")
                this.selectCmd = "prev";
            else if (a.startsWith("slot"))
                this.selectCmd = Number(a.slice("slot".length));
        }
    }
    press(code, stepsRun = true) {
        if (this.held.has(code))
            return;
        this.held.add(code);
        if (!stepsRun && !TEST_ONLY.rule334) {
            if (this.isPause(code))
                this.startTap = true;
            return;
        }
        this.latched.add(code);
        this.edge(code);
    }
    screenStart() {
        const tap = this.startTap;
        this.startTap = false;
        if (TEST_ONLY.rule334)
            return false;
        const padPause = this.padCodeOf("pause");
        return tap || this.cfg.bindings.pause.some((code) => this.held.has(code)) || (padPause !== null && this.held.has(padPause));
    }
    release(code) { this.held.delete(code); }
    touch(a, down, stepsRun = true) {
        if (down)
            this.press(touchCode(a), stepsRun);
        else
            this.release(touchCode(a));
    }
    tap(a, stepsRun = true) { this.touch(a, true, stepsRun); this.touch(a, false, stepsRun); }
    wheel(deltaY, stepsRun = true) {
        const code = wheelCode(deltaY);
        if (code === null)
            return;
        if (!stepsRun && !TEST_ONLY.rule334)
            return;
        this.pulses.add(code);
        this.edge(code);
    }
    motion(dx) {
        if (Number.isFinite(dx))
            this.counts += dx;
    }
    releaseAll() {
        this.held.clear();
        this.latched.clear();
        this.pulses.clear();
        this.padHeld.clear();
        this.padStale.clear();
        this.padAway = true;
        this.stickTurn = 0;
        this.selectCmd = "none";
        this.counts = 0;
        this.startTap = false;
    }
    reset() {
        this.releaseAll();
        this.crouchOn = false;
        this.history = [];
        this.frac = 0;
        this.prevTurn = 0;
    }
    on(a) {
        for (const code of this.cfg.bindings[a])
            if (this.held.has(code) || this.latched.has(code) || this.pulses.has(code))
                return true;
        const touch = touchCode(a);
        if (this.held.has(touch) || this.latched.has(touch))
            return true;
        const pad = this.padCodeOf(a);
        return pad !== null && (this.held.has(pad) || this.latched.has(pad));
    }
    stepInput(v = 0) {
        const sign = (p, n) => (p === n ? 0 : p ? 1 : -1);
        const crouch = this.cfg.crouchToggle ? this.crouchOn : this.on("crouch");
        const out = {
            move: sign(this.on("forward"), this.on("back")),
            strafe: sign(this.on("strafeRight"), this.on("strafeLeft")),
            turn: sign(this.on("turnRight"), this.on("turnLeft")),
            mouse_turn: this.mouseTurn(v),
            jump: this.on("jump") ? 1 : 0,
            crouch: crouch ? 1 : 0,
            fire: this.on("fire") ? 1 : 0,
            start: this.on("pause") ? 1 : 0,
            select: this.selectCmd,
        };
        this.latched.clear();
        this.pulses.clear();
        this.selectCmd = "none";
        if (this.now !== null) {
            const t = this.now();
            this.stepGap = this.lastStepAt === null ? 0 : t - this.lastStepAt;
            this.lastStepAt = t;
        }
        return out;
    }
    mouseTurn(v) {
        const plan = this.planMouseTurn(v, 1);
        this.history = plan.history;
        this.counts = 0;
        this.prevTurn = plan.t;
        this.frac = plan.total - plan.given;
        this.backlogCut += plan.cut;
        return plan.given === 0 ? 0 : plan.given;
    }
    pendingMouseTurn(v = 0) {
        let share = 0;
        if (this.now !== null && this.lastStepAt !== null && this.stepGap > 0)
            share = Math.min(1, Math.max(0, (this.now() - this.lastStepAt) / this.stepGap));
        const p = this.planMouseTurn(v, share);
        const g = TEST_ONLY.capPending ? p.given : TEST_ONLY.wholePending ? Math.trunc(p.total) : p.total;
        return g === 0 ? 0 : g;
    }
    get backlogDiscarded() { return this.backlogCut; }
    get mouseTurnMax() { return this.caps.mouseTurnMax; }
    planMouseTurn(v, stickShare) {
        const m = this.cfg.mouse;
        const n = Math.max(1, Math.floor(m.smoothing));
        const history = [...this.history, this.counts];
        while (history.length > n)
            history.shift();
        let sum = 0;
        for (const c of history)
            sum += c;
        const c = sum / n;
        const accelerated = c * (1 + (m.accel / PERCENT) * (Math.abs(c) / PERCENT));
        let t = (accelerated * m.sensitivity) / PERCENT;
        if (m.decel > 0) {
            const floor = (m.decel / PERCENT) * this.prevTurn;
            if (this.prevTurn !== 0 && Math.abs(t) < Math.abs(floor) && t * this.prevTurn >= 0)
                t = floor;
        }
        let total = t + this.stickTurn * stickShare + this.frac;
        const cap = this.cfg.turnCap === "original" ? this.caps.original : this.caps.fast;
        let cut = 0;
        const steps = this.cfg.turnBacklogSteps;
        if (steps !== null && steps !== undefined && Math.abs(total) > steps * cap) {
            cut = Math.abs(total) - steps * cap;
            total = Math.sign(total) * steps * cap;
        }
        const whole = Math.trunc(total);
        const lo = Math.max(-cap - v, -this.caps.mouseTurnMax);
        const hi = Math.min(cap - v, this.caps.mouseTurnMax);
        const given = Math.min(hi, Math.max(lo, whole));
        return { history, t, total, given, cut };
    }
}
