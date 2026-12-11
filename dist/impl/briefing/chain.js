import { TitleCore } from "../title/loop.js";
import { OptionsCore } from "../options/core.js";
import { BriefingCore } from "./core.js";
export class TitleFlowChain {
    title;
    options;
    briefing;
    t = 0;
    exitTick = null;
    next = "title";
    startCase = "start";
    constructor(title, options, briefing) {
        this.title = title;
        this.options = options;
        this.briefing = briefing;
    }
    get startCaseValue() {
        return this.startCase;
    }
    setStartCase(c) {
        this.startCase = c;
    }
    reset(heldPad = 0) {
        this.t = 0;
        this.exitTick = null;
        this.next = "title";
        this.title.reset(heldPad);
        this.options?.reset();
        this.briefing?.reset();
    }
    get tickIndex() {
        return this.t;
    }
    get E() {
        return this.exitTick;
    }
    get phase() {
        return this.exitTick === null ? "title" : this.next;
    }
    get shown() {
        return this.exitTick === null || this.t - 1 <= this.exitTick ? "title" : this.next;
    }
    get finished() {
        if (this.exitTick === null)
            return this.title.finished;
        return this.next === "options" ? this.options.finished : this.briefing.finished;
    }
    tick(pad, events) {
        const t = this.t;
        let state;
        if (this.exitTick === null) {
            state = this.title.tick(pad, events);
            const to = this.title.exit;
            if (to !== null) {
                const m = this.title.model;
                const handOver = { planeA: m.planeA.cells, planeB: m.planeB.cells, patterns: m.patterns, pad };
                if (to === "options" && this.options) {
                    this.exitTick = t;
                    this.next = "options";
                    this.options.enter(handOver);
                }
                else if ((to === "demo" || (to === "start" && this.startCase !== "none")) && this.briefing) {
                    this.exitTick = t;
                    this.next = "briefing";
                    this.briefing.enter(handOver, to === "start" ? this.startCase : to);
                }
            }
        }
        else if (this.next === "options") {
            state = this.options.tick(pad, events);
        }
        else {
            state = this.briefing.tick(pad, events);
        }
        this.t = t + 1;
        return state;
    }
    tilePatterns(indices) {
        const model = this.shownModel();
        return indices.map((i) => model.pattern(i).slice());
    }
    shownModel() {
        const s = this.shown;
        if (s === "options")
            return this.options.model;
        if (s === "briefing")
            return this.briefing.model;
        return this.title.model;
    }
}
