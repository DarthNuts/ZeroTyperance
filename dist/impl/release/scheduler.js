export const BLANKS_PER_SECOND = 60;
const CLOCK_EPS_MS = 1e-6;
export function clampCustomSteps(c, v) {
    if (typeof v !== "number" || !Number.isFinite(v))
        return c.speed.customDefault;
    return Math.min(c.speed.customMax, Math.max(c.speed.customMin, Math.round(v)));
}
export class SpeedScheduler {
    c;
    mode;
    steps;
    num = 1;
    den = 1;
    origin = 0;
    n = 0;
    started = false;
    pausedAt = null;
    constructor(c, mode, customSteps) {
        this.c = c;
        this.mode = mode;
        this.steps = clampCustomSteps(c, customSteps);
        this.setRate();
    }
    setRate() {
        if (this.mode === "original") {
            this.num = BLANKS_PER_SECOND;
            this.den = this.c.speed.originalBlanks;
        }
        else {
            this.num = this.steps;
            this.den = 1;
        }
    }
    get currentMode() { return this.mode; }
    get customSteps() { return this.steps; }
    get isPaused() { return this.pausedAt !== null; }
    get stepsRun() { return this.n; }
    get rate() { return this.num / this.den; }
    dueMs(n) { return this.started ? this.origin + (n * 1000 * this.den) / this.num : null; }
    start(nowMs) {
        this.started = true;
        this.origin = nowMs;
        this.n = 0;
        if (this.pausedAt !== null)
            this.pausedAt = nowMs;
    }
    setMode(mode, customSteps, nowMs) {
        this.mode = mode;
        this.steps = clampCustomSteps(this.c, customSteps);
        this.setRate();
        this.start(nowMs);
    }
    pause(nowMs) {
        if (this.pausedAt === null)
            this.pausedAt = nowMs;
    }
    resume(nowMs) {
        if (this.pausedAt === null)
            return;
        if (this.started)
            this.origin += Math.max(0, nowMs - this.pausedAt);
        this.pausedAt = null;
    }
    poll(nowMs) {
        if (!this.started || this.pausedAt !== null)
            return 0;
        if ((nowMs - this.origin + CLOCK_EPS_MS) * this.num >= this.n * 1000 * this.den) {
            this.n++;
            return 1;
        }
        return 0;
    }
}
export function worldBlanks(c, recorded) {
    return recorded === undefined ? c.speed.originalBlanks : recorded;
}
export function stepPace(c, mode, customSteps) {
    return mode === "original" ? { num: c.speed.originalBlanks, den: 1 } : { num: BLANKS_PER_SECOND, den: clampCustomSteps(c, customSteps) };
}
export function pump(s, nowMs, driver, blanksOf) {
    const k = s.poll(nowMs);
    if (k > 0)
        driver.step(blanksOf());
    return k;
}
