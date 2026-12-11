import { cheatRulesOf } from "./cheats_page.js";
import { PageBundles } from "./bundles_page.js";
import { pagePack } from "./page_pack.js";
import { drawnRenderer, fitScale, hdDrawSettings } from "./settings.js";
import { hasWebgl2 } from "./webgl2_check.js";
import { paceStepMs, stepLengthMs } from "../rend/hd/blend.js";
import { BLANKS_PER_SECOND, SpeedScheduler } from "./scheduler.js";
export const STALL_WARN_MS = 15000;
export const STALL_FAIL_MS = 180000;
const AUDIO_ROUTE = "/audio/";
const AUDIO_TYPES = { json: "application/json", flac: "audio/flac", wav: "audio/wav", ogg: "audio/ogg" };
const DEBUG_IDS = [
    ["status", "div"], ["log", "div"], ["note", "div"], ["banner", "div"], ["palette", "div"], ["sound", "div"],
    ["play", "button"], ["step", "button"], ["restart", "button"], ["skip", "button"], ["skipintro", "button"],
];
export class GameHost {
    o;
    host = {};
    canvas = null;
    style = null;
    stage = null;
    started = false;
    scheduler = null;
    paused = false;
    origFetch = null;
    bundles = null;
    statusBox = null;
    step = "";
    stepAt = 0;
    lastText = "";
    statusTimer = null;
    coreError = "";
    constructor(o) {
        this.o = o;
    }
    get running() { return this.started; }
    get levelPlays() { return this.started && (this.host.levelPlays?.() ?? false); }
    get customFailed() { return this.started && (this.host.hdFailed?.() ?? false); }
    get levelSteps() { return this.started && (this.host.levelSteps?.() ?? false); }
    get pauseOpen() { return this.started && (this.host.pauseOpen?.() ?? false); }
    get isPaused() { return this.paused; }
    get canvasElement() { return this.canvas; }
    async start() {
        if (this.started)
            return;
        this.started = true;
        const o = this.o;
        this.buildDom();
        this.setStep("starting the game");
        this.statusTimer = setInterval(() => this.paintStatus(), 500);
        try {
            await this.startCore(o);
        }
        catch (err) {
            this.showStatus(`The game could not start: ${err instanceof Error ? err.message : String(err)}`, true);
            throw err;
        }
        finally {
            if (this.statusTimer)
                clearInterval(this.statusTimer);
            this.statusTimer = null;
        }
        this.showStatus("", false);
        const watch = setInterval(() => {
            const err = this.readCoreError();
            if (err) {
                this.showStatus(err, true);
                clearInterval(watch);
            }
        }, 1000);
    }
    setStep(text) {
        if (text === this.step)
            return;
        this.step = text;
        this.stepAt = Date.now();
        this.paintStatus();
    }
    paintStatus() {
        const idle = Date.now() - this.stepAt;
        if (idle >= (this.o.stallWarnMs ?? STALL_WARN_MS))
            this.showStatus(`Still waiting (${Math.floor(idle / 1000)} s without progress): ${this.step}`, true);
        else
            this.showStatus(`Starting: ${this.step}`, false);
    }
    showStatus(text, warn) {
        this.lastText = text;
        const b = this.statusBox;
        if (!b)
            return;
        b.textContent = text;
        b.hidden = text === "";
        b.style.color = warn ? "#f96" : "#ccc";
    }
    async coopReady() {
        await this.start();
        const api = await this.waitForApi();
        api?.pause();
        return api !== undefined;
    }
    coopCore(point, seed, offsetX, characters, rules) {
        return this.host.api?.coopCore(point, seed, offsetX, characters, rules) ?? null;
    }
    coopHd(core, seat, screen) { this.host.api?.coopHd?.(core, seat, screen); }
    coopHdHide() { this.host.api?.coopHdHide?.(); }
    coopHdFrame(core, seat, screen, ports) {
        const api = this.host.api;
        if (api?.coopHdFrame)
            api.coopHdFrame(core, seat, screen, ports);
        else {
            ports.original();
            api?.coopHd?.(core, seat, screen);
        }
    }
    coopSounds(json) { this.host.api?.coopSounds(json); }
    coopGameBlanks(n) {
        this.host.api?.engine?.gameBlanks?.(n);
    }
    coopAudio(session) { this.host.api?.coopAudio(session); }
    coopScreens(prefill) { return this.host.api?.coopScreens(prefill) ?? null; }
    coopScreenEvents(events) { this.host.api?.coopScreenEvents(events); }
    keptPassword = null;
    webgl2Known = null;
    hasWebgl2() {
        this.webgl2Known ??= this.o.webgl2 ?? hasWebgl2(() => document.createElement("canvas"));
        return this.webgl2Known;
    }
    get statusText() { return this.lastText; }
    async startCore(o, skipIntro = o.getSettings().game.intro === "skip") {
        this.host.pad = () => o.pad();
        this.host.modern = () => o.modern?.() ?? null;
        this.host.intro = () => o.getSettings().game.intro;
        this.host.cheats = () => cheatRulesOf(o.getSettings());
        this.host.hd = () => { const s = o.getSettings(); return { renderer: drawnRenderer(s, this.hasWebgl2()), ...hdDrawSettings(s) }; };
        this.host.modernTurn = (k, plays) => o.modernTurn?.(k, plays) ?? null;
        this.host.stepMs = (paced) => {
            const sch = paced ? this.scheduler : null;
            return stepLengthMs({ mode: sch ? "custom" : "original", originalBlanks: o.consts.speed.originalBlanks, customSteps: sch ? sch.customSteps : 1, blanksPerSecond: BLANKS_PER_SECOND });
        };
        this.host.paceMs = (pace) => paceStepMs(pace, BLANKS_PER_SECOND);
        globalThis.__ztHost = this.host;
        this.installFetch();
        this.applySettings();
        window.addEventListener("resize", () => this.layout());
        this.setStep("loading the game core");
        await (o.loadCore ? o.loadCore() : import("../boot/app/page_core.js"));
        const api = await this.waitForApi();
        if (!api)
            throw new Error("the game core did not come up");
        this.applySettings();
        if (skipIntro)
            api?.skipToTitle();
    }
    async startFromPassword(code) {
        if (!this.started) {
            this.started = true;
            this.buildDom();
            this.setStep("starting the game");
            this.statusTimer = setInterval(() => this.paintStatus(), 500);
            try {
                await this.startCore(this.o, false);
            }
            finally {
                if (this.statusTimer)
                    clearInterval(this.statusTimer);
                this.statusTimer = null;
            }
            this.showStatus("", false);
        }
        const api = await this.waitForApi();
        const ok = api ? api.powerOnWithPassword(code, this.o.getSettings().game.intro === "skip") : false;
        if (ok)
            this.keptPassword = code;
        return ok;
    }
    passwordNow() {
        return this.started ? this.host.api?.passwordNow() ?? null : null;
    }
    momentNow() {
        return this.started ? this.host.api?.momentNow?.() ?? null : null;
    }
    async waitForApi() {
        while (!this.host.api) {
            const err = this.readCoreError();
            if (err)
                throw new Error(err);
            const idle = Date.now() - this.stepAt;
            if (idle >= (this.o.stallFailMs ?? STALL_FAIL_MS))
                throw new Error(`no progress for ${Math.floor(idle / 1000)} s: ${this.step}`);
            await new Promise((r) => setTimeout(r, 50));
        }
        return this.host.api;
    }
    readCoreError() {
        const e = document.getElementById("status");
        if (e && e.className === "error" && e.textContent)
            this.coreError = e.textContent;
        return this.coreError;
    }
    buildDom() {
        const c = this.o.container;
        const stage = document.createElement("div");
        stage.className = "zt-stage";
        stage.style.cssText = "position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#000;overflow:hidden";
        const canvas = document.createElement("canvas");
        canvas.id = "screen";
        canvas.width = 320;
        canvas.height = 224;
        canvas.style.cssText = "display:block;background:#000";
        stage.appendChild(canvas);
        const holder = document.createElement("div");
        holder.hidden = true;
        const status = document.createElement("div");
        status.style.cssText = "position:absolute;left:0;right:0;bottom:0;padding:6px 12px;background:rgba(0,0,0,.8);font:14px sans-serif;z-index:1";
        status.hidden = true;
        stage.appendChild(status);
        this.statusBox = status;
        for (const [id, tag] of DEBUG_IDS) {
            const e = document.createElement(tag);
            e.id = id;
            holder.appendChild(e);
        }
        stage.appendChild(holder);
        c.appendChild(stage);
        this.style = document.createElement("style");
        document.head.appendChild(this.style);
        this.canvas = canvas;
        this.stage = stage;
        this.layout();
    }
    installFetch() {
        if (this.origFetch)
            return;
        const orig = window.fetch.bind(window);
        this.origFetch = orig;
        const o = this.o;
        const bundleSource = o.bundleSource ?? ((p) => this.pageBundles().source(p));
        window.fetch = async (input, init) => {
            const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
            let path = raw;
            try {
                path = new URL(raw, window.location.href).pathname;
            }
            catch { }
            if (path.startsWith(AUDIO_ROUTE)) {
                const rel = path.slice(1);
                const bytes = await o.store.get(o.md5, o.version, rel);
                if (bytes) {
                    const type = AUDIO_TYPES[rel.slice(rel.lastIndexOf(".") + 1)] ?? "application/octet-stream";
                    return new Response(bytes.slice().buffer, { status: 200, headers: { "Content-Type": type } });
                }
            }
            else if (/^\/[a-z_]+_bundle\.json$|^\/bundle\.json$/.test(path)) {
                this.setStep(`building ${path}`);
                const text = await bundleSource(path);
                if (text !== undefined)
                    return new Response(text, { status: 200, headers: { "Content-Type": "application/json" } });
            }
            return orig(input, init);
        };
    }
    pageBundles() {
        this.bundles ??= new PageBundles(this.o.store, this.o.md5, this.o.version, () => pagePack(), (t) => this.setStep(t));
        return this.bundles;
    }
    applySettings() {
        const s = this.o.getSettings();
        if (s.speed.mode === "custom") {
            if (!this.scheduler || this.scheduler.currentMode !== "custom" || this.scheduler.customSteps !== s.speed.custom_steps) {
                this.scheduler = new SpeedScheduler(this.o.consts, "custom", s.speed.custom_steps);
            }
            this.host.pace = this.scheduler;
        }
        else {
            this.scheduler = null;
            this.host.pace = null;
        }
        this.host.api?.engine.setLevel(s.audio.mute ? 0 : s.audio.volume / 100);
        this.host.api?.engine?.setVoiceLimit?.(s.audio.voice_mode, s.audio.voice_interval);
        this.layout();
    }
    layout() {
        if (!this.canvas || !this.stage || !this.style)
            return;
        const s = this.o.getSettings().video;
        const w = this.stage.clientWidth || window.innerWidth;
        const h = this.stage.clientHeight || window.innerHeight;
        const { sx, sy } = fitScale(w, h, s.keep_aspect, s.scale);
        const cw = Math.floor(320 * sx);
        const ch = Math.floor(224 * sy);
        this.style.textContent = `#screen{width:${cw}px !important;height:${ch}px !important;image-rendering:${s.filter === "nearest" ? "pixelated" : "auto"} !important}`;
    }
    maxIntegerScale() {
        const w = this.stage?.clientWidth || window.innerWidth;
        const h = this.stage?.clientHeight || window.innerHeight;
        return Math.max(1, Math.floor(Math.min(w / 320, h / 224)));
    }
    saveState() {
        return this.started ? this.host.api?.saveState() ?? null : null;
    }
    async loadState(state) {
        await this.start();
        const api = await this.waitForApi();
        return api ? api.loadState(state) : false;
    }
    pause() {
        if (!this.started || this.paused)
            return;
        this.paused = true;
        this.host.api?.pause();
    }
    resume() {
        if (!this.started || !this.paused)
            return;
        this.paused = false;
        this.host.api?.resume();
    }
    show(visible) {
        if (this.stage)
            this.stage.hidden = !visible;
        if (visible)
            this.layout();
    }
}
