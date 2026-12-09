import type { HdConstants } from "./constants.js";
import { blendAngle } from "./blend.js";
import type { ViewSnapshot } from "./snapshot.js";
import type { RendConstants } from "../constants.js";
import type { TrigTable } from "../trig.js";
export function eyeOffset(theta: number, trig: TrigTable, R: RendConstants): {
    x: number;
    y: number;
} {
    const n = R.ANGLES;
    const t = ((theta % n) + n) % n;
    const a0 = Math.floor(t) % n;
    const f = t - Math.floor(t);
    const at = (a: number): {
        x: number;
        y: number;
    } => ({ x: trig.sin256[a]! >> R.CAMERA_BACK_SHIFT, y: trig.neg_cos256[a]! >> R.CAMERA_BACK_SHIFT });
    const b0 = at(a0);
    if (f === 0)
        return b0;
    const b1 = at((a0 + 1) % n);
    return { x: b0.x + (b1.x - b0.x) * f, y: b0.y + (b1.y - b0.y) * f };
}
export function playerPoint(s: ViewSnapshot, trig: TrigTable, R: RendConstants): {
    x: number;
    y: number;
} {
    const b = eyeOffset(s.cam.angle, trig, R);
    return { x: s.cam.x + b.x, y: s.cam.y + b.y };
}
export function keptTriple(kept: readonly ViewSnapshot[]): {
    n: ViewSnapshot;
    nPrev: ViewSnapshot | null;
    newest: ViewSnapshot;
} | null {
    const len = kept.length;
    if (len === 0)
        return null;
    const newest = kept[len - 1]!;
    if (len === 1)
        return { n: newest, nPrev: null, newest };
    return { n: kept[len - 2]!, nPrev: len >= 3 ? kept[len - 3]! : null, newest };
}
export function modernDrawnAngle(newestAngle: number, pendingMouseTurn: number, angles: number): number {
    return (((newestAngle + pendingMouseTurn) % angles) + angles) % angles;
}
export interface EaseCamera {
    readonly x: number;
    readonly y: number;
    readonly angle: number;
}
export class CameraEase {
    private last: EaseCamera | null = null;
    private from: EaseCamera | null = null;
    private k = 0;
    private lastP: EaseCamera | null = null;
    private fromP: EaseCamera | null = null;
    constructor(private readonly C: HdConstants, private readonly angles: number) { }
    replaced(): void {
        this.from = this.last;
        this.fromP = this.lastP;
        this.k = 0;
    }
    get active(): boolean { return this.from !== null || this.fromP !== null; }
    reset(): void {
        this.last = null;
        this.from = null;
        this.lastP = null;
        this.fromP = null;
        this.k = 0;
    }
    framePlayer(target: EaseCamera, B: (angle: number) => {
        x: number;
        y: number;
    }): EaseCamera {
        const E = this.C.SMOOTH.EASE_FRAMES;
        let out = target;
        const f = this.fromP;
        if (f !== null) {
            const bt = B(target.angle);
            const bf = B(f.angle);
            if (Math.abs(target.x - bt.x - (f.x - bf.x)) > this.C.SMOOTH.SNAP_UNITS || Math.abs(target.y - bt.y - (f.y - bf.y)) > this.C.SMOOTH.SNAP_UNITS) {
                this.fromP = null;
            }
            else {
                this.k++;
                if (this.k >= E) {
                    this.fromP = null;
                }
                else {
                    const t = this.k / E;
                    out = { x: f.x + (target.x - f.x) * t, y: f.y + (target.y - f.y) * t, angle: blendAngle(f.angle, target.angle, t, this.angles) };
                }
            }
        }
        this.lastP = out;
        return out;
    }
    frame(target: EaseCamera): EaseCamera {
        const E = this.C.SMOOTH.EASE_FRAMES;
        let out = target;
        const f = this.from;
        if (f !== null) {
            if (Math.abs(target.x - f.x) > this.C.SMOOTH.SNAP_UNITS || Math.abs(target.y - f.y) > this.C.SMOOTH.SNAP_UNITS) {
                this.from = null;
            }
            else {
                this.k++;
                if (this.k >= E) {
                    this.from = null;
                }
                else {
                    const t = this.k / E;
                    out = { x: f.x + (target.x - f.x) * t, y: f.y + (target.y - f.y) * t, angle: blendAngle(f.angle, target.angle, t, this.angles) };
                }
            }
        }
        this.last = out;
        return out;
    }
}
export function withCamera(s: ViewSnapshot, cam: EaseCamera): ViewSnapshot {
    return { ...s, cam: { ...s.cam, x: cam.x, y: cam.y, angle: cam.angle } };
}
