import { START_SCREEN as S } from "./constants.js";
const SHIFT = { red: 1, green: 5, blue: 9 };
export class LevelStartScreen {
    table = [];
    end;
    F;
    pace;
    constructor(boundary, pace) {
        this.pace = pace ?? { a: S.OFF_FIRST, tf: S.TARGET_FIRST, tl: S.TARGET_LAST };
        const { a, tf, tl } = this.pace;
        const F = tl + 2;
        const target = [];
        for (let i = 0; i < S.ENTRIES; i++)
            target.push((boundary.cram[i] ?? 0) & S.COLOUR_MASK);
        const zero = new Array(S.ENTRIES).fill(0);
        const frames = F + S.FADE_PASSES;
        this.F = F;
        const shown = [];
        let W = zero.slice();
        let P = zero.slice();
        let Q = 0;
        let n = 0;
        shown.push(P.slice());
        let endPass = -1;
        const bound = S.STEP_FIRST_PASS + S.STEP_PERIOD * (3 * S.LEVELS + 3) + 2 * S.QUIET_CAP;
        for (let u = 1; u <= bound; u++) {
            if (Q === 0)
                P = W.slice();
            let changed = false;
            if (u >= S.STEP_FIRST_PASS && (u - S.STEP_FIRST_PASS) % S.STEP_PERIOD === 0) {
                n += 1;
                const ch = S.CHANNEL_ORDER[(n - 1) % S.CHANNEL_ORDER.length];
                const sh = SHIFT[ch];
                for (let i = 0; i < S.ENTRIES; i++) {
                    const cur = (W[i] >> sh) & 7;
                    const want = (target[i] >> sh) & 7;
                    if (cur === want)
                        continue;
                    const next = cur < want ? cur + 1 : cur - 1;
                    W[i] = (W[i] & ~(7 << sh)) | (next << sh);
                    changed = true;
                }
            }
            Q = changed ? 0 : Math.min(Q + 1, S.QUIET_CAP);
            shown.push(P.slice());
            if (Q === S.QUIET_END) {
                endPass = u;
                break;
            }
        }
        this.end = endPass;
        for (let t = 0; t < frames; t++) {
            let display = 1;
            let cram = zero;
            if (t >= a && t <= F - 1) {
                display = 0;
                if (t >= tf && t <= tl)
                    cram = target;
            }
            else if (t > F) {
                const u = t - F;
                cram = shown[Math.min(u, shown.length - 1)];
            }
            this.table.push({ t, display, cram, indices: t >= F + 1 ? boundary.indices : null });
        }
    }
    get frames() {
        return this.F + S.FADE_PASSES;
    }
    get fadeStart() {
        return this.F;
    }
    get musicFrame() {
        return this.pace.a;
    }
    get pictureStart() {
        return this.F + 1;
    }
    get creationFrame() {
        return this.pace.tl;
    }
    get afterExit() {
        return S.SELECT_FADEOUT;
    }
    frame(t) {
        const f = this.table[t];
        if (!Number.isInteger(t) || f === undefined)
            throw new Error(`lead frame ${t} outside 0..${this.F + S.FADE_PASSES - 1}`);
        return f;
    }
    get endPass() {
        return this.end;
    }
}
