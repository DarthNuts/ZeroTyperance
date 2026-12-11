export function lcgStep(state, p) {
    return (Math.imul(state >>> 0, p.multiplier >>> 0) + p.increment) >>> 0;
}
export function lcgDraws(seed, count, p) {
    const out = [];
    let s = seed >>> 0;
    for (let i = 0; i < count; i++) {
        s = lcgStep(s, p);
        out.push(s);
    }
    return out;
}
export class LcgRng {
    params;
    s;
    count = 0;
    constructor(seed, params) {
        this.params = params;
        this.s = seed >>> 0;
    }
    get state() {
        return this.s;
    }
    next() {
        this.s = lcgStep(this.s, this.params);
        this.count++;
        return this.s;
    }
}
export class ReplayRng {
    draws;
    params;
    pos = 0;
    tail;
    constructor(draws, params, seedBefore) {
        this.draws = draws;
        this.params = params;
        this.tail = (draws.length ? draws[draws.length - 1] : seedBefore) >>> 0;
    }
    get count() {
        return this.pos;
    }
    get overrun() {
        return Math.max(0, this.pos - this.draws.length);
    }
    get underrun() {
        return Math.max(0, this.draws.length - this.pos);
    }
    next() {
        const i = this.pos++;
        if (i < this.draws.length)
            return this.draws[i] >>> 0;
        this.tail = lcgStep(this.tail, this.params);
        return this.tail;
    }
}
