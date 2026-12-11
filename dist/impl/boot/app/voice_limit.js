export const BLANKS_PER_SECOND = 60;
export const TEST_ONLY_VOICE = { per: "phrase", clock: "game" };
export class VoiceLimiter {
    mode = "classic";
    intervalBlanks = 10 * BLANKS_PER_SECOND;
    now = 0;
    lastAny = null;
    lastOf = new Map();
    current = null;
    wall;
    constructor(wall = () => Date.now()) { this.wall = wall; }
    set(mode, intervalSec) {
        this.mode = mode;
        this.intervalBlanks = intervalSec * BLANKS_PER_SECOND;
    }
    advance(blanks) {
        if (blanks > 0)
            this.now += blanks;
    }
    get time() { return TEST_ONLY_VOICE.clock === "wall" ? (this.wall() * BLANKS_PER_SECOND) / 1000 : this.now; }
    word(tag, wordKey) {
        if (TEST_ONLY_VOICE.per === "word")
            return this.decide(wordKey ?? tag.key);
        if (!tag.first) {
            return this.current === null || this.current.key !== tag.key ? true : this.current.play;
        }
        const play = this.decide(tag.key);
        this.current = { key: tag.key, play };
        return play;
    }
    decide(key) {
        const t = this.time;
        if (this.mode === "classic")
            return true;
        if (this.mode === "once") {
            if (this.lastAny !== null && t - this.lastAny < this.intervalBlanks)
                return false;
            this.lastAny = t;
            return true;
        }
        const last = this.lastOf.get(key);
        if (last !== undefined && t - last < this.intervalBlanks)
            return false;
        this.lastOf.set(key, t);
        return true;
    }
}
