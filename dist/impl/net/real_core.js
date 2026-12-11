import { digestOf } from "./core.js";
import { freezeCore, loadCore, saveCore, thawCore } from "../boot/app/state.js";
import { frozenDigest } from "./frozen_hash.js";
import { addSecondSeat } from "../tick/seats.js";
import { ORIGINAL_SCHEME, originalByteOfPad, unpackModernPad } from "./scheme.js";
import { modernPadByte, setModern } from "../modern/api.js";
import { moveSnapshotSink } from "../rend/hd/snapshot.js";
const SINK = { emit: () => undefined };
const STEP_TICK_LIMIT = 1000;
export class StepRefusedError extends Error {
    refusal;
    constructor(refusal) {
        super(`the world refused a step: ${refusal}`);
        this.refusal = refusal;
        this.name = "StepRefusedError";
    }
}
export const TEST_ONLY_SNAP = { leaveOut: null };
export const TEST_ONLY_DIGEST = { text: false };
export class RealCore {
    tickKit;
    st;
    pad1 = 0;
    schemes = [ORIGINAL_SCHEME, ORIGINAL_SCHEME];
    pace = null;
    acc = 0;
    capture = null;
    passPics = [];
    passStamp = 0;
    startMusic;
    constructor(tickKit, start, twoSeats = null) {
        this.tickKit = tickKit;
        this.st = loadCore(start, tickKit);
        this.startMusic = twoSeats?.startMusic ?? [];
        if (twoSeats !== null) {
            const ts = this.st.session.run.state;
            if (ts.seats === undefined) {
                const other = twoSeats.seat1Start === undefined ? undefined : loadCore(twoSeats.seat1Start, tickKit).session.run.state;
                ts.seats = addSecondSeat(ts, twoSeats.offsetX, other, twoSeats.rules);
                this.st.session.run.seat1Entry();
            }
        }
    }
    get state() { return this.st; }
    setPassCapture(f) { this.capture = f; }
    get passPictures() { return { stamp: this.passStamp, pics: this.passPics }; }
    setSchemes(schemes) { this.schemes = schemes; }
    startAudio() { return this.startMusic.map((s, i) => ({ kind: "sound", id: JSON.stringify(s), source: `start${i}` })); }
    padOf(k, pad, inLevel) {
        const sc = this.schemes[k];
        if (sc.scheme !== "modern")
            return pad & 0xff;
        const input = unpackModernPad(pad);
        if (inLevel)
            setModern(this.st.session.run.state, k, { scheme: "modern", turnCap: sc.turnCap, selection: sc.selection, input });
        if (this.st.session.seatOnScreen(k))
            return originalByteOfPad(pad);
        return modernPadByte(input);
    }
    setPace(pace) { this.pace = { num: pace.num, den: pace.den }; }
    screenByte(k, pad) {
        return this.schemes[k].scheme === "modern" ? originalByteOfPad(pad) : pad & 0xff;
    }
    step(pad0, pad1) {
        this.pad1 = pad1;
        const session = this.st.session;
        const run = session.run;
        const inLevel = session.stage === "play" && run !== null;
        const seats = run?.state.seats;
        const b0 = this.padOf(0, pad0, inLevel);
        const b1 = seats !== undefined ? this.padOf(1, pad1, inLevel) : pad1 & 0xff;
        if (seats !== undefined)
            seats.pad1 = b1;
        const refusedBefore = session.lastError;
        const sounds = [];
        this.passStamp = (this.passStamp ?? 0) + 1;
        this.passPics = [];
        const tickOnce = () => {
            const blank = this.st.blank;
            this.st.blank = blank + 1;
            const onScreen = typeof this.capture === "function" && session.stage !== "play";
            sounds.push(...session.tick(b0, SINK, blank).sounds);
            if (onScreen) {
                const pic = this.capture();
                this.passPics.push(pic === null ? null : { width: pic.width, height: pic.height, indices: pic.indices.slice(), cram: [...pic.cram] });
            }
        };
        const pace = this.pace;
        if (pace === null)
            tickOnce();
        else if (session.stage === "play") {
            for (let i = 0; i < STEP_TICK_LIMIT && session.stage === "play" && session.pendingWait > 1; i++)
                tickOnce();
            if (session.stage === "play")
                tickOnce();
        }
        else {
            this.acc += pace.num;
            const passes = Math.floor(this.acc / pace.den);
            this.acc -= passes * pace.den;
            for (let i = 0; i < passes && session.stage !== "play"; i++)
                tickOnce();
        }
        if (session.lastError !== "" && session.lastError !== refusedBefore)
            throw new StepRefusedError(session.lastError);
        return sounds.map((s, i) => ({ kind: "sound", id: JSON.stringify(s), source: i }));
    }
    seatLost(seat) {
        this.st.session.loseSeat(seat);
    }
    save() {
        return JSON.stringify({ pad1: this.pad1, schemes: this.schemes, ...(this.pace !== null ? { acc: this.acc } : {}), core: saveCore(this.st, this.tickKit) });
    }
    memo = new WeakMap();
    lastSnapBytes = 0;
    lastSharedBytes = 0;
    snap() {
        const g = freezeCore(this.st, this.tickKit, this.memo);
        this.lastSnapBytes = g.copiedBytes;
        this.lastSharedBytes = g.sharedBytes;
        return { pad1: this.pad1, schemes: this.schemes, acc: this.acc, g };
    }
    digest() {
        if (TEST_ONLY_DIGEST.text)
            return digestOf(this.save());
        const g = freezeCore(this.st, this.tickKit, this.memo);
        return frozenDigest(g, [this.pad1, this.schemes, this.pace !== null ? this.acc : null]);
    }
    restore(s) {
        const o = s;
        const before = this.st.session.run?.state;
        this.memo = new WeakMap();
        const live = this.st;
        this.st = thawCore(o.g, this.tickKit, this.memo);
        const f = TEST_ONLY_SNAP.leaveOut;
        if (f !== null && live.session.run && this.st.session.run)
            this.st.session.run.state[f] = live.session.run.state[f];
        moveSnapshotSink(before, this.st.session.run?.state);
        this.pad1 = o.pad1;
        this.schemes = o.schemes;
        this.acc = o.acc;
    }
    snapText(s) {
        const o = s;
        const st = thawCore(o.g, this.tickKit);
        return JSON.stringify({ pad1: o.pad1, schemes: o.schemes, ...(this.pace !== null ? { acc: o.acc } : {}), core: saveCore(st, this.tickKit) });
    }
    load(state) {
        const o = JSON.parse(state);
        const before = this.st.session.run?.state;
        this.st = loadCore(o.core, this.tickKit);
        moveSnapshotSink(before, this.st.session.run?.state);
        this.pad1 = o.pad1;
        this.schemes = o.schemes ?? [ORIGINAL_SCHEME, ORIGINAL_SCHEME];
        this.acc = o.acc ?? 0;
    }
}
