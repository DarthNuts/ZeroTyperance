import { TitleCore } from "../title/loop.js";
import { OptionsCore } from "./core.js";
export class TitleOptionsChain {
    title;
    options;
    t = 0;
    exitTick = null;
    constructor(title, options) {
        this.title = title;
        this.options = options;
    }
    reset() {
        this.t = 0;
        this.exitTick = null;
        this.title.reset();
        this.options.reset();
    }
    get tickIndex() {
        return this.t;
    }
    get E() {
        return this.exitTick;
    }
    get phase() {
        return this.exitTick === null ? "title" : "options";
    }
    get shown() {
        return this.exitTick === null || this.t - 1 <= this.exitTick ? "title" : "options";
    }
    get finished() {
        if (this.exitTick === null)
            return this.title.finished;
        return this.options.finished;
    }
    tick(pad, events) {
        const t = this.t;
        let state;
        if (this.exitTick === null) {
            state = this.title.tick(pad, events);
            if (this.title.exit === "options") {
                this.exitTick = t;
                const m = this.title.model;
                this.options.enter({ planeA: m.planeA.cells, planeB: m.planeB.cells, patterns: m.patterns, pad });
            }
        }
        else {
            state = this.options.tick(pad, events);
        }
        this.t = t + 1;
        return state;
    }
    tilePatterns(indices) {
        const model = this.shown === "title" ? this.title.model : this.options.model;
        return indices.map((i) => model.pattern(i).slice());
    }
}
