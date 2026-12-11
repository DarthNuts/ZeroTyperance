const COOP_MERGE_MS = 6;
export const MOTION_LOG = Object.freeze({
    WINDOW_MS: 60000,
    SUMMARY_EVERY_MS: 10000,
    SLOW_FRAME_MS: 25,
    MOUSE_DIRECTION_HOLD_MS: 200,
    ANGLES: 512,
    FORMAT: "zt-motionlog/2",
    QUERY: "motionlog",
    STALL_MS: 50,
    AGAINST_MOUSE_MS: 200,
    LEAP_UNITS: 32,
    CLIP_BEFORE_MS: 3000,
    CLIP_AFTER_MS: 1000,
    MAX_CLIPS: 20,
    NOTICE_EVERY_MS: 1000,
});
export const MOTION_LOG_TEST = { rule329: false, rule333: false };
export const caughtNotice = (clips) => `Motion log: jump caught (${clips})`;
export const NO_JUMPS_NOTICE = "Motion log: no jumps caught";
export const motionSavedNotice = (name) => `Saved ${name}`;
const wrapTurn = (d) => {
    const a = MOTION_LOG.ANGLES;
    const m = ((d % a) + a) % a;
    return m > a / 2 ? m - a : m;
};
export class MotionLog {
    o;
    frames = [];
    steps = [];
    mouseX = 0;
    mouseY = 0;
    mouseEvents = 0;
    lastMouseDirection = 0;
    lastMouseDirectionAtMs = -Infinity;
    scratchByte = null;
    scratchTurn = null;
    scratchIteration = null;
    previousDrawn = null;
    clips = [];
    lastNoticeMs = -Infinity;
    win = MotionLog.emptyWin();
    backlogSeen = 0;
    static emptyWin() {
        return { seen: false, raw: 0, accepted: 0, held: 0, discarded: 0, largest: 0, span: 0, spikeRaw: null, spikeHeld: null, mode: null, lateness: null, backlog: 0 };
    }
    constructor(o) {
        this.o = o;
    }
    jump(r, kind) {
        const t = r.frameTimeMs;
        const last = this.clips[this.clips.length - 1];
        const listed = last?.jumps.find((j) => j.frameTimeMs === t);
        if (listed) {
            if (!listed.kinds.includes(kind))
                listed.kinds.push(kind);
            return;
        }
        const startMs = t - MOTION_LOG.CLIP_BEFORE_MS;
        const endMs = t + MOTION_LOG.CLIP_AFTER_MS;
        if (last && startMs <= last.endMs) {
            last.endMs = Math.max(last.endMs, endMs);
            const lastFrame = last.frames[last.frames.length - 1]?.frameTimeMs ?? -Infinity;
            for (const f of this.frames)
                if (f.frameTimeMs > lastFrame)
                    last.frames.push(f);
            const lastStep = last.steps[last.steps.length - 1]?.startMs ?? -Infinity;
            for (const s of this.steps)
                if (s.startMs > lastStep)
                    last.steps.push(s);
            last.jumps.push({ frameTimeMs: t, kinds: [kind] });
        }
        else {
            this.clips.push({
                startMs, endMs, jumps: [{ frameTimeMs: t, kinds: [kind] }],
                frames: this.frames.filter((f) => f.frameTimeMs >= startMs), steps: this.steps.filter((s) => s.endMs >= startMs),
            });
            if (this.clips.length > MOTION_LOG.MAX_CLIPS)
                this.clips.shift();
        }
        if (this.o.notice && t - this.lastNoticeMs >= MOTION_LOG.NOTICE_EVERY_MS) {
            this.lastNoticeMs = t;
            this.o.notice(caughtNotice(this.clips.length));
        }
    }
    intoOpenClip(f, s) {
        const last = this.clips[this.clips.length - 1];
        if (!last)
            return;
        if (f && f.frameTimeMs <= last.endMs)
            last.frames.push(f);
        if (s && s.startMs <= last.endMs)
            last.steps.push(s);
    }
    againstMouse(r) {
        const a = r.drawnAngleStepSincePreviousFrame;
        if (a === null || a === 0)
            return false;
        if (r.mouseTurnsView !== true && !MOTION_LOG_TEST.rule329)
            return false;
        let dir = 0;
        for (let i = this.frames.length - 1; i >= 0; i--) {
            const f = this.frames[i];
            if (r.frameTimeMs - f.frameTimeMs > MOTION_LOG.AGAINST_MOUSE_MS)
                break;
            if (f.mouseCountX === 0)
                continue;
            const s = Math.sign(f.mouseCountX);
            if (dir === 0)
                dir = s;
            else if (s !== dir)
                return false;
        }
        return dir !== 0 && Math.sign(a) === -dir;
    }
    get clipRecords() { return this.clips; }
    noteFilterWindow(w, s) {
        const v = this.win;
        v.seen = true;
        v.raw += w.raw;
        v.accepted += w.accepted;
        v.held = w.held;
        v.discarded += w.discarded;
        if (Math.abs(w.largestMove) > Math.abs(v.largest))
            v.largest = w.largestMove;
        if (w.spanMs > v.span)
            v.span = w.spanMs;
        if (w.suspect) {
            v.spikeRaw = (v.spikeRaw ?? 0) + w.raw;
            v.spikeHeld = w.held;
        }
        v.mode = s.captureMode;
        if (v.lateness === null)
            v.lateness = s.latenessMs;
        v.backlog += Math.max(0, s.backlogDiscardedUnits - this.backlogSeen);
        this.backlogSeen = Math.max(this.backlogSeen, s.backlogDiscardedUnits);
    }
    noteMouse(movementX, movementY) {
        if (Number.isFinite(movementX))
            this.mouseX += movementX;
        if (Number.isFinite(movementY))
            this.mouseY += movementY;
        this.mouseEvents++;
        if (movementX !== 0 && Number.isFinite(movementX)) {
            this.lastMouseDirection = Math.sign(movementX);
            this.lastMouseDirectionAtMs = this.o.now();
        }
    }
    noteMoment() {
        const f = this.recordFor(this.frames[this.frames.length - 1]?.frameTimeMs ?? this.o.now());
        f.moment = true;
    }
    noteControllerByte(v) { this.scratchByte = v; }
    noteModernMouseTurn(turn) { this.scratchTurn = turn; }
    recordFor(frameTimeMs) {
        for (let i = this.frames.length - 1; i >= 0 && i >= this.frames.length - 3; i--) {
            if (Math.abs(this.frames[i].frameTimeMs - frameTimeMs) < 1e-3)
                return this.frames[i];
        }
        const prev = this.frames[this.frames.length - 1] ?? null;
        const r = {
            frameTimeMs, sincePreviousFrameMs: prev === null ? null : frameTimeMs - prev.frameTimeMs, loopFrameMs: null, loopKind: null, ticksRun: 0,
            pictureTickMs: null, drawHdMs: null, rendererDrawn: this.o.renderer(), pathDrawn: null, smoothMotion: null,
            drawnCamX: null, drawnCamY: null, drawnCamAngle: null, drawnAngleStepSincePreviousFrame: null, blendAlpha: null,
            blendSnapshotIteration: null, blendPrevSnapshotIteration: null, newestSnapshotIteration: null, newestSnapshotCamAngle: null,
            modernTurnAdded: null, mouseTurnsView: null, episode: null, floor: null, cellX: null, cellY: null, mouseCountX: this.win.seen ? this.win.accepted : this.mouseX, mouseCountY: this.mouseY, mouseEventCount: this.mouseEvents,
            rawMouseCountX: this.win.seen ? this.win.raw : this.mouseX, largestMoveX: this.win.largest, moveSpanMs: this.win.span,
            filterAccepted: this.win.accepted, filterHeld: this.win.held, filterDiscarded: this.win.discarded, turnBacklogDiscardedUnits: this.win.backlog,
            spikeRawSum: this.win.spikeRaw, spikeHeld: this.win.spikeHeld, captureMode: this.win.mode, latenessMs: this.win.lateness, frameWorkMs: 0,
            stepsBegun: [],
            stepWorkMs: null, stepWorldMs: null, stepOriginalPictureMs: null, stepHdSnapshotMs: null, stepRestMs: null, stepPageThreadMs: null, coop: null,
        };
        this.mouseX = 0;
        this.mouseY = 0;
        this.mouseEvents = 0;
        this.win = MotionLog.emptyWin();
        this.frames.push(r);
        this.trim(frameTimeMs);
        this.intoOpenClip(r, null);
        const played = MOTION_LOG_TEST.rule333 || (this.o.levelPlayed?.() ?? true);
        if (r.sincePreviousFrameMs !== null && r.sincePreviousFrameMs > MOTION_LOG.STALL_MS && played)
            this.jump(r, "stall");
        if (r.spikeRawSum !== null && !MOTION_LOG_TEST.rule333)
            this.jump(r, "spike");
        return r;
    }
    trim(nowMs) {
        const cut = nowMs - MOTION_LOG.WINDOW_MS;
        let i = 0;
        while (i < this.frames.length && this.frames[i].frameTimeMs < cut)
            i++;
        if (i > 0)
            this.frames = this.frames.slice(i);
        let j = 0;
        while (j < this.steps.length && this.steps[j].endMs < cut)
            j++;
        if (j > 0)
            this.steps = this.steps.slice(j);
    }
    loopFrame(r) {
        const f = this.recordFor(r.frameTimeMs);
        f.loopFrameMs = r.loopFrameMs;
        f.loopKind = r.kind;
        f.ticksRun = r.ticksRun;
    }
    tick(r) {
        const f = this.recordFor(r.frameTimeMs);
        if (r.pictureBuilt)
            f.pictureTickMs = r.endMs - r.startMs;
        if (r.worldStep) {
            const step = {
                iteration: this.scratchIteration, startMs: r.startMs, endMs: r.endMs, durationMs: r.endMs - r.startMs,
                controllerByte: this.scratchByte, mouseTurnAfterCap: this.scratchTurn, beganInFrameTimeMs: r.frameTimeMs,
                worldStepMs: r.parts?.worldMs ?? null, originalPictureMs: r.parts?.pictureMs ?? null, hdSnapshotMs: r.parts?.snapshotMs ?? null, restMs: r.parts?.restMs ?? null,
                pageThreadMs: r.pageThreadMs ?? null,
            };
            const add = (a, b) => (b === undefined ? a : (a ?? 0) + b);
            f.stepWorkMs = add(f.stepWorkMs, r.endMs - r.startMs);
            f.stepWorldMs = add(f.stepWorldMs, r.parts?.worldMs);
            f.stepOriginalPictureMs = add(f.stepOriginalPictureMs, r.parts?.pictureMs);
            f.stepHdSnapshotMs = add(f.stepHdSnapshotMs, r.parts?.snapshotMs);
            f.stepRestMs = add(f.stepRestMs, r.parts?.restMs);
            f.stepPageThreadMs = add(f.stepPageThreadMs, r.pageThreadMs ?? r.endMs - r.startMs);
            f.frameWorkMs = (f.stepWorkMs ?? 0) + (f.drawHdMs ?? 0);
            this.steps.push(step);
            this.intoOpenClip(null, step);
            f.stepsBegun.push({ iteration: step.iteration, controllerByte: step.controllerByte, mouseTurnAfterCap: step.mouseTurnAfterCap });
        }
        this.scratchByte = null;
        this.scratchTurn = null;
        this.scratchIteration = null;
    }
    snapshot(r) { this.scratchIteration = r.iteration; }
    coopFrame(r) {
        const last = this.frames[this.frames.length - 1];
        const f = last !== undefined && last.coop === null && last.drawHdMs !== null && Math.abs(r.frameTimeMs - last.frameTimeMs) < COOP_MERGE_MS ? last : this.recordFor(r.frameTimeMs);
        this.coopMergeOpen = f;
        if (r.episode !== undefined) {
            f.episode = r.episode;
            f.floor = r.floor ?? null;
            f.cellX = r.cellX ?? null;
            f.cellY = r.cellY ?? null;
        }
        const c = this.coopOf(f);
        c.stepsLive += r.stepsLive;
        c.stepsRerun += r.stepsRerun;
        c.saveMs += r.saveMs;
        c.restoreMs += r.restoreMs;
        c.stepsMs += r.stepsMs;
        c.turnsSent = r.turnsSent.map((t) => ({ turn: t.turn, at: t.at }));
    }
    coopMergeOpen = null;
    coopOf(f) {
        return (f.coop ??= { stepsLive: 0, stepsRerun: 0, saveMs: 0, restoreMs: 0, stepsMs: 0, snapshotsRecorded: null, kept: null, easeActive: null, turnsSent: [] });
    }
    hdFrame(r) {
        const open = this.coopMergeOpen;
        this.coopMergeOpen = null;
        const f = open !== null && open.drawHdMs === null && open === this.frames[this.frames.length - 1] && Math.abs(r.frameTimeMs - open.frameTimeMs) < COOP_MERGE_MS ? open : this.recordFor(r.frameTimeMs);
        f.drawHdMs = r.drawHdMs;
        f.frameWorkMs = (f.stepWorkMs ?? 0) + (f.drawHdMs ?? 0);
        f.rendererDrawn = "custom";
        f.pathDrawn = r.pathDrawn;
        f.smoothMotion = r.smoothMotion;
        f.drawnCamX = r.drawnCamX;
        f.drawnCamY = r.drawnCamY;
        f.drawnCamAngle = r.drawnCamAngle;
        f.blendAlpha = r.blendAlpha;
        f.blendSnapshotIteration = r.blendSnapshotIteration;
        f.blendPrevSnapshotIteration = r.blendPrevSnapshotIteration;
        f.newestSnapshotIteration = r.newestSnapshotIteration;
        f.newestSnapshotCamAngle = r.newestSnapshotCamAngle;
        f.modernTurnAdded = r.modernTurnAdded;
        if (r.coop !== undefined) {
            const c = this.coopOf(f);
            c.snapshotsRecorded = r.coop.snapshotsRecorded;
            c.kept = r.coop.kept;
            c.easeActive = r.coop.easeActive;
        }
        f.mouseTurnsView = r.mouseTurnsView ?? r.modernTurnAdded !== null;
        if (f.coop === null || f.episode === null) {
            f.episode = r.episode ?? null;
            f.floor = r.floor ?? null;
            f.cellX = r.cellX ?? null;
            f.cellY = r.cellY ?? null;
        }
        const pd = this.previousDrawn;
        f.drawnAngleStepSincePreviousFrame = pd?.drawnCamAngle != null ? wrapTurn(r.drawnCamAngle - pd.drawnCamAngle) : null;
        const sway = pd !== null && f.drawnAngleStepSincePreviousFrame !== null && Math.abs(f.drawnAngleStepSincePreviousFrame) <= (this.o.bobUnits ?? 0) &&
            f.newestSnapshotIteration !== pd.newestSnapshotIteration && (f.drawnCamX !== pd.drawnCamX || f.drawnCamY !== pd.drawnCamY);
        this.previousDrawn = f;
        if ((MOTION_LOG_TEST.rule333 || !sway) && this.againstMouse(f))
            this.jump(f, "against");
        const i = this.frames.lastIndexOf(f);
        const p = i > 0 ? this.frames[i - 1] : null;
        if (p && p.drawnCamX !== null && p.drawnCamY !== null && Math.hypot(r.drawnCamX - p.drawnCamX, r.drawnCamY - p.drawnCamY) > MOTION_LOG.LEAP_UNITS)
            this.jump(f, "leap");
    }
    get frameRecords() { return this.frames; }
    get stepRecords() { return this.steps; }
    summary(fromMs) {
        let frameCount = 0, slow = 0, largestInterval = 0, against = 0, largestStep = 0, largestWork = 0, largestPage = 0, over = 0, spikes = 0;
        let firstMs = null, lastMs = 0;
        let dir = 0;
        let dirAt = -Infinity;
        for (const f of this.frames) {
            if (f.mouseCountX !== 0) {
                dir = Math.sign(f.mouseCountX);
                dirAt = f.frameTimeMs;
            }
            if (f.frameTimeMs < fromMs)
                continue;
            frameCount++;
            if (firstMs === null)
                firstMs = f.frameTimeMs;
            lastMs = f.frameTimeMs;
            if (f.spikeRawSum != null)
                spikes++;
            const iv = f.sincePreviousFrameMs;
            if (iv !== null && (f.frameWorkMs ?? 0) > iv)
                over++;
            if (iv !== null) {
                if (iv > MOTION_LOG.SLOW_FRAME_MS)
                    slow++;
                if (iv > largestInterval)
                    largestInterval = iv;
            }
            if (f.stepWorkMs !== null && f.stepWorkMs > largestWork)
                largestWork = f.stepWorkMs;
            if (f.stepPageThreadMs !== null && f.stepPageThreadMs > largestPage)
                largestPage = f.stepPageThreadMs;
            const a = f.drawnAngleStepSincePreviousFrame;
            if (a !== null) {
                if (Math.abs(a) > largestStep)
                    largestStep = Math.abs(a);
                if (a !== 0 && dir !== 0 && f.frameTimeMs - dirAt <= MOTION_LOG.MOUSE_DIRECTION_HOLD_MS && Math.sign(a) !== dir)
                    against++;
            }
        }
        return { frameCount, framesSlowerThanLimit: slow, largestFrameIntervalMs: largestInterval, angleStepsAgainstMouseDirection: against, largestAngleStepPerFrame: largestStep, largestStepWorkMs: largestWork, largestPageThreadMs: largestPage,
            framesWorkOverIntervalPerSecond: firstMs !== null && lastMs > firstMs ? over / ((lastMs - firstMs) / 1000) : over, spikes };
    }
    summaryLine(nowMs) {
        const s = this.summary(nowMs - MOTION_LOG.SUMMARY_EVERY_MS);
        return `[motionlog] last ${MOTION_LOG.SUMMARY_EVERY_MS / 1000} s: frames=${s.frameCount}, framesSlowerThan${MOTION_LOG.SLOW_FRAME_MS}Ms=${s.framesSlowerThanLimit}, ` +
            `largestFrameIntervalMs=${s.largestFrameIntervalMs.toFixed(1)}, angleStepsAgainstMouseDirection=${s.angleStepsAgainstMouseDirection}, ` +
            `largestAngleStepPerFrame=${s.largestAngleStepPerFrame.toFixed(2)}, largestStepWorkMs=${s.largestStepWorkMs.toFixed(1)}, largestPageThreadMs=${s.largestPageThreadMs.toFixed(1)}, ` +
            `framesWorkOverIntervalPerSecond=${s.framesWorkOverIntervalPerSecond.toFixed(2)}, spikes=${s.spikes}`;
    }
    toJson() {
        const savedAtPageTimeMs = this.o.now();
        return JSON.stringify({
            format: MOTION_LOG.FORMAT,
            savedAtPageTimeMs,
            windowMs: MOTION_LOG.WINDOW_MS,
            detector: {
                stallMs: MOTION_LOG.STALL_MS, againstMouseMs: MOTION_LOG.AGAINST_MOUSE_MS, leapUnits: MOTION_LOG.LEAP_UNITS,
                clipBeforeMs: MOTION_LOG.CLIP_BEFORE_MS, clipAfterMs: MOTION_LOG.CLIP_AFTER_MS, maxClips: MOTION_LOG.MAX_CLIPS,
            },
            notes: {
                stall: `a frame whose time since the previous frame is more than ${MOTION_LOG.STALL_MS} ms`,
                against: `a frame whose drawn angle step is not 0 and has the opposite sign of every non-zero mouse x count of the ${MOTION_LOG.AGAINST_MOUSE_MS} ms before it (all of them one sign)`,
                leap: `a frame whose drawn camera position moved more than ${MOTION_LOG.LEAP_UNITS} units since the previous frame`,
                spike: "a frame with a window the spike filter found suspect (ZT-APP-RELEASE 4.6d): spikeRawSum the window's raw sum, spikeHeld the rest it held",
                againstSway: `'against' does not count a drawn step of at most ${this.o.bobUnits ?? 0} units at a new snapshot while the drawn camera moves (the walking sway)`,
                stallOnlyInPlay: "'stall' is counted only while a level is played",
                mouseCounts: "mouseCountX: the accepted movement after the spike filter; rawMouseCountX: before it; filterAccepted / filterHeld / filterDiscarded: the filter's counts of the frame; turnBacklogDiscardedUnits: the Turn backlog's discards (angle units)",
                lateness: "latenessMs: the clock when the frame's work began minus the frame's stamp; frameWorkMs: the step's work begun in the frame plus HD's drawing",
                timesAreMsSincePageStart: true,
                angleUnitsPerTurn: MOTION_LOG.ANGLES,
                drawnAngleStepSincePreviousFrame: "short way round, positive = the direction a positive mouse count turns",
                pictureTickMs: "the picture-building tick: the Original's picture plus the world's step when the frame ran one",
                stepParts: "a step's work split into the world's step, the Original's picture, the snapshot for HD and the rest (ms); pageThreadMs: the part the page's thread spent",
                angleStepsAgainstMouseDirection: `a frame whose angle step has the sign opposite to the last mouse count within ${MOTION_LOG.MOUSE_DIRECTION_HOLD_MS} ms`,
            },
            settings: this.o.settings(),
            summary: this.summary(-Infinity),
            clips: this.clips.map((c) => ({ startMs: c.startMs, endMs: c.endMs, complete: savedAtPageTimeMs >= c.endMs, jumps: c.jumps, frames: c.frames, steps: c.steps })),
        });
    }
}
export function motionClipsFile(log, now) {
    if (log.clipRecords.length === 0)
        return null;
    return { name: `zt-motionlog-${Math.round(now)}.json`, text: log.toJson() };
}
export const motionLogRequested = (search) => new URLSearchParams(search).has(MOTION_LOG.QUERY);
export function motionLogKey(inst, saveKey, e, notice) {
    if (inst === null || e.code !== saveKey || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey === true)
        return false;
    e.preventDefault();
    if (e.repeat !== true)
        notice(inst.save());
    return true;
}
export function installMotionLog(d) {
    if (!motionLogRequested(d.search))
        return null;
    const log = new MotionLog(d);
    d.host.__ztMotion = log;
    const onMove = (e) => {
        if (d.mouseLocked())
            log.noteMouse(e.movementX ?? 0, e.movementY ?? 0);
    };
    d.window.addEventListener("mousemove", onMove);
    const timer = d.setInterval(() => d.log(log.summaryLine(d.now())), MOTION_LOG.SUMMARY_EVERY_MS);
    return {
        log,
        save() {
            const f = motionClipsFile(log, d.now());
            if (f === null)
                return NO_JUMPS_NOTICE;
            d.download(f.name, f.text);
            return motionSavedNotice(f.name);
        },
        uninstall() {
            d.window.removeEventListener("mousemove", onMove);
            d.clearInterval(timer);
            if (d.host.__ztMotion === log)
                delete d.host.__ztMotion;
        },
    };
}
export function installMotionLogInBrowser(o) {
    return installMotionLog({
        search: location.search, now: () => performance.now(), settings: o.settings, renderer: o.renderer, mouseLocked: o.mouseLocked, notice: o.notice,
        levelPlayed: o.levelPlayed, bobUnits: o.bobUnits,
        window: window, setInterval: (f, ms) => setInterval(f, ms), clearInterval: (h) => clearInterval(h),
        log: (line) => console.log(line),
        download: (name, text) => {
            const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
            const a = document.createElement("a");
            a.href = url;
            a.download = name;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 0);
        },
        host: globalThis,
    });
}
