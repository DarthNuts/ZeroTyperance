import { TitleCore } from "../../title/loop.js";
import { OptionsCore } from "../../options/core.js";
import { TitleOptionsChain } from "../../options/chain.js";
import { PasswordCore } from "../../password/core.js";
import { CharselCore } from "../../charsel/core.js";
import { BriefingCore } from "../../briefing/core.js";
import { PATTERN_BYTES, SLOT_COUNT } from "../model.js";
import { colourRgb, renderState } from "./render.js";
import { NEW_GAME_ALIVE, NEW_GAME_CURSOR, NEW_GAME_EPISODE, episodeOfLevelByte, floorOfLevelByte } from "./newgame.js";
function indexedPicture(display, cram, indices, w, h) {
    const rgba = new Uint8ClampedArray(w * h * 4);
    const rgb = cram.map(colourRgb);
    const back = rgb[0] ?? [0, 0, 0];
    for (let i = 0; i < w * h; i++) {
        const c = display === 1 && indices !== null ? rgb[indices[i]] ?? back : back;
        rgba[i * 4] = c[0];
        rgba[i * 4 + 1] = c[1];
        rgba[i * 4 + 2] = c[2];
        rgba[i * 4 + 3] = 255;
    }
    return { width: w, height: h, rgba };
}
export class CoopTitleScreen {
    k;
    result = null;
    title;
    chain;
    password;
    kept;
    state = null;
    frame;
    handOver = null;
    constructor(k, prefill) {
        this.k = k;
        this.title = new TitleCore(k.title.assets, k.title.C, { startsRun: true });
        const options = k.options ? new OptionsCore(k.options.assets, k.options.C) : null;
        this.password = k.password && options ? new PasswordCore(k.password.assets, k.password.C, k.password.decoder) : null;
        if (options && this.password && k.password)
            options.attachPassword(this.password, k.password.C["REBUILD.RETURN_FRAMES"]);
        this.chain = options ? new TitleOptionsChain(this.title, options) : null;
        this.kept = prefill !== null && k.password && k.password.decoder(prefill, [0, 0, 0, 0, 0]) !== null ? prefill : null;
        this.restart();
    }
    restart() {
        if (this.chain)
            this.chain.reset();
        else
            this.title.reset();
        if (this.chain && this.kept !== null)
            this.chain.options.setStoredPassword(this.kept);
    }
    tick(pad, events) {
        if (this.result !== null)
            return;
        this.state = this.chain ? this.chain.tick(pad, events) : this.title.tick(pad, events);
        const o = this.chain?.options ?? null;
        if (o && this.chain.phase === "options") {
            const r = o.passwordResult;
            if (r && r.accepted)
                this.kept = r.stored;
            else if (r && this.k.password && [...r.stored].every((ch) => ch.charCodeAt(0) === this.k.password.C["BUFFER.BLANK"]))
                this.kept = null;
            if (o.exit === "title")
                this.restart();
            return;
        }
        const to = this.title.exit;
        if (to === "start") {
            const m = this.title.model;
            this.handOver = { planeA: Uint16Array.from(m.planeA.cells), planeB: Uint16Array.from(m.planeB.cells), patterns: Uint8Array.from(m.patterns), pad };
            this.result = this.kept !== null ? { kind: "password", code: this.kept } : { kind: "episode", episode: NEW_GAME_EPISODE };
        }
        else if (to === "demo")
            this.restart();
    }
    where() {
        const o = this.chain?.options ?? null;
        if (o && this.chain.phase === "options")
            return o.showingPassword && this.password ? "password" : "options";
        return "title";
    }
    picture() {
        const o = this.chain?.options ?? null;
        if (o && this.chain.phase === "options" && o.showingPassword && this.password) {
            return indexedPicture(this.password.display, this.password.cram, this.password.indices(), this.k.screenW, this.k.screenH);
        }
        if (this.state === null)
            return indexedPicture(0, [0], null, this.k.screenW, this.k.screenH);
        const model = this.chain && this.chain.shown === "options" ? this.chain.options.model : this.title.model;
        this.frame = renderState(this.state, (slot) => model.pattern(slot), this.frame);
        return { width: this.frame.width, height: this.frame.height, rgba: new Uint8ClampedArray(this.frame.data) };
    }
}
export class CoopSelectScreen {
    k;
    result = null;
    core;
    constructor(k, point) {
        this.k = k;
        this.core = new CharselCore(k.charsel.assets, k.charsel.C);
        let alive = NEW_GAME_ALIVE;
        if (point.kind === "password" && k.password) {
            const rec = k.password.decoder(point.code, [0, 0, 0, 0, 0]);
            if (rec)
                alive = rec.alive;
        }
        this.core.reset(NEW_GAME_CURSOR, alive);
    }
    get cursor() { return this.core.cursor; }
    tick(pad, events) {
        if (this.result !== null)
            return;
        this.core.tick(pad, events);
        if (this.core.exit !== null)
            this.result = this.core.exit.character;
    }
    picture() {
        return indexedPicture(this.core.display, this.core.cram, this.core.indices(), this.k.screenW, this.k.screenH);
    }
}
export function briefingCaseOf(k, point) {
    if (point.kind === "episode")
        return point.episode === NEW_GAME_EPISODE ? "start" : "none";
    const rec = k.password ? k.password.decoder(point.code, [0, 0, 0, 0, 0]) : null;
    if (!rec)
        return "start";
    const ep = episodeOfLevelByte(rec.level_byte);
    const floor = floorOfLevelByte(rec.level_byte);
    return floor === 0 && ep === 1 ? "episode1" : floor === 0 && ep === 2 ? "episode2" : "none";
}
export class CoopBriefingScreen {
    result = null;
    core;
    constructor(k, b, path, from) {
        this.core = new BriefingCore(b.assets, b.C);
        const cells = b.C.PLANE_W * b.C.PLANE_H;
        this.core.enter(from ?? { planeA: new Uint16Array(cells), planeB: new Uint16Array(cells), patterns: new Uint8Array(SLOT_COUNT * PATTERN_BYTES), pad: 0 }, path);
        this.k = k;
    }
    k;
    get padWaits() { return this.core.padWaits; }
    tick(pad, events) {
        if (this.result !== null)
            return;
        this.core.tick(pad, events);
        if (this.core.exit !== null)
            this.result = true;
    }
    picture() {
        return indexedPicture(this.core.display, this.core.cram, this.core.indices(), this.k.screenW, this.k.screenH);
    }
}
export function coopScreens(k, prefill) {
    return {
        title: () => new CoopTitleScreen(k, prefill()),
        select: (point) => new CoopSelectScreen(k, point),
        briefing: (point, title) => {
            const path = briefingCaseOf(k, point);
            if (!k.briefing || path === "none")
                return null;
            return new CoopBriefingScreen(k, k.briefing, path, title instanceof CoopTitleScreen ? title.handOver : null);
        },
    };
}
