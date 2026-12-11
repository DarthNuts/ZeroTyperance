export const newStepPartsProbe = () => ({ pictureMs: 0, snapshotMs: 0, iterationMs: 0 });
export function partsOf(p, tickMs) {
    const worldMs = Math.max(0, p.iterationMs - p.pictureMs - p.snapshotMs);
    return { worldMs, pictureMs: p.pictureMs, snapshotMs: p.snapshotMs, restMs: Math.max(0, tickMs - worldMs - p.pictureMs - p.snapshotMs) };
}
const HOST = globalThis;
export function stepPartsProbe() {
    return HOST.__ztStepParts ?? null;
}
export function setStepPartsProbe(p) {
    const before = HOST.__ztStepParts ?? null;
    if (p === null)
        delete HOST.__ztStepParts;
    else
        HOST.__ztStepParts = p;
    return before;
}
export const partsClockMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
export function timedPart(field, f) {
    const p = HOST.__ztStepParts;
    if (p === undefined)
        return f();
    const t0 = partsClockMs();
    try {
        return f();
    }
    finally {
        p[field] += partsClockMs() - t0;
    }
}
