import type { RendConstants } from "../constants.js";
import type { HdConstants } from "./constants.js";
import { blendSnapshots, smoothAlpha } from "./blend.js";
import { CameraEase, eyeOffset, keptTriple, modernDrawnAngle, playerPoint, withCamera } from "./smooth.js";
import type { TrigTable } from "../trig.js";
import type { ViewSnapshot } from "./snapshot.js";
export interface FramePlanInput {
    readonly kept: readonly ViewSnapshot[];
    readonly nowMs: number;
    readonly boundaryMs: number;
    readonly stepMs: number;
    readonly smoothMotion: boolean;
    readonly modernPending: number | null;
    readonly ease: CameraEase | null;
}
export function baseSnapshot(kept: readonly ViewSnapshot[]): {
    n: ViewSnapshot;
    nPrev: ViewSnapshot | null;
    newest: ViewSnapshot;
} | null {
    const t = keptTriple(kept);
    if (t === null)
        return null;
    if (t.n !== t.newest && (t.n.floor_key.floor !== t.newest.floor_key.floor || t.n.floor_key.episode !== t.newest.floor_key.episode))
        return { n: t.newest, nPrev: null, newest: t.newest };
    return t;
}
export function planHdFrame(p: FramePlanInput, C: HdConstants, R: RendConstants, trig: TrigTable | null = null): ViewSnapshot | null {
    const b = baseSnapshot(p.kept);
    if (b === null)
        return null;
    if (!p.smoothMotion)
        return b.n;
    const alpha = smoothAlpha(p.nowMs, p.boundaryMs, p.stepMs);
    let s = alpha >= 1 || b.nPrev === null ? b.n : blendSnapshots(b.n, b.nPrev, alpha, C, R);
    if (trig !== null) {
        if (s === b.n && p.modernPending === null && p.ease === null)
            return s;
        const B = (angle: number): {
            x: number;
            y: number;
        } => eyeOffset(angle, trig, R);
        let P = playerPoint(b.n, trig, R);
        if (s !== b.n && b.nPrev !== null) {
            const a = Math.min(1, Math.max(0, alpha));
            const q = playerPoint(b.nPrev, trig, R);
            P = { x: q.x * (1 - a) + P.x * a, y: q.y * (1 - a) + P.y * a };
        }
        let theta = p.modernPending !== null ? modernDrawnAngle(b.newest.cam.angle, p.modernPending, R.ANGLES) : s.cam.angle;
        if (p.ease !== null) {
            const e = p.ease.framePlayer({ x: P.x, y: P.y, angle: theta }, B);
            P = { x: e.x, y: e.y };
            theta = e.angle;
        }
        const off = B(theta);
        const x = P.x - off.x;
        const y = P.y - off.y;
        if (x === s.cam.x && y === s.cam.y && theta === s.cam.angle)
            return s;
        const cell = (v: number): number => Math.floor((v >= 32768 ? v - 65536 : v) / (1 << R.CELL_SHIFT));
        const holds = (k: ViewSnapshot | null): boolean => k !== null && k.box.cell[0] === cell(x) && k.box.cell[1] === cell(y);
        const box = holds(b.n) ? b.n.box : holds(b.nPrev) ? b.nPrev!.box : holds(b.newest) ? b.newest.box : s.box;
        return { ...s, box, cam: { ...s.cam, x, y, angle: theta } };
    }
    if (p.modernPending !== null) {
        s = withCamera(s, { x: s.cam.x, y: s.cam.y, angle: modernDrawnAngle(b.newest.cam.angle, p.modernPending, R.ANGLES) });
    }
    if (p.ease !== null)
        s = withCamera(s, p.ease.frame({ x: s.cam.x, y: s.cam.y, angle: s.cam.angle }));
    return s;
}
