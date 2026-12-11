import { medianMs, pingText } from "./ping.js";
import { motionObserver, withFrameClock } from "../boot/app/pace_loop.js";
import { CoopPage } from "./coop_page.js";
import { SpeedScheduler } from "./scheduler.js";
import { composedToRgba } from "../rend/app/screen_compose.js";
import { inSeat, seatPauseRequests } from "../tick/core.js";
import { heardBy } from "../tick/sound.js";
import { pauseFrame, pauseFrameRecord } from "../pause/core.js";
import { stepPace } from "./scheduler.js";
import { makeFrameCadence } from "../boot/app/frame_cadence.js";
export const PASS_MS = 1000 / 60;
export const SCREEN_CATCH_UP = 10;
export const PARTNER_PAUSED_LINE = "The other player paused the game";
export const WAITING_LINE = "Waiting for the other player";
export const COOP_PARTNER_PAUSE = { on: true };
function pauseFlagsOf(seats, seat) {
    if (seats === undefined)
        return { own: false, partnerAlone: false };
    const partner = seat === 0 ? 1 : 0;
    const own = seats.pause[seat] === true;
    return { own, partnerAlone: COOP_PARTNER_PAUSE.on && !own && seats.pause[partner] === true && seats.out[seat] !== true };
}
export function partnerLine(coop, info, name) {
    const p = coop.page;
    const seat = p.seat;
    const chars = p.start?.options["characters"];
    const who = chars !== undefined && chars[1 - seat] !== undefined ? name(chars[1 - seat]) : "partner";
    if (p.phase === "ended" && p.reason !== null)
        return `Partner: ${who} - ${p.partnerLost ? "PLAYER CONNECTION LOST, gone" : p.offlineFrom !== null ? "gone" : "no session"} (${coop.reason || p.reason})`;
    if (p.phase !== "running")
        return `Partner: ${coop.statusLine}`;
    const hp = info?.hp;
    if (info?.choosing === true)
        return `Partner: ${who} - the partner is choosing a character`;
    if (info?.waiting === true)
        return WAITING_LINE;
    if (info?.paused === true)
        return PARTNER_PAUSED_LINE;
    return `Partner: ${who}${hp === null || hp === undefined ? "" : `, ${hp} hit points`} - ${coop.status === "waiting for the partner" ? "waiting for the partner" : "linked"}`;
}
export const FRAMES_GONE_MS = 250;
export const TEST_ONLY_PAD = { eager: false };
export const TEST_ONLY_GATE = { catchUp: false, onePerFrame: false };
export function dueCountOf(dueMs) {
    return (t) => {
        const d0 = dueMs(0), d1 = dueMs(1);
        if (d0 === null || d1 === null || !(d1 > d0) || t < d0)
            return 0;
        return Math.floor((t - d0) / (d1 - d0) + 1e-9) + 1;
    };
}
export class FrameStepGate {
    stepsSinceFrame = 0;
    lastFrameAt = Number.NEGATIVE_INFINITY;
    frame(now) { this.stepsSinceFrame = 0; this.lastFrameAt = now; }
    framesGone(now) { return now - this.lastFrameAt > FRAMES_GONE_MS; }
    mayStep(now, dueCount) {
        if (TEST_ONLY_GATE.catchUp || now - this.lastFrameAt > FRAMES_GONE_MS)
            return true;
        const onTime = !TEST_ONLY_GATE.onePerFrame && dueCount !== undefined && Number.isFinite(this.lastFrameAt) ? Math.max(0, dueCount(now) - dueCount(this.lastFrameAt)) : 0;
        return this.stepsSinceFrame < (TEST_ONLY_GATE.onePerFrame ? 1 : onTime + 1);
    }
    stepped() { this.stepsSinceFrame++; }
    get onePerTick() { return !TEST_ONLY_GATE.catchUp; }
}
export function startCoopLive(o) {
    const gate = new FrameStepGate();
    let scheduler = null;
    let speedKey = "";
    let steps = 0;
    let stopped = false;
    let endedTold = false;
    let overTold = false;
    let startedTold = false;
    let lastStatus = "";
    let lastLine = "";
    let handle = null;
    let clockH = null;
    const deferDraw = o.stepClock !== undefined && o.raf !== undefined;
    let pendingDraw = null;
    let cadence = null;
    let sched = null;
    let lastPassStamp = -1;
    let lastPassStep = -1;
    const name = o.characterName ?? ((i) => `character ${i + 1}`);
    function hand(list, step) {
        if (o.audio)
            o.audio(coop.page.seat, list, step);
        else
            for (const e of list)
                o.sound?.(coop.page.seat, e, step);
    }
    const hooks = {
        clock: o.now,
        onDraw: (seat, step) => {
            if (deferDraw)
                pendingDraw = { seat, step };
            else if (coop.page.core && own === null)
                o.draw?.(seat, step, coop.page.core);
        },
        onEffect: (_key, e, step) => { o.sound?.(coop.page.seat, e, step); },
        onAudio: (step, list) => { hand(list, step); },
    };
    const coop = o.makePage(hooks);
    if (deferDraw) {
        coop.screensByFrame = true;
        cadence = makeFrameCadence({ tickMs: PASS_MS, maxCatchUp: SCREEN_CATCH_UP, start: o.now() });
        coop.coreMade = (c) => {
            const core = c;
            core.setPassCapture?.(() => (coop.page.core ? realSeatScreen(coop.page.core, coop.page.seat) : null));
        };
    }
    function speedOf() {
        const sp = coop.page.start?.options["speed"];
        if (sp && (sp.mode === "original" || sp.mode === "custom") && typeof sp.custom_steps === "number")
            return { mode: sp.mode, custom_steps: sp.custom_steps };
        return o.speed;
    }
    function due(now) {
        const sp = speedOf();
        const key = `${sp.mode}/${sp.custom_steps}`;
        if (scheduler === null) {
            scheduler = new SpeedScheduler(o.consts, sp.mode, sp.custom_steps);
            scheduler.start(now);
            speedKey = key;
        }
        else if (key !== speedKey) {
            scheduler.setMode(sp.mode, sp.custom_steps, now);
            speedKey = key;
        }
        return scheduler.poll(now) > 0;
    }
    function between() {
        try {
            coop.page.between();
        }
        catch (err) {
            stepFailed(err);
        }
    }
    function frame(now = o.now()) {
        if (stopped)
            return;
        between();
        if (due(now))
            runStep(now);
    }
    function pump(now = o.now()) {
        between();
        const sch = () => scheduler;
        while (!stopped && gate.mayStep(now, sch() !== null ? dueCountOf((n) => sch().dueMs(n)) : undefined) && due(now)) {
            runStep(now);
            gate.stepped();
            if (gate.onePerTick)
                break;
        }
    }
    function screenPasses(now) {
        const n = cadence.frame(now);
        if (!coop.preWorld)
            return false;
        let ran = false;
        for (let i = 0; i < n; i++) {
            const pad = o.menuOpen() ? 0 : o.pad();
            let done;
            try {
                done = coop.screenPass(pad);
            }
            catch (err) {
                stepFailed(err);
                return false;
            }
            ran = true;
            if (done)
                break;
        }
        return ran;
    }
    let seen = { live: 0, rerun: 0, save: 0, restore: 0, steps: 0 };
    function reportCoop(now) {
        const w = motionObserver();
        if (w === null || w.coopFrame === undefined)
            return;
        const p = coop.page;
        const k = { live: p.liveSteps, rerun: p.rerunSteps, save: p.work.saveMs, restore: p.work.restoreMs, steps: p.work.stepsMs };
        try {
            w.coopFrame({ frameTimeMs: now, stepsLive: k.live - seen.live, stepsRerun: k.rerun - seen.rerun, saveMs: k.save - seen.save, restoreMs: k.restore - seen.restore, stepsMs: k.steps - seen.steps, turnsSent: o.turnsSent?.() ?? [], ...(p.core ? realSeatWhere(p.core, p.seat) ?? {} : {}) });
        }
        catch { }
        seen = k;
    }
    function paint(now = o.now()) {
        gate.frame(now);
        reportCoop(now);
        if (stopped)
            return;
        const passed = cadence !== null ? screenPasses(now) : false;
        if (stopped)
            return;
        const d = pendingDraw;
        pendingDraw = null;
        let busy = false;
        if (sched !== null) {
            const due = Math.min(sched.pics.length - 1, Math.floor((now - sched.t0) / PASS_MS + 1e-9));
            let i = due;
            while (i > sched.shown && sched.pics[i] === null)
                i--;
            if (i > sched.shown && sched.pics[i] !== null) {
                sched.shown = i;
                const pic = sched.pics[i];
                if (own !== null || o.drawComposed === undefined)
                    o.drawOwn?.(pic);
                else
                    o.drawComposed(coop.page.seat, pic);
                busy = true;
            }
            if (due >= sched.pics.length - 1)
                sched = null;
            else
                busy = true;
        }
        if (!busy) {
            if (own !== null)
                o.drawOwn?.(own.picture());
            else if (d !== null && coop.page.core)
                o.draw?.(d.seat, d.step, coop.page.core);
        }
        if (passed) {
            const pic = coop.screenPicture();
            if (pic)
                o.drawScreen?.(pic);
        }
    }
    let own = null;
    let ownAcc = 0;
    const playOwn = (es) => {
        if (es.length > 0)
            hand(es, coop.page.n);
    };
    function ownPauseStep(pad) {
        const core = coop.page.core;
        const hooks = o.ownPause;
        if (!hooks || !core || (coop.page.phase !== "running" && coop.page.phase !== "ended"))
            return null;
        const set = hooks.flag(core, coop.page.seat);
        if (own !== null && !set) {
            playOwn(own.close());
            own = null;
            pendingDraw = { seat: coop.page.seat, step: coop.page.n };
            if (!deferDraw && coop.page.core)
                o.draw?.(coop.page.seat, coop.page.n, coop.page.core);
            return null;
        }
        if (own === null && set) {
            own = hooks.open(core, coop.page.seat);
            ownAcc = 0;
            if (own !== null) {
                playOwn(own.opened);
                if (!deferDraw)
                    o.drawOwn?.(own.picture());
            }
            return null;
        }
        if (own === null)
            return null;
        const sp = speedOf();
        const pace = stepPace(o.consts, sp.mode, sp.custom_steps);
        ownAcc += pace.num;
        const passes = Math.floor(ownAcc / pace.den);
        ownAcc -= passes * pace.den;
        const pics = [];
        for (let i = 0; i < passes; i++) {
            playOwn(own.pass(core, pad));
            if (deferDraw) {
                const pic = own.picture();
                pics.push({ width: pic.width, height: pic.height, indices: pic.indices.slice(), cram: [...pic.cram] });
            }
        }
        if (!deferDraw)
            o.drawOwn?.(own.picture());
        return pics.length > 0 ? pics : null;
    }
    function stepFailed(err) {
        const text = err instanceof Error ? err.message : String(err);
        try {
            coop.page.failStep(text);
        }
        catch { }
        stopLoop();
        o.onStepError?.(text, err);
        if (!endedTold) {
            endedTold = true;
            o.onEnd?.(coop.page.reason ?? text);
        }
        const l = line();
        if (l !== lastLine) {
            lastLine = l;
            o.onLine?.(l);
        }
    }
    function stepPictures() {
        const core = coop.page.core;
        const p = core?.passPictures;
        if (p === undefined)
            return null;
        if (p.stamp === lastPassStamp || coop.page.n === lastPassStep)
            return undefined;
        lastPassStamp = p.stamp;
        lastPassStep = coop.page.n;
        return p.pics.length > 0 ? [...p.pics] : null;
    }
    function runStep(stepAt) {
        let taken = null;
        const takePad = () => (taken ??= deferDraw && coop.preWorld ? 0 : o.menuOpen() ? 0 : TEST_ONLY_PAD.eager ? eager : o.pad());
        const eager = TEST_ONLY_PAD.eager && !(deferDraw && coop.preWorld) && !o.menuOpen() ? o.pad() : 0;
        const sch = scheduler;
        const dueAt = sch !== null ? sch.dueMs(sch.stepsRun - 1) : null;
        try {
            withFrameClock({ nowMs: stepAt, dueMs: dueAt }, () => coop.tick(takePad));
        }
        catch (err) {
            stepFailed(err);
            return;
        }
        steps++;
        if (o.gameBlanks && coop.page.phase === "running" && coop.page.core && worldRuns(coop.page.core)) {
            const sp = speedOf();
            const pace = stepPace(o.consts, sp.mode, sp.custom_steps);
            o.gameBlanks(pace.num / pace.den);
        }
        const ownPics = ownPauseStep(own !== null || taken !== null ? takePad() : 0);
        if (deferDraw) {
            const fresh = stepPictures();
            const pics = ownPics ?? fresh;
            if (pics !== undefined && pics !== null && pics.length > 0) {
                sched = { t0: stepAt, pics, shown: -1 };
                pendingDraw = null;
            }
            else if (fresh !== undefined || ownPics !== null)
                sched = null;
        }
        if (!deferDraw) {
            const pic = coop.screenPicture();
            if (pic)
                o.drawScreen?.(pic);
        }
        if (coop.page.phase === "ended" && !endedTold) {
            endedTold = true;
            o.onEnd?.(coop.reason || coop.page.reason || "ended");
        }
        const settled = coop.page.phase === "ended" || (coop.page.phase === "running" && coop.page.confirmed >= coop.page.n - 1);
        if (!overTold && settled && coop.page.core && o.gameOver?.(coop.page.core)) {
            overTold = true;
            o.onGameOver?.();
        }
        if (!startedTold && coop.status === "started") {
            startedTold = true;
            o.onStarted?.();
        }
        if (coop.statusLine !== lastStatus) {
            lastStatus = coop.statusLine;
            o.onStatus?.(lastStatus);
        }
        const l = line();
        if (l !== lastLine) {
            lastLine = l;
            o.onLine?.(l);
        }
    }
    function line() {
        const core = coop.page.core;
        return partnerLine(coop, core ? o.partnerInfo?.(core, coop.page.seat) ?? null : null, name);
    }
    function stopLoop() {
        stopped = true;
        clockH?.stop();
        if (handle !== null && o.cancelRaf)
            o.cancelRaf(handle);
    }
    function loop(t) {
        if (stopped)
            return;
        frame(t);
        handle = o.raf(loop);
    }
    function drawLoop() {
        if (stopped)
            return;
        paint();
        handle = o.raf(drawLoop);
    }
    if (o.stepClock) {
        clockH = o.stepClock((now) => {
            if (!stopped)
                pump(now);
        });
        if (o.raf)
            handle = o.raf(drawLoop);
    }
    else if (o.raf)
        handle = o.raf(loop);
    return {
        coop,
        frame,
        pump,
        paint,
        get steps() { return steps; },
        line,
        pingText() {
            const p = coop.page;
            if (p.phase !== "running")
                return null;
            const t = p.roundTrips();
            return pingText(medianMs(t, t.length), o.path?.() ?? "direct");
        },
        leave() {
            coop.leave();
            const l = line();
            if (l !== lastLine) {
                lastLine = l;
                o.onLine?.(l);
            }
            if (!endedTold) {
                endedTold = true;
                o.onEnd?.(coop.reason || coop.page.reason || "ended");
            }
        },
        stop: stopLoop,
        get stopped() { return stopped; },
    };
}
export function seatHearsEffect(seat, e) {
    if (e.kind !== "sound" || typeof e.id !== "string")
        return false;
    return heardBy(JSON.parse(e.id), seat);
}
export function realSeatScreen(core, seat) {
    const session = core.state?.session;
    const run = session?.run;
    if (!run)
        return null;
    const own = session.seatPicture?.(seat) ?? null;
    if (own !== null) {
        const live = run.liveScreen();
        const n = live.width * live.height;
        return { width: live.width, height: live.height, indices: own.display === 1 && own.indices !== null ? own.indices : new Uint8Array(n), cram: [...own.cram] };
    }
    const shown = run.state.seats?.out[seat] === true && run.state.seats.out[seat === 0 ? 1 : 0] !== true ? (seat === 0 ? 1 : 0) : seat;
    return inSeat(run.state, shown, () => run.liveScreen());
}
export const realOwnPause = {
    flag(core, seat) {
        const session = core.state?.session;
        const seats = session?.run?.state.seats;
        if (seats === undefined || seats.out[seat] === true)
            return false;
        const f = pauseFlagsOf(seats, seat);
        return (seat === 1 && f.own) || f.partnerAlone;
    },
    open(core, seat) {
        const session = core.state?.session;
        const made = session?.seatPauseOpen(seat) ?? null;
        if (!session || made === null)
            return null;
        const live = session.run.liveScreen();
        const fx = (evs) => evs.map((e, i) => ({ kind: "sound", id: JSON.stringify({ ...e, seat }), source: `own${i}` }));
        return {
            opened: fx([{ type: "Audio.Pause" }]),
            pass(c, pad) {
                const r = pauseFrame(made.screen, c.screenByte?.(seat, pad) ?? pad & 0xff);
                const st = c.state?.session?.run?.state;
                const evs = [];
                if (st)
                    seatPauseRequests(st, made.driver, r.requests, (e) => evs.push(e));
                return fx(evs);
            },
            picture() {
                const rec = pauseFrameRecord(made.screen);
                return { width: live.width, height: live.height, indices: rec.indices, cram: [...rec.cram] };
            },
            close: () => (seat === 0 && session.run?.state.seats?.pause[0] === true ? [] : fx([{ type: "Audio.Resume" }])),
        };
    },
};
export function realSeatWhere(core, seat) {
    const st = core.state?.session?.run?.state;
    if (!st)
        return null;
    const seats = st.seats;
    const mine = seats === undefined || seats.live === seat;
    const pos = mine ? st.world.player.pos : seats.data.player.pos;
    const shift = st.env.R.CELL_SHIFT;
    return { episode: st.world.level.episode.value, floor: mine ? st.floorNumber : seats.data.floorNumber, cellX: pos.x >> shift, cellY: pos.y >> shift };
}
function worldRuns(core) {
    const session = core.state?.session;
    const seats = session?.run?.state.seats;
    return session?.stage === "play" && !(seats?.pause[0] === true || seats?.pause[1] === true);
}
export function realGameOver(core) {
    const session = core.state?.session;
    return session?.stage === "ended" && session.exitStartup === true;
}
export function realPartnerInfo(core, seat) {
    const session = core.state?.session;
    const st = session?.run?.state;
    const seats = st?.seats;
    if (!st || !seats)
        return null;
    const partner = seat === 0 ? 1 : 0;
    return { hp: (seat === 0 ? seats.data.player : st.world.player).hp, choosing: session?.choosingSeat === partner, ...(pauseFlagsOf(seats, seat).partnerAlone ? { paused: true } : {}), ...(session?.seatWaiting?.(seat) === true ? { waiting: true } : {}) };
}
export function paintScreen(ctx, screen) {
    if (ctx.canvas.width !== screen.width || ctx.canvas.height !== screen.height) {
        ctx.canvas.width = screen.width;
        ctx.canvas.height = screen.height;
    }
    const img = ctx.createImageData(screen.width, screen.height);
    composedToRgba(screen, img.data);
    ctx.putImageData(img, 0, 0);
}
