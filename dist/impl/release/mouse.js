import { PAD_BIT } from "../tick/constants.js";
const BLANKS_PER_SECOND = 60;
const MS_PER_SECOND = 1000;
export const MOUSE_BUTTON = Object.freeze({ LEFT: 0, MIDDLE: 1, RIGHT: 2 });
export class BlankClock {
    origin = null;
    done = 0;
    advance(nowMs) {
        if (this.origin === null) {
            this.origin = nowMs;
            return 0;
        }
        const total = Math.max(0, Math.floor(((nowMs - this.origin) * BLANKS_PER_SECOND) / MS_PER_SECOND));
        const n = Math.max(0, total - this.done);
        this.done += n;
        return n;
    }
    reset() { this.origin = null; this.done = 0; }
}
export class OriginalMouse {
    c;
    enabled = false;
    sens;
    acc = 0;
    held = 0;
    touchLive = false;
    btnB = false;
    btnC = false;
    clock = new BlankClock();
    constructor(c, sensitivity = c.sensDefault) {
        this.c = c;
        this.sens = this.clampSens(sensitivity);
    }
    clampSens(v) {
        const r = Number.isFinite(v) ? Math.round(v) : this.c.sensDefault;
        return Math.min(this.c.sensMax, Math.max(this.c.sensMin, r));
    }
    get sensitivity() { return this.sens; }
    set sensitivity(v) { this.sens = this.clampSens(v); }
    get accumulator() { return this.acc; }
    move(movementX) {
        if (!this.enabled || !Number.isFinite(movementX))
            return;
        const cap = this.c.drain * this.c.capBlanks;
        this.acc = Math.min(cap, Math.max(-cap, this.acc + movementX * this.sens));
    }
    touchMove(dx) {
        if (!Number.isFinite(dx) || dx === 0)
            return;
        const cap = this.c.drain * this.c.capBlanks;
        this.acc = Math.min(cap, Math.max(-cap, this.acc + dx * this.sens));
        this.touchLive = true;
    }
    blank() {
        if (!this.enabled && !this.touchLive) {
            this.held = 0;
            return 0;
        }
        if (this.acc === 0)
            this.touchLive = false;
        const dir = this.acc > 0 ? 1 : this.acc < 0 ? -1 : 0;
        if (this.acc > 0)
            this.acc = Math.max(0, this.acc - this.c.drain);
        else if (this.acc < 0)
            this.acc = Math.min(0, this.acc + this.c.drain);
        this.held = dir;
        return dir;
    }
    advance(nowMs) {
        const n = this.clock.advance(nowMs);
        for (let i = 0; i < n; i++)
            this.blank();
        return n;
    }
    button(button, down) {
        if (!this.enabled && down)
            return;
        if (button === MOUSE_BUTTON.LEFT)
            this.btnB = down;
        else if (button === MOUSE_BUTTON.RIGHT)
            this.btnC = down;
    }
    bits() {
        let b = 0;
        if (this.held > 0)
            b |= 1 << PAD_BIT.RIGHT;
        if (this.held < 0)
            b |= 1 << PAD_BIT.LEFT;
        if (!this.enabled)
            return b;
        if (this.btnB)
            b |= 1 << PAD_BIT.B;
        if (this.btnC)
            b |= 1 << PAD_BIT.C;
        return b;
    }
    reset() {
        this.acc = 0;
        this.touchLive = false;
        this.held = 0;
        this.btnB = false;
        this.btnC = false;
        this.clock.reset();
    }
}
