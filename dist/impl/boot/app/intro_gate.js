export class IntroGate {
    armed = false;
    released = false;
    masking = false;
    begin(startHeld) {
        this.armed = true;
        this.released = !startHeld;
        this.masking = false;
    }
    disarm() {
        this.armed = false;
    }
    get isArmed() { return this.armed; }
    get isMasking() { return this.masking; }
    sample(mode, startDown) {
        if (!this.armed)
            return false;
        if (!startDown) {
            this.released = true;
            return false;
        }
        if (mode !== "start" || !this.released)
            return false;
        this.armed = false;
        this.masking = true;
        return true;
    }
    filter(pad, startMask) {
        if (!this.masking)
            return pad;
        if ((pad & startMask) === 0) {
            this.masking = false;
            return pad;
        }
        return pad & ~startMask;
    }
}
export function introStep(gate, h) {
    if (!gate.isArmed || !h.inBootScreens())
        return false;
    const mode = h.mode();
    if (mode !== "start")
        return false;
    if (!gate.sample(mode, (h.pad() & h.startMask) !== 0))
        return false;
    h.skipToTitle();
    return true;
}
