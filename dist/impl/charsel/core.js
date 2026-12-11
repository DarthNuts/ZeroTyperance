import { composeVdp } from "../rend/app/vdp_compose.js";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH, LINE_ENTRIES, PALETTE_ENTRIES, PATTERN_BYTES, VideoModel, channelsOf, wordOf, } from "../boot/model.js";
const SPRITE_OFFSET = 128;
const CHIP_SPRITES_PER_LINE = 20;
const CHIP_SPRITE_PIXELS_PER_LINE = 320;
const WORD_MASK = 0xffff;
export class CharselCore {
    assets;
    C;
    driver;
    model;
    f = -1;
    c = 0;
    alive = [];
    p = 0;
    s = 0;
    q = 0;
    w = new Array(PALETTE_ENTRIES).fill(0);
    slideLeft = 0;
    slideDir = 0;
    exitFrame = -1;
    exitCharacter = null;
    done = false;
    spriteWords = [];
    static unsavedFields = ["composed"];
    composed = null;
    constructor(assets, C, driver = null) {
        this.assets = assets;
        this.C = C;
        this.driver = driver;
        this.model = new VideoModel(this.planeCells(), this.planeCells());
    }
    planeCells() {
        return this.C["LAYOUT.ROW_BYTES"] / 2;
    }
    reset(cursor, alive, prevPad = 0) {
        this.f = -1;
        this.c = cursor;
        this.alive = [...alive];
        this.p = 0;
        this.s = 0;
        this.q = prevPad & 0xff;
        this.slideLeft = 0;
        this.slideDir = 0;
        this.exitFrame = -1;
        this.exitCharacter = null;
        this.done = false;
        this.composed = null;
        this.spriteWords = [];
        this.model.powerOn();
    }
    get frame() {
        return this.f;
    }
    get cursor() {
        return this.c;
    }
    get exit() {
        return this.exitCharacter === null ? null : { character: this.exitCharacter };
    }
    get finished() {
        return this.done;
    }
    get cram() {
        return Array.from(this.model.cram);
    }
    get display() {
        return this.model.displayEnabled ? 1 : 0;
    }
    tick(pad, events) {
        if (this.done)
            return this.model.state();
        const C = this.C;
        this.f += 1;
        const f = this.f;
        this.composed = null;
        if (f === 0)
            this.setUp();
        const fadeInEnd = C["FADE.SETUP_FRAMES"] + C["FADE.STEPS_WRITTEN"] * C["FADE.STEP_FRAMES"];
        if (this.exitFrame >= 0) {
            this.fadeOut(f - this.exitFrame);
        }
        else if (this.slideLeft > 0) {
            this.slideStep();
        }
        else if (f > fadeInEnd) {
            this.pass(pad, events);
        }
        if (f >= C["FADE.SETUP_FRAMES"] && f < fadeInEnd)
            this.fadeIn(f);
        return this.model.state();
    }
    indices() {
        if (this.composed)
            return this.composed;
        const m = this.model;
        const vs = this.s & this.C["SPRITE.Y_MASK"];
        const tile = (slot) => m.pattern(slot);
        const plane = (cells) => ({
            cols: this.planeCells(), rows: this.planeCells(), words: cells, hscroll: 0, vscroll: vs, tile,
        });
        const sprites = this.spriteWords.map((e) => ({
            xWord: e.x, yWord: e.y, wCells: e.w, hCells: e.h, attr: e.attr, tile,
        }));
        this.composed = composeVdp({
            width: DISPLAY_WIDTH,
            height: DISPLAY_HEIGHT,
            planeA: plane(m.planeA.cells),
            planeB: plane(m.planeB.cells),
            overlayB: null,
            sprites,
            maxSpritesPerLine: CHIP_SPRITES_PER_LINE,
            maxSpritePixelsPerLine: CHIP_SPRITE_PIXELS_PER_LINE,
        });
        return this.composed;
    }
    setUp() {
        const a = this.assets;
        const m = this.model;
        m.powerOn();
        const card0 = a.cards[0];
        this.w = new Array(PALETTE_ENTRIES).fill(0);
        for (let line = 0; line < card0.paletteLines.length; line++) {
            for (let e = 0; e < LINE_ENTRIES; e++) {
                const ch = channelsOf(card0.paletteLines[line][e] ?? 0);
                this.w[line * LINE_ENTRIES + e] = wordOf(ch.r, ch.g, ch.b);
            }
        }
        for (const card of a.cards)
            m.load(card.firstSlot, card.tiles);
        m.load(a.fontSlot, a.font.tiles);
        m.load(a.bankSlot, a.bank);
        for (const list of a.tileLists) {
            for (let i = 0; i < list.entries.length; i++) {
                const t = list.entries[i];
                const one = {
                    name: a.pool.name,
                    count: 1,
                    patterns: a.pool.patterns.subarray(t * PATTERN_BYTES, (t + 1) * PATTERN_BYTES),
                };
                m.load(list.firstSlot + i, one);
            }
        }
        m.load(a.tileSlot, a.tile);
        this.p = 0;
        this.s = 0;
        this.writeSprites();
        const pageRows = this.C["LAYOUT.PAGE_ROWS"];
        this.drawText(a.separator, this.C["TEXT.SEPARATOR.ROW"], this.C["TEXT.SEPARATOR.COL"]);
        this.drawText(a.separator, this.C["TEXT.SEPARATOR.ROW"] + pageRows, this.C["TEXT.SEPARATOR.COL"]);
        this.drawCard(this.c, 0);
        if (this.alive[this.c] !== this.C["ALIVE.ENTRY_OK"])
            this.drawOverlay(0);
        const rec = a.dossiers[this.c];
        let end = this.C["TEXT.NAME_ROW.ENTRY_OFFSET"];
        while (end < rec.length && rec[end] !== 0)
            end++;
        this.drawText(bytesToString(rec, this.C["TEXT.NAME_ROW.ENTRY_OFFSET"], end), this.C["TEXT.NAME_ROW.ROW"], this.C["TEXT.NAME_ROW.COL"]);
    }
    drawText(str, row, col) {
        const a = this.assets;
        const lower = this.C["TEXT.LOWER_ROW"];
        for (let i = 0; i < str.length; i++) {
            const g = a.font.glyphs.get(str[i]);
            const up = g?.upper ?? null;
            const lo = g?.lower ?? null;
            this.model.writeCellB(col + i, row, up === null ? 0 : a.fontFlags + a.fontSlot + up);
            this.model.writeCellB(col + i, row + lower, lo === null ? 0 : a.fontFlags + a.fontSlot + lo);
        }
    }
    drawCard(k, p) {
        const C = this.C;
        const card = this.assets.cards[k];
        const shift = p * C["LAYOUT.PAGE_ROWS"];
        for (let r = 0; r < card.rows; r++) {
            for (let cc = 0; cc < card.cols; cc++) {
                this.model.writeCellB(card.origin[1] + cc, card.origin[0] + r + shift, card.entries[r * card.cols + cc]);
            }
        }
        const rec = this.assets.dossiers[k];
        const lines = [];
        let start = 0;
        for (let i = 0; i < rec.length; i++) {
            if (rec[i] === 0) {
                lines.push(bytesToString(rec, start, i));
                start = i + 1;
            }
        }
        for (let i = 0; i < C["TEXT.INFO.LINES"]; i++) {
            this.drawText(lines[i] ?? "", C["TEXT.INFO.ROW"] + shift + i * C["TEXT.LINE_STEP_ROWS"], C["TEXT.INFO.COL"]);
        }
        for (let i = 0; i < C["TEXT.BIO.LINES"]; i++) {
            this.drawText(lines[C["TEXT.INFO.LINES"] + i] ?? "", C["TEXT.BIO.ROW"] + shift + i * C["TEXT.LINE_STEP_ROWS"], C["TEXT.BIO.COL"]);
        }
    }
    drawOverlay(p) {
        const ov = this.assets.overlay;
        const shift = p * this.C["LAYOUT.OVERLAY_PAGE_ROWS"];
        for (let r = 0; r < ov.rows; r++) {
            for (let cc = 0; cc < ov.cols; cc++)
                this.model.writeCellA(cc, r + shift, ov.entries[r * ov.cols + cc]);
        }
    }
    writeSprites() {
        const C = this.C;
        const mask = C["SPRITE.Y_MASK"];
        this.spriteWords = C["SPRITE.ENTRIES"].map((e) => ({
            x: e.x,
            y: (e.y_base + (C["SPRITE.Y_SCROLL_BASE"] - (this.s & mask))) & mask,
            w: e.width_cells,
            h: e.height_cells,
            attr: e.attr,
        }));
        const list = this.spriteWords.map((e) => ({
            x: e.x - SPRITE_OFFSET, y: e.y - SPRITE_OFFSET, w: e.w, h: e.h, attr: e.attr,
        }));
        this.model.setSprites(list);
    }
    setPalette(level) {
        for (let i = 0; i < PALETTE_ENTRIES; i++) {
            const t = channelsOf(this.w[i]);
            this.model.setColour(i, wordOf(level(t.r, i), level(t.g, i), level(t.b, i)));
        }
    }
    fadeIn(f) {
        const C = this.C;
        const j = Math.floor((f - C["FADE.SETUP_FRAMES"]) / C["FADE.STEP_FRAMES"]) + 1;
        this.setPalette((t) => Math.min(t, j));
    }
    fadeOut(d) {
        const C = this.C;
        const step = C["FADE.STEP_FRAMES"];
        if (d < step) {
            for (let i = 0; i < LINE_ENTRIES; i++) {
                const t = channelsOf(this.w[i]);
                this.model.setColour(i, wordOf(t.r, t.g, t.b));
            }
            return;
        }
        const j = Math.floor(d / step);
        if (j <= C["FADE.STEPS_WRITTEN"]) {
            this.setPalette((t) => Math.max(0, t - j));
            return;
        }
        this.model.clearPalette();
        this.done = true;
    }
    request(events, request) {
        events.emit({ type: "Audio.Request", request });
        if (this.driver)
            this.driver(events, request);
    }
    pass(pad, events) {
        const C = this.C;
        const fresh = pad & ~this.q & 0xff;
        this.q = pad & 0xff;
        if ((fresh >> C["PAD.UP"]) & 1) {
            this.request(events, C["SOUND.MOVE"]);
            this.c += 1;
            if (this.c >= C["CURSOR.COUNT"])
                this.c = C["CURSOR.UP_WRAP_TO"];
            this.cardChange(1);
        }
        else if ((fresh >> C["PAD.DOWN"]) & 1) {
            this.request(events, C["SOUND.MOVE"]);
            this.c -= 1;
            if (this.c < 0)
                this.c = C["CURSOR.DOWN_WRAP_TO"];
            this.cardChange(-1);
        }
        else if (C["PAD.CONFIRM_BITS"].some((b) => (fresh >> b) & 1)) {
            if (this.alive[this.c] === C["ALIVE.ENTRY_OK"]) {
                this.request(events, C["SOUND.CONFIRM"]);
                events.emit({ type: "Flow.Exit", to: "level", character: this.c });
                this.exitFrame = this.f;
                this.exitCharacter = this.c;
                this.fadeOut(0);
            }
            else {
                this.request(events, C["SOUND.DEAD"]);
            }
        }
    }
    cardChange(d) {
        this.p = 1 - this.p;
        this.drawCard(this.c, this.p);
        if (this.alive[this.c] !== this.C["ALIVE.ENTRY_OK"])
            this.drawOverlay(this.p);
        this.slideLeft = this.C["SCROLL.FRAMES"];
        this.slideDir = d;
    }
    slideStep() {
        const C = this.C;
        this.s = (this.s + this.slideDir * C["SCROLL.STEP"]) & C["SCROLL.MASK"] & WORD_MASK;
        const v = this.s & C["SPRITE.Y_MASK"];
        this.model.setVScrollA(v);
        this.model.setVScrollB(v);
        this.writeSprites();
        this.slideLeft -= 1;
        if (this.slideLeft === 0) {
            const rows = C["LAYOUT.OVERLAY_PAGE_ROWS"];
            const cols = this.planeCells();
            const first = (1 - this.p) * rows;
            for (let r = first; r < first + rows; r++) {
                for (let cc = 0; cc < cols; cc++)
                    this.model.writeCellA(cc, r, 0);
            }
        }
    }
}
function bytesToString(b, from, to) {
    let out = "";
    for (let i = from; i < to; i++)
        out += String.fromCharCode(b[i]);
    return out;
}
