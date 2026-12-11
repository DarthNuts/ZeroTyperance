export type FirstFrameAction = "original" | "black" | "keep";
export const TEST_ONLY_FIRST_FRAME = {
    oldOrder: false,
    fromBoundary0: false,
};
export interface LevelFrameSession {
    readonly stage: string;
    readonly run: unknown | null;
    seatPicture?(seat: 0 | 1): unknown | null;
    seatStarting?(seat: 0 | 1): boolean;
}
export interface LevelFrame {
    readonly inLevel: boolean;
    readonly start: boolean;
    readonly run: unknown | null;
}
export function levelFrameOf(session: LevelFrameSession | null, pic: {
    readonly display: number;
    readonly indices: unknown | null;
}): LevelFrame {
    const run = session?.run ?? null;
    if (session === null || run === null)
        return { inLevel: false, start: false, run: null };
    const start = !TEST_ONLY_FIRST_FRAME.fromBoundary0 && (session.stage === "level_start" || session.stage === "restart_setup");
    const play = (session.stage === "play" || session.stage === "ended") && pic.display === 1 && pic.indices !== null;
    return { inLevel: start || play, start, run };
}
export function coopLevelFrameOf(session: LevelFrameSession | null, seat: 0 | 1): LevelFrame {
    const run = session?.run ?? null;
    if (session === null || run === null)
        return { inLevel: false, start: false, run: null };
    const start = !TEST_ONLY_FIRST_FRAME.fromBoundary0 && (session.stage === "level_start" || session.seatStarting?.(seat) === true);
    const own = session.seatPicture?.(seat) ?? null;
    return { inLevel: start || own === null, start, run };
}
export class FirstFrameGate {
    private run: unknown = null;
    private began = false;
    private drew = false;
    private wasStart = false;
    before(run: unknown, custom: boolean, failed: boolean, start = false): FirstFrameAction {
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
    after(viewDrew: boolean, failed: boolean): FirstFrameAction {
        if (viewDrew)
            this.drew = true;
        if (TEST_ONLY_FIRST_FRAME.oldOrder || viewDrew || failed || this.drew)
            return "original";
        return this.began ? "black" : "keep";
    }
}
export interface FramePorts {
    original(): void;
    black(): void;
    paint(): {
        readonly drew: boolean;
        readonly failed: boolean;
    };
    prepare?(): void;
}
export function presentFrame(gate: FirstFrameGate, f: {
    readonly inLevel: boolean;
    readonly run: unknown;
    readonly custom: boolean;
    readonly failed: boolean;
    readonly start?: boolean;
}, ports: FramePorts): void {
    const show = (a: FirstFrameAction): void => {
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
