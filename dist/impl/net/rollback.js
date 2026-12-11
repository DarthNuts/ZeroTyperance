import { digestOf, runningStep, setRunningStep } from "./core.js";
import { ORIGINAL_SCHEME, schemeOf } from "./scheme.js";
export const HOST_SCREENS = ["title", "options", "password", "starting"];
export const REASON_VERSION = "another version of the app";
export const REASON_ROM = "another ROM image";
export const REASON_PARTNER_ERROR = "the partner's page stopped on an error";
export const REASON_OWN_ERROR = "the session ended on an error of this page";
export function playedKeyId(e) {
    if (e.kind !== "sound" || typeof e.id !== "string" || !e.id.includes('"place"'))
        return e.id;
    try {
        const o = JSON.parse(e.id);
        delete o["place"];
        return JSON.stringify(o);
    }
    catch {
        return e.id;
    }
}
export function isEffectOrVoice(e) {
    if (e.kind !== "sound")
        return false;
    if (typeof e.id === "string" && e.id.startsWith("{")) {
        try {
            const type = JSON.parse(e.id).type;
            return type === "Audio.PlaySfx" || type === "Audio.PlayVoice" || type === "Audio.Request";
        }
        catch {
            return true;
        }
    }
    return e.source !== "music";
}
export { runningStep } from "./core.js";
export class RollbackPage {
    o;
    seat;
    phase = "hello";
    reason = null;
    offlineFrom = null;
    lostSeat = null;
    get partnerLost() { return this.lostSeat !== null; }
    core = null;
    start = null;
    schemes = [ORIGINAL_SCHEME, ORIGINAL_SCHEME];
    n = 0;
    confirmed = -1;
    local = new Map();
    remote = new Map();
    used = new Map();
    ring = new Map();
    runDigest = new Map();
    runText = new Map();
    delay = 0;
    acked = -1;
    played = new Map();
    audio = new Map();
    handed = -1;
    startAudio = [];
    droppedStaleAudio = 0;
    lags = [];
    linkLag() {
        return this.lags.length === 0 ? 0 : Math.min(...this.lags);
    }
    lateLimit() {
        return this.o.consts.lateEffectMax + this.linkLag();
    }
    echoN = 0;
    echoSent = new Map();
    trips = [];
    nextEchoAt = null;
    roundTrips() { return this.trips; }
    liveSteps = 0;
    work = { saveMs: 0, restoreMs: 0, stepsMs: 0, digestMs: 0, digests: 0, saves: 0, restores: 0, predictedRuns: 0 };
    timer = typeof performance !== "undefined" ? () => performance.now() : () => Date.now();
    saveState() {
        const t0 = this.timer();
        const s = this.core.snap ? this.core.snap() : this.core.save();
        this.work.saveMs += this.timer() - t0;
        this.work.saves++;
        return s;
    }
    loadState(state) {
        const t0 = this.timer();
        if (typeof state === "string")
            this.core.load(state);
        else
            this.core.restore(state);
        this.work.restoreMs += this.timer() - t0;
        this.work.restores++;
    }
    textOf(s) { return typeof s === "string" ? s : this.core.snapText(s); }
    keepBefore(t) {
        if (this.remote.has(t)) {
            this.ring.delete(t);
            return;
        }
        this.work.predictedRuns++;
        this.ring.set(t, this.saveState());
    }
    rollbacks = 0;
    rerunSteps = 0;
    skips = 0;
    stalls = 0;
    desyncs = 0;
    firstDesync = null;
    droppedLateEffects = 0;
    lastRollbackAt = -1;
    newestRemote = -1;
    rollbackPoint = null;
    lastHeard;
    lastTickAt = null;
    stallSince = null;
    waitingShown = false;
    leads = [];
    peerLead = 0;
    lastSkipStep = Number.NEGATIVE_INFINITY;
    myDigests = new Map();
    peerDigests = new Map();
    compared = new Set();
    peerDack = Number.NEGATIVE_INFINITY;
    dack;
    sentHello = false;
    readyFromGuest = false;
    ownCharacter = null;
    guestCharacter = null;
    readySent = false;
    pingAt = null;
    roundTrip = null;
    goAt = null;
    helloOk = false;
    lastWaitAt = null;
    ownScreen = null;
    peerScreen = null;
    constructor(o) {
        this.o = o;
        this.seat = o.seat;
        this.lastHeard = o.clock();
        this.dack = -o.consts.digestEvery;
        this.emit({ type: "Net.Session", state: "connecting" });
        o.transport.onArrival = () => {
            try {
                this.between();
            }
            catch { }
        };
    }
    held = [];
    between() {
        if (this.phase === "ended")
            return;
        const now = this.o.clock();
        for (const text of this.o.transport.receive()) {
            const m = JSON.parse(text);
            if (m.t === "echo" || m.t === "echoBack") {
                this.handle(m);
            }
            else
                this.held.push(text);
        }
        if (this.phase === "running")
            this.sendEcho(now);
    }
    host(start) {
        if (this.seat !== 0)
            throw new Error("only the host starts a session");
        if (start.delay < 0 || start.delay > this.o.consts.delayMax)
            throw new Error(`delay ${start.delay} outside 0 .. ${this.o.consts.delayMax}`);
        this.start = { ...start, options: { ...start.options, schemes: [this.o.scheme ?? ORIGINAL_SCHEME] } };
        if (this.helloOk && this.phase === "hello")
            this.sendStart();
    }
    get joined() { return this.helloOk; }
    sendStart() {
        this.send("reliable", { t: "start", start: this.start });
        this.phase = "starting";
        this.takeDelay(this.start);
    }
    chooseCharacter(character) {
        if (this.ownCharacter !== null || this.phase !== "starting")
            return;
        this.ownCharacter = character;
        if (this.seat === 1)
            this.sendReady();
    }
    get chosen() { return this.o.selectCharacter !== true || this.ownCharacter !== null; }
    sendReady() {
        if (this.readySent)
            return;
        this.readySent = true;
        this.send("reliable", { t: "ready", scheme: this.o.scheme ?? ORIGINAL_SCHEME, ...(this.ownCharacter !== null ? { character: this.ownCharacter } : {}) });
    }
    finalStart(host, guest) {
        const s = this.start;
        if (this.o.selectCharacter !== true)
            return s;
        return { ...s, options: { ...s.options, characters: [host ?? 0, guest ?? 0] } };
    }
    emit(e) { this.o.onEvent?.(e); }
    send(channel, m) { this.o.transport.send(channel, JSON.stringify(m)); }
    lastStoredAt = null;
    tick(pad) {
        this.lastStoredAt = null;
        const now = this.o.clock();
        if (this.lastTickAt !== null && now - this.lastTickAt > this.o.consts.timeoutMs / 2)
            this.lastHeard = now;
        this.lastTickAt = now;
        if (!this.sentHello) {
            this.sentHello = true;
            const h = this.o.hello;
            this.send("reliable", { t: "hello", protocol: h.protocol ?? this.o.consts.protocol, version: h.version, md5: h.md5 });
        }
        const arrived = this.held.length > 0 ? [...this.held.splice(0), ...this.o.transport.receive()] : this.o.transport.receive();
        for (const text of arrived) {
            const m = JSON.parse(text);
            if (m.t !== "echo" && m.t !== "echoBack")
                this.lastHeard = now;
            if (this.phase === "ended")
                continue;
            this.handle(m);
        }
        if (this.helloOk && (this.phase === "hello" || this.phase === "starting") && (this.lastWaitAt === null || now - this.lastWaitAt >= this.o.consts.waitEveryMs))
            this.sendWait(now);
        if (this.phase !== "ended" && now - this.lastHeard > this.o.consts.timeoutMs)
            this.end("no message from the partner", false);
        if (this.phase === "ended") {
            if (this.offlineFrom !== null)
                this.runOffline(padTaken(pad));
            return;
        }
        if (this.seat === 0 && this.phase === "starting" && this.readyFromGuest && this.chosen && this.pingAt === null) {
            this.pingAt = now;
            this.send("reliable", { t: "ping" });
        }
        if (this.seat === 0 && this.phase === "starting" && this.roundTrip !== null && this.goAt === null) {
            this.start = this.finalStart(this.ownCharacter, this.guestCharacter);
            this.prepare(this.start);
            this.send("reliable", { t: "go", ...(this.ownCharacter !== null ? { character: this.ownCharacter } : {}) });
            this.goAt = now + this.roundTrip / 2;
        }
        if (this.seat === 0 && this.phase === "starting" && this.goAt !== null && now >= this.goAt)
            this.begin();
        if (this.phase !== "running")
            return;
        this.sendEcho(now);
        this.wallStep(pad, now);
    }
    sendWait(now) {
        this.lastWaitAt = now;
        this.send("reliable", this.seat === 0 && this.ownScreen !== null ? { t: "wait", screen: this.ownScreen } : { t: "wait" });
    }
    setScreen(screen) {
        if (this.seat !== 0 || screen === this.ownScreen)
            return;
        this.ownScreen = screen;
        if (this.helloOk && (this.phase === "hello" || this.phase === "starting"))
            this.sendWait(this.o.clock());
    }
    handle(m) {
        switch (m.t) {
            case "hello": {
                const mine = this.o.hello;
                const reason = m.protocol !== (mine.protocol ?? this.o.consts.protocol) || m.version !== mine.version ? REASON_VERSION : m.md5 !== mine.md5 ? REASON_ROM : null;
                if (reason) {
                    this.end(reason, true);
                    return;
                }
                this.helloOk = true;
                if (this.seat === 0 && this.start)
                    this.sendStart();
                return;
            }
            case "start":
                if (this.seat !== 1 || !this.helloOk)
                    return;
                if (this.start !== null)
                    return;
                this.start = m.start;
                this.takeDelay(m.start);
                this.schemes = [schemeOf(m.start.options["schemes"]?.[0]), this.o.scheme ?? ORIGINAL_SCHEME];
                this.phase = "starting";
                if (this.chosen)
                    this.sendReady();
                return;
            case "ready":
                if (this.seat === 0 && !this.readyFromGuest) {
                    this.readyFromGuest = true;
                    this.guestCharacter = typeof m.character === "number" ? m.character : null;
                    this.schemes = [this.o.scheme ?? ORIGINAL_SCHEME, schemeOf(m.scheme)];
                }
                return;
            case "ping":
                if (this.seat === 1)
                    this.send("reliable", { t: "pong" });
                return;
            case "pong":
                if (this.seat === 0 && this.pingAt !== null && this.roundTrip === null)
                    this.roundTrip = this.o.clock() - this.pingAt;
                return;
            case "go":
                if (this.seat === 1 && this.phase === "starting" && this.readySent) {
                    this.start = this.finalStart(typeof m.character === "number" ? m.character : null, this.ownCharacter);
                    this.prepare(this.start);
                    this.begin();
                }
                return;
            case "wait":
                if (this.seat === 1 && typeof m.screen === "string" && HOST_SCREENS.includes(m.screen))
                    this.peerScreen = m.screen;
                return;
            case "input":
                this.takeInput(m);
                return;
            case "state":
                if (this.seat === 1 && this.phase === "running")
                    this.repair(m.step, m.state);
                return;
            case "echo":
                this.send("unreliable", { t: "echoBack", n: m.n });
                return;
            case "echoBack": {
                const at = this.echoSent.get(m.n);
                if (at === undefined)
                    return;
                this.echoSent.delete(m.n);
                this.trips.push(this.o.clock() - at);
                while (this.trips.length > this.o.consts.echoWindow)
                    this.trips.shift();
                return;
            }
            case "bye":
                this.end(m.reason || "the partner left", false);
                return;
        }
    }
    prepare(start) {
        this.core = this.o.makeCore(start);
        this.core.setSchemes?.(this.schemes);
        this.startAudio = this.core.startAudio?.() ?? [];
    }
    takeDelay(start) {
        this.delay = start.delay;
        for (let t = 0; t < this.delay; t++)
            this.local.set(t, 0);
    }
    sendEcho(now) {
        if (this.o.echo === false)
            return;
        if (this.nextEchoAt === null)
            this.nextEchoAt = now;
        if (now < this.nextEchoAt)
            return;
        const n = this.echoN++;
        this.echoSent.set(n, now);
        this.send("unreliable", { t: "echo", n });
        this.nextEchoAt = now + this.o.consts.echoEveryMs;
    }
    begin() {
        this.phase = "running";
        this.emit({ type: "Net.Session", state: "started" });
    }
    takeInput(m) {
        if (this.phase !== "running" && this.phase !== "starting")
            return;
        for (let i = 0; i < m.pads.length; i++) {
            const t = m.first + i;
            const p = m.pads[i];
            const held = this.remote.get(t);
            if (held !== undefined) {
                if (held !== p) {
                    this.end("protocol error: a different pad for a step already received", true);
                    return;
                }
                continue;
            }
            this.remote.set(t, p);
            if (t > this.newestRemote)
                this.newestRemote = t;
            const u = this.used.get(t);
            if (t < this.n && u !== undefined && u !== p)
                this.rollbackPoint = this.rollbackPoint === null ? t : Math.min(this.rollbackPoint, t);
        }
        if (m.confirmed > this.acked)
            this.acked = m.confirmed;
        this.leads.push({ v: this.n - m.n, at: this.o.clock() });
        if (this.leads.length > this.o.consts.syncWindow)
            this.leads.shift();
        this.peerLead = m.lead;
        for (const [s, d] of m.digests)
            if (!this.peerDigests.has(s))
                this.peerDigests.set(s, d);
        while (this.peerDigests.has(this.dack + this.o.consts.digestEvery))
            this.dack += this.o.consts.digestEvery;
        if (m.dack > this.peerDack)
            this.peerDack = m.dack;
        this.checkDigests();
    }
    remotePad(t) {
        if (this.offlineFrom !== null && t > this.offlineFrom)
            return 0;
        const r = this.remote.get(t);
        if (r !== undefined)
            return r;
        for (let u = t - 1; u >= 0; u--) {
            const p = this.remote.get(u);
            if (p !== undefined)
                return p;
        }
        return 0;
    }
    pads(t) {
        const l = this.local.get(t);
        if (l === undefined)
            throw new Error(`no local pad for step ${t}`);
        const r = this.remotePad(t);
        return this.seat === 0 ? [l, r] : [r, l];
    }
    runStep(t, live, newest = this.n - 1) {
        const [p0, p1] = this.pads(t);
        this.used.set(t, this.seat === 0 ? p1 : p0);
        const was = runningStep();
        setRunningStep(t);
        let effects;
        const t0 = this.timer();
        try {
            effects = this.core.step(p0, p1);
        }
        finally {
            setRunningStep(was);
            this.work.stepsMs += this.timer() - t0;
        }
        if (live)
            this.liveSteps++;
        if (t % this.o.consts.digestEvery === 0 && this.offlineFrom === null) {
            const d0 = this.timer();
            this.runDigest.set(t, this.core.digest ? this.core.digest() : digestOf(this.core.save()));
            this.work.digestMs += this.timer() - d0;
            this.work.digests++;
            if (this.o.onConfirmed)
                this.runText.set(t, this.core.save());
        }
        else if (this.o.onConfirmed)
            this.runText.set(t, this.core.save());
        let keys = this.played.get(t);
        if (!keys) {
            keys = new Set();
            this.played.set(t, keys);
        }
        const age = newest - t;
        const limit = this.lateLimit();
        const audioOn = this.o.onAudio !== undefined;
        if (audioOn)
            this.audio.set(t, effects.filter((e) => e.kind === "sound"));
        effects.forEach((e, order) => {
            if (audioOn && e.kind === "sound")
                return;
            const key = `${t}|${e.kind}|${playedKeyId(e)}|${e.source}|${order}`;
            if (keys.has(key))
                return;
            if (!live && age > limit) {
                this.droppedLateEffects++;
                return;
            }
            keys.add(key);
            this.o.onEffect?.(key, e, t);
        });
        if (live)
            this.o.onDraw?.(t);
    }
    rerun(from, to) {
        for (let t = from; t < to; t++) {
            if (t > from)
                this.keepBefore(t);
            this.runStep(t, false);
            this.rerunSteps++;
        }
    }
    wallStep(pad, now) {
        const c = this.o.consts;
        if (this.rollbackPoint !== null) {
            const r = this.rollbackPoint;
            this.rollbackPoint = null;
            const saved = this.ring.get(r);
            if (saved === undefined)
                throw new Error(`rollback to ${r}: no state in the ring (confirmed ${this.confirmed}, n ${this.n})`);
            this.loadState(saved);
            this.rerun(r, this.n);
            this.rollbacks++;
            this.lastRollbackAt = this.n;
            this.emit({ type: "Net.Rollback", from: r, to: this.n - 1 });
        }
        const tooFar = this.n - (this.newestRemote + 1) >= c.maxPrediction;
        const skip = !tooFar && this.syncSkip();
        if (tooFar || skip) {
            if (tooFar) {
                this.stalls++;
                if (this.stallSince === null)
                    this.stallSince = now;
                if (!this.waitingShown && now - this.stallSince >= c.waitNoticeMs) {
                    this.waitingShown = true;
                    this.emit({ type: "Net.Session", state: "waiting" });
                }
            }
            else {
                this.skips++;
                this.lastSkipStep = this.n;
            }
        }
        else {
            if (this.waitingShown)
                this.emit({ type: "Net.Session", state: "started" });
            this.stallSince = null;
            this.waitingShown = false;
            if (!this.local.has(this.n + this.delay)) {
                this.local.set(this.n + this.delay, padTaken(pad));
                this.lastStoredAt = this.n + this.delay;
            }
            this.keepBefore(this.n);
            this.runStep(this.n, true);
            this.n++;
        }
        this.advanceConfirmed();
        this.sendInput();
    }
    syncSkip() {
        const c = this.o.consts;
        const mine = this.averageLead();
        if (mine === null)
            return false;
        const lead = (mine - this.peerLead) / 2;
        return lead >= c.syncAhead && this.n - this.lastSkipStep >= c.syncSkipEvery;
    }
    myLead() {
        return this.averageLead() ?? 0;
    }
    averageLead() {
        const now = this.o.clock();
        const fresh = this.leads.filter((x) => now - x.at <= this.o.consts.syncWindowMs);
        return fresh.length === 0 ? null : fresh.reduce((a, x) => a + x.v, 0) / fresh.length;
    }
    advanceConfirmed() {
        const c = this.o.consts;
        let s = this.confirmed;
        while (s + 1 < this.n && (this.remote.has(s + 1) || (this.offlineFrom !== null && s + 1 > this.offlineFrom)))
            s++;
        for (let t = this.confirmed + 1; t <= s; t++) {
            const needDigest = t % c.digestEvery === 0 && this.offlineFrom === null;
            if (!needDigest && !this.o.onConfirmed)
                continue;
            if (this.o.onConfirmed)
                this.o.onConfirmed(t, this.runText.get(t) ?? this.core.save());
            if (needDigest)
                this.myDigests.set(t, this.runDigest.get(t) ?? (this.core.digest ? this.core.digest() : digestOf(this.core.save())));
        }
        if (s > this.confirmed) {
            const limit = this.lateLimit();
            if (this.o.onAudio)
                for (let t = Math.max(this.confirmed, this.handed) + 1; t <= s; t++)
                    this.handOver(t, limit);
            for (let t = this.confirmed + 1; t <= s; t++) {
                this.lags.push(this.n - 1 - t);
                if (this.lags.length > c.lagWindow)
                    this.lags.shift();
            }
            this.confirmed = s;
            for (const k of [...this.audio.keys()])
                if (k <= s)
                    this.audio.delete(k);
            for (const k of [...this.ring.keys()])
                if (k <= s)
                    this.ring.delete(k);
            for (const k of [...this.runDigest.keys()])
                if (k <= s)
                    this.runDigest.delete(k);
            for (const k of [...this.runText.keys()])
                if (k <= s)
                    this.runText.delete(k);
            for (const k of [...this.played.keys()])
                if (k < s - c.maxPrediction)
                    this.played.delete(k);
            for (const k of [...this.local.keys()])
                if (k < s - c.redundancy * 2)
                    this.local.delete(k);
            for (const k of [...this.used.keys()])
                if (k <= s)
                    this.used.delete(k);
            this.checkDigests();
        }
    }
    handOver(t, limit) {
        this.handed = t;
        let list = this.audio.get(t) ?? [];
        if (t === 0 && this.startAudio.length > 0)
            list = [...this.startAudio, ...list];
        if (this.n - 1 - t > limit) {
            const kept = list.filter((e) => !isEffectOrVoice(e));
            this.droppedStaleAudio += list.length - kept.length;
            list = kept;
        }
        this.o.onAudio(t, list);
    }
    checkDigests() {
        for (const [s, d] of this.myDigests) {
            if (this.compared.has(s))
                continue;
            const p = this.peerDigests.get(s);
            if (p === undefined)
                continue;
            this.compared.add(s);
            if (p === d)
                continue;
            this.desyncs++;
            if (this.firstDesync === null)
                this.firstDesync = s;
            this.emit({ type: "Net.Desync", step: s });
            if (this.seat === 0) {
                const at = this.confirmed + 1;
                const state = at < this.n && this.ring.has(at) ? this.textOf(this.ring.get(at)) : this.core.save();
                this.send("reliable", { t: "state", step: at, state });
            }
        }
    }
    repair(s, state) {
        const was = this.n;
        const newest = was - 1;
        this.loadState(state);
        this.ring.clear();
        this.ring.set(s, state);
        this.confirmed = s - 1;
        this.n = s;
        this.rollbackPoint = null;
        for (const k of [...this.myDigests.keys()])
            if (k >= s) {
                this.myDigests.delete(k);
                this.compared.delete(k);
            }
        for (const k of [...this.compared])
            if (k >= s)
                this.compared.delete(k);
        for (let t = s; t < was && this.local.has(t); t++) {
            if (t > s)
                this.keepBefore(t);
            this.runStep(t, false, newest);
            this.n = t + 1;
        }
    }
    sendInput() {
        const c = this.o.consts;
        let newest = this.n + this.delay - 1;
        while (this.local.has(newest + 1))
            newest++;
        const first = Math.max(this.acked + 1, 0);
        const last = Math.min(newest, first + c.redundancy - 1);
        const pads = [];
        for (let t = first; t <= last; t++)
            pads.push(this.local.get(t));
        const digests = [];
        for (const [s, d] of this.myDigests)
            if (s > this.peerDack)
                digests.push([s, d]);
        this.send("unreliable", { t: "input", first, pads, confirmed: this.confirmed, n: this.n, lead: this.myLead(), digests, dack: this.dack });
    }
    end(reason, tellPeer) {
        if (this.phase === "ended")
            return;
        if (tellPeer)
            this.send("reliable", { t: "bye", reason });
        const wasRunning = this.phase === "running" || (this.phase === "starting" && this.core !== null);
        this.phase = "ended";
        this.reason = reason;
        if (wasRunning && this.core) {
            const at = this.confirmed + 1;
            if (at < this.n) {
                this.loadState(this.ring.get(at));
                this.n = at;
            }
            this.ring.clear();
            this.offlineFrom = this.confirmed;
            this.lostSeat = this.seat === 0 ? 1 : 0;
            this.core.seatLost?.(this.lostSeat);
        }
        this.emit({ type: "Net.Session", state: "ended", reason });
    }
    leave() { this.end("the partner left", true); }
    failStep(text) {
        if (this.phase === "ended")
            return;
        this.send("reliable", { t: "bye", reason: REASON_PARTNER_ERROR });
        this.phase = "ended";
        this.reason = `${REASON_OWN_ERROR}: ${text}`;
        this.emit({ type: "Net.Session", state: "ended", reason: this.reason });
    }
    runOffline(pad) {
        if (!this.local.has(this.n + this.delay)) {
            this.local.set(this.n + this.delay, pad);
            this.lastStoredAt = this.n + this.delay;
        }
        this.runStep(this.n, true);
        this.n++;
        this.advanceConfirmed();
    }
}
function padTaken(pad) { return typeof pad === "function" ? pad() : pad; }
export function roomCode(c, rand) {
    let s = "";
    for (let i = 0; i < c.roomCodeLen; i++)
        s += c.roomCodeAlphabet[Math.floor(rand() * c.roomCodeAlphabet.length)];
    return s;
}
