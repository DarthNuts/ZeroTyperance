import { makeFrameCadence } from "./frame_cadence.js";
import { newStepPartsProbe, partsOf, setStepPartsProbe } from "../../rend/hd/step_parts.js";
let currentFrame = null;
export function frameClock() { return currentFrame; }
const STEP_EPS_MS = 1e-6;
export const turnCarry = {
    get hook() {
        return globalThis.__ztTurnCarry ?? null;
    },
    set hook(f) {
        globalThis.__ztTurnCarry = f ?? undefined;
    },
};
export function withFrameClock(fc, f) {
    const was = currentFrame;
    currentFrame = fc;
    try {
        return f();
    }
    finally {
        currentFrame = was;
    }
}
export function motionObserver() {
    const o = globalThis.__ztMotion;
    return o ?? null;
}
const wallMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
export function resetLoopClock(clock, now) {
    delete clock.stepLine;
    clock.accumulator = 0;
    clock.owedTicks = 0;
    clock.lastNow = now;
    clock.cadence?.reset(now);
}
export function loopFrame(clock, h, now) {
    currentFrame = { nowMs: now, dueMs: null };
    try {
        return loopFrameObserved(clock, h, now);
    }
    finally {
        currentFrame = null;
    }
}
function loopFrameObserved(clock, h, now) {
    const obs = motionObserver();
    if (obs === null)
        return loopFrameBody(clock, h, now, null);
    const t0 = wallMs();
    const seen = { ticks: 0 };
    const kind = loopFrameBody(clock, h, now, { obs, now, seen });
    try {
        obs.loopFrame({ frameTimeMs: now, kind, ticksRun: seen.ticks, loopFrameMs: wallMs() - t0 });
    }
    catch { }
    return kind;
}
function oneTick(h, w, render) {
    if (w === null) {
        h.runOneTick(render);
        return;
    }
    const wait = h.levelWait();
    const worldStep = wait !== null && wait <= 1;
    const probe = worldStep ? newStepPartsProbe() : null;
    const before = probe !== null ? setStepPartsProbe(probe) : null;
    const startMs = wallMs();
    try {
        h.runOneTick(render);
    }
    finally {
        if (probe !== null)
            setStepPartsProbe(before);
    }
    const endMs = wallMs();
    w.seen.ticks++;
    const parts = probe !== null ? { parts: partsOf(probe, endMs - startMs), pageThreadMs: endMs - startMs } : {};
    try {
        w.obs.tick({ startMs, endMs, pictureBuilt: render, worldStep, frameTimeMs: w.now, ...parts });
    }
    catch { }
}
function loopFrameBody(clock, h, now, w) {
    const pace = h.pace();
    if (pace !== null && h.running() && !h.stopped() && !h.tasOn() && h.levelWait() !== null) {
        if (pace !== clock.lastPace) {
            pace.start(now);
            clock.lastPace = pace;
        }
        if (pace.poll(now) > 0) {
            if (currentFrame !== null && pace.dueMs !== undefined && pace.stepsRun !== undefined)
                currentFrame.dueMs = pace.dueMs(pace.stepsRun - 1);
            while ((h.levelWait() ?? 0) > 1 && h.running() && !h.stopped())
                oneTick(h, w, false);
            if (h.running() && !h.stopped())
                oneTick(h, w, true);
        }
        delete clock.stepLine;
        clock.accumulator = 0;
        clock.owedTicks = 0;
        clock.cadence?.reset(now);
        h.updateStatus();
        clock.lastNow = now;
        return "paced";
    }
    clock.lastPace = null;
    if (h.running() && !h.stopped()) {
        clock.cadence ??= makeFrameCadence({ tickMs: h.tickMs, maxCatchUp: h.maxCatchUp, start: clock.lastNow });
        let n = clock.cadence.frame(now) + (clock.owedTicks ?? 0);
        clock.owedTicks = 0;
        {
            const wait0 = h.levelWait();
            if (wait0 !== null && clock.stepLine !== undefined && now + STEP_EPS_MS >= clock.stepLine)
                n = Math.max(n, wait0);
        }
        let begun = 0;
        for (let i = 0; i < n && !h.stopped() && h.running(); i++) {
            const wait = h.levelWait();
            const begins = wait !== null && wait <= 1;
            if (begins && begun > 0) {
                clock.owedTicks = Math.min(n - i, h.maxCatchUp);
                break;
            }
            if (begins) {
                const line = clock.stepLine;
                const half = clock.stepTicks === undefined ? 0 : (clock.stepTicks * h.tickMs) / 2;
                const onLine = line !== undefined && Math.abs(now - line) <= half;
                if (onLine && now + STEP_EPS_MS < line) {
                    clock.owedTicks = Math.min(n - i, h.maxCatchUp);
                    break;
                }
                begun++;
                if (currentFrame !== null)
                    currentFrame.dueMs = onLine ? line : now;
                const due = onLine ? line : now;
                oneTick(h, w, true);
                const next = h.levelWait();
                if (next !== null && next > 0) {
                    clock.stepTicks = next;
                    clock.stepLine = due + next * h.tickMs;
                }
                continue;
            }
            oneTick(h, w, i === n - 1);
        }
        h.updateStatus();
    }
    else
        clock.cadence?.reset(now);
    clock.lastNow = now;
    return "free";
}
export function levelStepsOf(phase, newGame) {
    return phase === "newgame" && newGame !== null && newGame.stage === "play" && newGame.k > 0;
}
export function levelWaitOf(phase, newGame) {
    if (phase === "newgame" && newGame !== null && newGame.stage === "play")
        return newGame.pendingWait;
    return null;
}
