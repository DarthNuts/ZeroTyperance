export const TEST_ONLY_FIRST_FRAME = {
    oldOrder: false,
    fromBoundary0: false,
};
export function levelFrameOf(session, pic) {
    const run = session?.run ?? null;
    if (session === null || run === null)
        return { inLevel: false, start: false, run: null };
    const start = !TEST_ONLY_FIRST_FRAME.fromBoundary0 && (session.stage === "level_start" || session.stage === "restart_setup");
    const play = (session.stage === "play" || session.stage === "ended") && pic.display === 1 && pic.indices !== null;
    return { inLevel: start || play, start, run };
}
export function coopLevelFrameOf(session, seat) {
    const run = session?.run ?? null;
    if (session === null || run === null)
        return { inLevel: false, start: false, run: null };
    const start = !TEST_ONLY_FIRST_FRAME.fromBoundary0 && (session.stage === "level_start" || session.seatStarting?.(seat) === true);
    const own = session.seatPicture?.(seat) ?? null;
    return { inLevel: start || own === null, start, run };
}
export class FirstFrameGate {
    run = null;
    began = false;
    drew = false;
    wasStart = false;
    before(run, custom, failed, start = false) {
        const fresh = start && !this.wasStart;
        this.wasStart = start;
        if (run !== this.run || fresh) {
            this.run = run;
            this.began = custom;
            this.drew = false;
        }
        if (TEST_ONLY_FIRST_FRAME.oldOrder || !custom || failed || this.drew)
            return "original";
        return this.began ? "black" : "keep";
    }
    after(viewDrew, failed) {
        if (viewDrew)
            this.drew = true;
        if (TEST_ONLY_FIRST_FRAME.oldOrder || viewDrew || failed || this.drew)
            return "original";
        return this.began ? "black" : "keep";
    }
}
export function presentFrame(gate, f, ports) {
    const show = (a) => {
        if (a === "original")
            ports.original();
        else if (a === "black")
            ports.black();
    };
    if (!f.inLevel) {
        show("original");
        if (f.custom)
            ports.paint();
        return;
    }
    const first = gate.before(f.run, f.custom, f.failed, f.start === true);
    show(first);
    if (!f.custom)
        return;
    if (f.start === true && !f.failed)
        ports.prepare?.();
    const r = ports.paint();
    if (first !== "original")
        show(gate.after(r.drew, r.failed));
}
