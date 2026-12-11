import { sha256Hex } from "./sha256.js";
export const TILE_PIXELS = 8;
export const PATTERN_BYTES = 32;
export const PALETTE_LINES = 4;
export const LINE_ENTRIES = 16;
export const PALETTE_ENTRIES = PALETTE_LINES * LINE_ENTRIES;
export const VIEW_ROWS = 29;
export const VIEW_COLS = 41;
export const SCREEN_LINES = 224;
export const SLOT_BITS = 11;
export const SLOT_COUNT = 1 << SLOT_BITS;
export const SLOT_MASK = SLOT_COUNT - 1;
export const VSCROLL_BITS = 10;
export const VSCROLL_MASK = (1 << VSCROLL_BITS) - 1;
export const SCROLL_MASK = VSCROLL_MASK;
export const BLUE_SHIFT = 9;
export const GREEN_SHIFT = 5;
export const RED_SHIFT = 1;
export const CHANNEL_BITS = 3;
const CHANNEL_FIELD = (1 << CHANNEL_BITS) - 1;
export function channelsOf(word) {
    return {
        r: (word >> RED_SHIFT) & CHANNEL_FIELD,
        g: (word >> GREEN_SHIFT) & CHANNEL_FIELD,
        b: (word >> BLUE_SHIFT) & CHANNEL_FIELD,
    };
}
export function wordOf(r, g, b) {
    return (b << BLUE_SHIFT) | (g << GREEN_SHIFT) | (r << RED_SHIFT);
}
export function cleanWord(word) {
    const c = channelsOf(word);
    return wordOf(c.r, c.g, c.b);
}
export const DISPLAY_WIDTH = 320;
export const DISPLAY_HEIGHT = 224;
export const DISPLAY_BACKDROP = 0;
export const SPRITE_X = -128;
export const SPRITE_Y = -128;
export const SPRITE_ATTR = 0;
export function offScreenSprites() {
    return [{ x: SPRITE_X, y: SPRITE_Y, w: 1, h: 1, attr: SPRITE_ATTR }];
}
export class Plane {
    width;
    height;
    cells;
    vscroll = 0;
    lineScroll = null;
    constructor(width, height) {
        this.width = width;
        this.height = height;
        this.cells = new Uint16Array(width * height);
    }
    resize(width, height) {
        this.width = width;
        this.height = height;
        this.cells = new Uint16Array(width * height);
    }
    clear() {
        this.cells.fill(0);
    }
    writeCell(col, row, entry) {
        this.cells[row * this.width + col] = entry & 0xffff;
    }
    cell(col, row) {
        return this.cells[row * this.width + col];
    }
    setVScroll(pixels) {
        this.vscroll = pixels & VSCROLL_MASK;
    }
    setLineScroll(values) {
        if (values.length !== SCREEN_LINES)
            throw new Error(`line scroll table has ${values.length} entries, expected ${SCREEN_LINES}`);
        const t = new Uint16Array(SCREEN_LINES);
        for (let i = 0; i < SCREEN_LINES; i++)
            t[i] = values[i] & SCROLL_MASK;
        this.lineScroll = t;
    }
    clearLineScroll() {
        this.lineScroll = null;
    }
    get fullForm() {
        return this.lineScroll !== null;
    }
    get oy() {
        return (this.vscroll >> 3) % this.height;
    }
    get fy() {
        return this.vscroll & (TILE_PIXELS - 1);
    }
}
export class VideoModel {
    planeWidth;
    planeRows;
    cram = new Uint16Array(PALETTE_ENTRIES);
    planeA;
    planeB;
    patterns = new Uint8Array(SLOT_COUNT * PATTERN_BYTES);
    sprites = offScreenSprites();
    displayEnabled = true;
    hashDirty = true;
    hashCache = "";
    constructor(planeWidth, planeRows) {
        this.planeWidth = planeWidth;
        this.planeRows = planeRows;
        this.planeA = new Plane(planeWidth, planeRows);
        this.planeB = new Plane(planeWidth, planeRows);
    }
    powerOn() {
        this.cram.fill(0);
        this.planeA = new Plane(this.planeWidth, this.planeRows);
        this.planeB = new Plane(this.planeWidth, this.planeRows);
        this.patterns.fill(0);
        this.sprites = offScreenSprites();
        this.displayEnabled = true;
        this.hashDirty = true;
    }
    setColour(index, word) {
        this.cram[index] = cleanWord(word);
    }
    setLine(line, words) {
        for (let e = 0; e < LINE_ENTRIES; e++)
            this.setColour(line * LINE_ENTRIES + e, words[e] ?? 0);
    }
    clearPalette() {
        this.cram.fill(0);
    }
    resizePlanes(width, height) {
        this.planeA.resize(width, height);
        this.planeB.resize(width, height);
        this.hashDirty = true;
    }
    writeCellA(col, row, entry) {
        this.planeA.writeCell(col, row, entry);
        this.hashDirty = true;
    }
    writeCellB(col, row, entry) {
        this.planeB.writeCell(col, row, entry);
        this.hashDirty = true;
    }
    setVScrollA(pixels) {
        this.planeA.setVScroll(pixels);
        this.hashDirty = true;
    }
    setVScrollB(pixels) {
        this.planeB.setVScroll(pixels);
        this.hashDirty = true;
    }
    setLineScroll(a, b) {
        this.planeA.setLineScroll(a);
        this.planeB.setLineScroll(b);
        this.hashDirty = true;
    }
    clearPlaneA() {
        this.planeA.clear();
        this.hashDirty = true;
    }
    clearPlanes() {
        this.planeA.clear();
        this.planeB.clear();
        this.hashDirty = true;
    }
    setSprites(list) {
        this.sprites = list.length ? list.map((s) => ({ ...s })) : offScreenSprites();
        this.hashDirty = true;
    }
    clearPatterns() {
        this.patterns.fill(0);
        this.hashDirty = true;
    }
    load(firstSlot, block) {
        if (firstSlot + block.count > SLOT_COUNT)
            throw new Error(`tile block ${block.name}: slots ${firstSlot}..${firstSlot + block.count - 1} beyond the store`);
        this.patterns.set(block.patterns.subarray(0, block.count * PATTERN_BYTES), firstSlot * PATTERN_BYTES);
        this.hashDirty = true;
    }
    pattern(slot) {
        return this.patterns.subarray(slot * PATTERN_BYTES, (slot + 1) * PATTERN_BYTES);
    }
    view(plane) {
        const ox = 0;
        const oy = plane.oy;
        const cells = [];
        for (let r = 0; r < VIEW_ROWS; r++) {
            const y = (oy + r) % plane.height;
            const row = new Array(VIEW_COLS);
            for (let c = 0; c < VIEW_COLS; c++)
                row[c] = plane.cells[y * plane.width + ((ox + c) % plane.width)];
            cells.push(row);
        }
        return { ox, oy, fx: 0, fy: plane.fy, cells };
    }
    full(plane) {
        if (!plane.lineScroll)
            throw new Error("the plane has no per-line scroll table");
        const cells = [];
        for (let r = 0; r < plane.height; r++)
            cells.push(Array.from(plane.cells.subarray(r * plane.width, (r + 1) * plane.width)));
        return { w: plane.width, h: plane.height, hscroll: Array.from(plane.lineScroll), vscroll: plane.vscroll, cells };
    }
    planeState(plane) {
        return plane.fullForm ? this.full(plane) : this.view(plane);
    }
    computeHash(a, b, sprites) {
        if (!this.hashDirty)
            return this.hashCache;
        const used = new Uint8Array(SLOT_COUNT);
        for (const v of [a, b])
            for (const row of v.cells)
                for (const e of row)
                    used[e & SLOT_MASK] = 1;
        for (const s of sprites)
            for (let i = 0; i < s.w * s.h; i++)
                used[((s.attr & SLOT_MASK) + i) & SLOT_MASK] = 1;
        let n = 0;
        for (let s = 0; s < SLOT_COUNT; s++)
            n += used[s];
        const bytes = new Uint8Array(n * PATTERN_BYTES);
        let at = 0;
        for (let s = 0; s < SLOT_COUNT; s++) {
            if (!used[s])
                continue;
            bytes.set(this.pattern(s), at);
            at += PATTERN_BYTES;
        }
        this.hashCache = sha256Hex(bytes);
        this.hashDirty = false;
        return this.hashCache;
    }
    state() {
        const a = this.planeState(this.planeA);
        const b = this.planeState(this.planeB);
        const sprites = this.sprites.map((s) => ({ ...s }));
        return {
            display: { enabled: this.displayEnabled, width: DISPLAY_WIDTH, height: DISPLAY_HEIGHT, backdrop: DISPLAY_BACKDROP },
            cram: Array.from(this.cram),
            a,
            b,
            sprites,
            patterns_sha256: this.computeHash(a, b, sprites),
        };
    }
}
