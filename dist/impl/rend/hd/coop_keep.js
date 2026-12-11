export function camDiffers(a, b) {
    return a.cam.x !== b.cam.x || a.cam.y !== b.cam.y || a.cam.angle !== b.cam.angle;
}
export class CoopKeep {
    keeper;
    h;
    state = null;
    afterRestore = [false, false];
    restoring = [null, null];
    boundaryMs = 0;
    recorded = 0;
    eases = 0;
    constructor(keeper, h) {
        this.keeper = keeper;
        this.h = h;
    }
    sessionSteps = new WeakMap();
    sessionStepOf(s) { return s === undefined ? null : this.sessionSteps.get(s) ?? null; }
    reset(state) {
        this.keeper.clear();
        this.state = state;
        this.afterRestore = [false, false];
        this.restoring = [null, null];
    }
    replacedAtPicture(state) {
        this.state = state;
        this.afterRestore = [true, true];
        this.restoring = [null, null];
    }
    pass(s, state) {
        this.recorded++;
        const running = this.h.runningStep();
        this.sessionSteps.set(s, running);
        if (state !== this.state) {
            this.state = state;
            this.afterRestore = [false, false];
            this.restoring = [this.keeper.newest(0)?.step ?? null, this.keeper.newest(1)?.step ?? null];
        }
        const seat = s.seat;
        let replaced;
        let differs;
        const top = this.restoring[seat];
        if (top !== null) {
            const old = this.keeper.pushRestored(s);
            replaced = old !== null;
            differs = old !== null && camDiffers(old, s);
            if (s.step > top)
                this.restoring[seat] = null;
        }
        else {
            const old = this.keeper.at(seat, s.step);
            const after = this.afterRestore[seat];
            this.afterRestore[seat] = false;
            replaced = after ? this.keeper.pushAfterRestore(s) : this.keeper.push(s);
            differs = replaced && old !== null && camDiffers(old, s);
        }
        this.boundaryMs = this.h.dueMs();
        if (seat === this.h.ownSeat()) {
            this.h.ownSnapshot(running);
            if (differs) {
                this.eases++;
                this.h.replaced();
            }
        }
        return replaced;
    }
}
