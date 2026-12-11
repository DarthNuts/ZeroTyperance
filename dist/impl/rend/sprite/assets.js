import { base64ToBytes, bytesToBase64 } from "../assets.js";
export const SPRITE_ASSETS_DOC_FORMAT = "zt-sprite-assets/1";
export const ITEMS_FORMAT_PREFIX = "ztassets-items";
export const SPRITES_FORMAT_PREFIX = "ztassets-sprites";
export const PALETTES_FORMAT = "ztassets-palettes/1";
const LUT_KIND_BILLBOARD = "billboard";
const MIRRORED_SUFFIX = "_mirrored";
const REASON_COMPOSITE = "composite";
const DEFAULT_ORDER = ["height", "width"];
function isInt(v) {
    return typeof v === "number" && Number.isInteger(v);
}
function isRec(v) {
    return !!v && typeof v === "object" && !Array.isArray(v);
}
function isStr(v) {
    return typeof v === "string" && v.length > 0;
}
function isByteList(v, n) {
    return Array.isArray(v) && v.length === n && v.every((b) => isInt(b) && b >= 0 && b <= 255);
}
function parseHex(v, what) {
    if (typeof v !== "string" || !/^0x[0-9A-Fa-f]+$/.test(v))
        throw new Error(`${what}: ${JSON.stringify(v)} is not a hex string`);
    return parseInt(v, 16);
}
function cutArt(what, img, px0, py0, SC) {
    const rows = SC.ART_ROWS;
    const cols = SC.ART_COLUMNS;
    if (px0 + cols * 2 > img.width || py0 + rows > img.height)
        throw new Error(`${what}: the cell at (${px0}, ${py0}) lies outside the ${img.width} x ${img.height} picture`);
    const out = new Uint8Array(cols * rows);
    for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
            const left = img.pixels[(py0 + r) * img.width + px0 + 2 * c];
            const right = img.pixels[(py0 + r) * img.width + px0 + 2 * c + 1];
            if (left > 15 || right > 15)
                throw new Error(`${what}: a pixel above 15 at row ${r}`);
            out[c * rows + r] = (left << 4) | right;
        }
    }
    return out;
}
function itemArtOf(slot, img, SC) {
    if (img.width !== SC.ART_COLUMNS * 2 || img.height !== SC.ART_ROWS)
        throw new Error(`items/art_${slot}: ${img.width} x ${img.height} pixels, expected ${SC.ART_COLUMNS * 2} x ${SC.ART_ROWS}`);
    return cutArt(`items/art_${slot}`, img, 0, 0, SC);
}
function geometryOf(g, what) {
    if (!isRec(g) || !isStr(g.height) || !isStr(g.width) || !isStr(g.top) || !isStr(g.left))
        throw new Error(`${what}: a geometry without height, width, top and left strings`);
    let order = DEFAULT_ORDER;
    if (g.order !== undefined) {
        if (!Array.isArray(g.order) || g.order.length !== 2 || !g.order.every((o) => o === "height" || o === "width") || g.order[0] === g.order[1]) {
            throw new Error(`${what}: order is not a permutation of height and width`);
        }
        order = g.order;
    }
    return { height: g.height, width: g.width, top: g.top, left: g.left, order: [...order] };
}
function checkDocFormat(d, file, prefix) {
    if (!isRec(d))
        throw new Error(`${file}: not an object`);
    if (typeof d.format !== "string" || !d.format.startsWith(prefix))
        throw new Error(`${file}: format ${String(d.format)}, expected ${prefix}...`);
    return d;
}
function frameOf(f, what) {
    if (!isRec(f) || !isRec(f.cells) || !isInt(f.cells.w) || !isInt(f.cells.h))
        throw new Error(`${what}: a frame without cells {w, h}`);
    const cols = f.cells.w;
    const rows = f.cells.h;
    if (cols < 1 || rows < 1)
        throw new Error(`${what}: frame of ${cols} x ${rows} cells`);
    const n = cols * rows;
    if (!Array.isArray(f.cell_slots) || f.cell_slots.length !== n || !f.cell_slots.every((s) => isInt(s) && s >= 0))
        throw new Error(`${what}: cell_slots is not ${n} slot numbers`);
    if (!Array.isArray(f.cell_flip) || f.cell_flip.length !== n || !f.cell_flip.every(isInt))
        throw new Error(`${what}: cell_flip is not ${n} integers`);
    for (const k of ["w_num", "h_num", "xmode", "ymode"])
        if (!isInt(f[k]))
            throw new Error(`${what}: ${k} is not an integer`);
    return {
        cols,
        rows,
        slots: [...f.cell_slots],
        flips: [...f.cell_flip],
        w_num: f.w_num,
        h_num: f.h_num,
        xmode: f.xmode,
        ymode: f.ymode,
    };
}
function bankDocOf(src, SC) {
    const what = `sprites/${src.name}.json`;
    const d = checkDocFormat(src.doc, what, SPRITES_FORMAT_PREFIX);
    if (d.name !== src.name)
        throw new Error(`${what}: name ${String(d.name)}, expected ${src.name}`);
    const romOffset = parseHex(d.bank_rom_offset, `${what} bank_rom_offset`);
    if (!isRec(d.cell_pool) || !isInt(d.cell_pool.slots) || d.cell_pool.slots < 0)
        throw new Error(`${what}: no cell_pool.slots`);
    const slots = d.cell_pool.slots;
    const perRow = isInt(d.cell_pool.columns) ? d.cell_pool.columns : SC.ART_COLUMNS;
    if (perRow !== SC.ART_COLUMNS)
        throw new Error(`${what}: cell_pool.columns ${perRow}, expected ${SC.ART_COLUMNS}`);
    const cellPx = SC.ART_COLUMNS * 2;
    if (src.pool.width !== perRow * cellPx)
        throw new Error(`${what}: pool picture is ${src.pool.width} pixels wide, expected ${perRow * cellPx}`);
    if (src.pool.height < Math.ceil(slots / perRow) * SC.ART_ROWS)
        throw new Error(`${what}: pool picture is ${src.pool.height} pixels high, too small for ${slots} slots`);
    const pool = new Uint8Array(slots * SC.ART_COLUMNS * SC.ART_ROWS);
    for (let s = 0; s < slots; s++) {
        pool.set(cutArt(`${what} pool slot ${s}`, src.pool, (s % perRow) * cellPx, Math.floor(s / perRow) * SC.ART_ROWS, SC), s * SC.ART_COLUMNS * SC.ART_ROWS);
    }
    if (!Array.isArray(d.states))
        throw new Error(`${what}: no states`);
    const states = d.states.map((st, si) => {
        if (!isRec(st) || !isInt(st.view_mode) || !Array.isArray(st.views))
            throw new Error(`${what}: state ${si} has no view_mode and views`);
        if (st.index !== undefined && st.index !== si)
            throw new Error(`${what}: state at position ${si} has index ${String(st.index)}`);
        const views = st.views.map((v, vi) => {
            if (!isRec(v) || !isInt(v.direction) || !isInt(v.frame_count_word) || !Array.isArray(v.frames))
                throw new Error(`${what}: state ${si} view ${vi} has no direction, frame_count_word and frames`);
            const frames = v.frames.map((f, fi) => frameOf(f, `${what}: state ${si} view ${vi} frame ${fi}`));
            for (const f of frames)
                for (const s of f.slots)
                    if (s >= slots)
                        throw new Error(`${what}: state ${si} view ${vi} refers to pool slot ${s} of ${slots}`);
            return { direction: v.direction, K: v.frame_count_word, frames };
        });
        return { view_mode: st.view_mode, views };
    });
    return { doc: { name: src.name, states, slots, pool_b64: bytesToBase64(pool) }, romOffset };
}
export function spriteAssetsFrom(src, SC) {
    const items = checkDocFormat(src.itemsDoc, "items.json", ITEMS_FORMAT_PREFIX);
    if (!Array.isArray(items.items) || !Array.isArray(items.unmapped))
        throw new Error("items.json: no items[] and unmapped[]");
    const itemArtsB64 = {};
    src.itemArts.forEach((img, slot) => {
        if (img)
            itemArtsB64[String(slot)] = bytesToBase64(itemArtOf(slot, img, SC));
    });
    const itemDocs = items.items.map((it) => {
        if (!isRec(it) || !isInt(it.class) || !Array.isArray(it.arts) || it.arts.length < 1)
            throw new Error("items.json: an item without class and arts");
        const what = `items.json class ${it.class}`;
        const arts = it.arts.map((a) => {
            if (!isRec(a) || !isInt(a.slot) || a.slot < 0 || !isStr(a.role))
                throw new Error(`${what}: an art without slot and role`);
            if (itemArtsB64[String(a.slot)] === undefined)
                throw new Error(`${what}: art slot ${a.slot} has no picture (items/art_${String(a.slot).padStart(2, "0")}.png)`);
            return { slot: a.slot, role: a.role };
        });
        let geometries;
        if (Array.isArray(it.geometries)) {
            if (it.geometries.length !== arts.length)
                throw new Error(`${what}: ${it.geometries.length} geometries for ${arts.length} arts`);
            geometries = it.geometries.map((g) => geometryOf(g, what));
        }
        else {
            const g = geometryOf(it.geometry, what);
            geometries = arts.map(() => g);
        }
        return { cls: it.class, arts, geometries };
    });
    const idx = checkDocFormat(src.spritesIndex, "sprites/index.json", SPRITES_FORMAT_PREFIX);
    if (!Array.isArray(idx.banks))
        throw new Error("sprites/index.json: no banks[]");
    const bankDocs = [];
    const bankByOffset = new Map();
    for (const b of idx.banks) {
        if (!isRec(b) || !isStr(b.name))
            throw new Error("sprites/index.json: a bank without a name");
        const name = b.name;
        const bs = src.banks.find((x) => x.name === name);
        if (!bs)
            throw new Error(`sprites/index.json: bank ${name} has no decoded source`);
        const { doc, romOffset } = bankDocOf(bs, SC);
        if (parseHex(b.bank_rom_offset, `sprites/index.json bank ${name}`) !== romOffset)
            throw new Error(`bank ${name}: bank_rom_offset differs between index.json and the bank file`);
        if (bankByOffset.has(romOffset))
            throw new Error(`sprites/index.json: two banks at ${b.bank_rom_offset}`);
        bankByOffset.set(romOffset, name);
        bankDocs.push(doc);
    }
    const composites = [];
    const drawsNothing = [];
    for (const u of items.unmapped) {
        if (!isRec(u) || !isInt(u.class))
            throw new Error("items.json: an unmapped entry without class");
        if (u.reason !== REASON_COMPOSITE) {
            drawsNothing.push(u.class);
            continue;
        }
        const what = `items.json composite class ${u.class}`;
        const bank = bankByOffset.get(parseHex(u.descriptor_rom_offset, `${what} descriptor_rom_offset`));
        if (bank === undefined)
            throw new Error(`${what}: no bank at ${String(u.descriptor_rom_offset)}`);
        if (!isInt(u.first_index) || u.first_index < 0)
            throw new Error(`${what}: first_index is not a state index`);
        const random = !isInt(u.variant);
        composites.push({ cls: u.class, bank, state: u.first_index, frame: random ? 0 : u.variant, random });
    }
    const lutDoc = isRec(src.animLutDoc) ? src.animLutDoc : null;
    if (!lutDoc || !Array.isArray(lutDoc.values) || lutDoc.values.length < 1 || !lutDoc.values.every((r) => Array.isArray(r) && r.every(isInt)))
        throw new Error("anim_lut.json: no values (rows of frame numbers)");
    const animLut = lutDoc.values.map((r) => [...r]);
    const pal = checkDocFormat(src.palettesDoc, "palettes.json", PALETTES_FORMAT);
    if (pal.format !== PALETTES_FORMAT)
        throw new Error(`palettes.json: format ${String(pal.format)}, expected ${PALETTES_FORMAT}`);
    if (!Array.isArray(pal.shade_luts))
        throw new Error("palettes.json: no shade_luts");
    const tablesB64 = {};
    for (const l of pal.shade_luts) {
        if (!isRec(l) || l.kind !== LUT_KIND_BILLBOARD)
            continue;
        if (!isStr(l.name) || !isByteList(l.map, 256))
            throw new Error("palettes.json: a billboard shade LUT without a name or a 256-byte map");
        tablesB64[l.name] = bytesToBase64(Uint8Array.from(l.map));
    }
    const bs = pal.billboard_shading;
    if (!isRec(bs) || !Array.isArray(bs.arrays))
        throw new Error("palettes.json: no billboard_shading.arrays");
    const arrays = {};
    for (const a of bs.arrays) {
        if (!isRec(a) || !isStr(a.name) || !Array.isArray(a.entries))
            throw new Error("palettes.json: a billboard shading array without name and entries");
        const entries = new Array(a.entries.length);
        for (const e of a.entries) {
            if (!isRec(e) || !isInt(e.index) || e.index < 0 || e.index >= entries.length || !isStr(e.lut))
                throw new Error(`palettes.json: array ${a.name}: an entry without index and lut`);
            if (tablesB64[e.lut] === undefined)
                throw new Error(`palettes.json: array ${a.name} names the unknown table ${e.lut}`);
            entries[e.index] = e.lut;
        }
        if (entries.some((e) => e === undefined))
            throw new Error(`palettes.json: array ${a.name} has a gap in its indices`);
        arrays[a.name] = entries;
    }
    if (!Array.isArray(pal.render_modes))
        throw new Error("palettes.json: no render_modes");
    const modeArrays = {};
    for (const m of pal.render_modes) {
        if (!isRec(m) || !isInt(m.mode))
            throw new Error("palettes.json: a render mode without a number");
        if (m.billboard_array === undefined)
            continue;
        if (!isStr(m.billboard_array) || !arrays[m.billboard_array])
            throw new Error(`palettes.json: render mode ${m.mode} names the unknown array ${String(m.billboard_array)}`);
        modeArrays[String(m.mode)] = m.billboard_array;
    }
    const nv = pal.night_vision_render;
    if (!isRec(nv) || !isStr(nv.billboard_array))
        throw new Error("palettes.json: no night_vision_render.billboard_array; run the extractor again: py -3 -m tools.ztassets palettes <image> --out ztassets_out");
    if (!arrays[nv.billboard_array])
        throw new Error(`palettes.json: night_vision_render names the unknown array ${nv.billboard_array}`);
    const doc = {
        format: SPRITE_ASSETS_DOC_FORMAT,
        item_arts_b64: itemArtsB64,
        items: itemDocs,
        composites,
        draws_nothing: drawsNothing,
        banks: bankDocs,
        anim_lut: animLut,
        shade_tables_b64: tablesB64,
        shade_arrays: arrays,
        mode_arrays: modeArrays,
        night_array: nv.billboard_array,
    };
    const built = buildAssets(doc, SC);
    const randoms = new Set(composites.filter((c) => c.random).map((c) => c.cls));
    return Object.freeze({ ...built, compositeIsRandom: (cls) => randoms.has(cls), doc });
}
export function spriteAssetsFromDoc(doc, SC) {
    const built = buildAssets(doc, SC);
    const randoms = new Set((doc.composites ?? []).filter((c) => c.random).map((c) => c.cls));
    return Object.freeze({ ...built, compositeIsRandom: (cls) => randoms.has(cls) });
}
function need(v, member) {
    if (v === undefined)
        throw new Error(`sprite assets: the document has no ${member}`);
    return v;
}
function buildAssets(doc, SC) {
    if (doc.format !== SPRITE_ASSETS_DOC_FORMAT)
        throw new Error(`sprite assets: format ${String(doc.format)}, expected ${SPRITE_ASSETS_DOC_FORMAT}`);
    const artSize = SC.ART_COLUMNS * SC.ART_ROWS;
    const itemArts = new Map();
    for (const [k, v] of Object.entries(need(doc.item_arts_b64, "item_arts_b64"))) {
        const b = base64ToBytes(v);
        if (b.length !== artSize)
            throw new Error(`sprite assets: item art ${k} has ${b.length} bytes, expected ${artSize}`);
        itemArts.set(Number(k), b);
    }
    const items = new Map();
    for (const it of need(doc.items, "items")) {
        const arts = it.arts.map((a) => ({ slot: a.slot, role: a.role }));
        const geometries = it.geometries.map((g) => ({ height: g.height, width: g.width, top: g.top, left: g.left, order: [...g.order] }));
        items.set(it.cls, { cls: it.cls, arts, geometries });
    }
    const composites = new Map();
    for (const c of need(doc.composites, "composites"))
        composites.set(c.cls, { cls: c.cls, bank: c.bank, state: c.state, frame: c.frame });
    const nothing = new Set(need(doc.draws_nothing, "draws_nothing"));
    const banks = new Map();
    const pools = [];
    for (const bd of need(doc.banks, "banks")) {
        const pool = base64ToBytes(bd.pool_b64);
        if (pool.length !== bd.slots * artSize)
            throw new Error(`sprite assets: bank ${bd.name} has ${pool.length} pool bytes for ${bd.slots} slots`);
        const states = bd.states.map((st) => ({
            viewMode: st.view_mode,
            views: st.views.map((v) => ({
                direction: v.direction,
                K: v.K,
                frames: v.frames.map((f) => ({ cols: f.cols, rows: f.rows, slots: [...f.slots], flips: [...f.flips], wNum: f.w_num, hNum: f.h_num, xmode: f.xmode, ymode: f.ymode })),
            })),
        }));
        const slots = bd.slots;
        pools.push({ name: bd.name, pool });
        banks.set(bd.name, {
            name: bd.name,
            states,
            cellArt: (slot) => (Number.isInteger(slot) && slot >= 0 && slot < slots ? pool.subarray(slot * artSize, (slot + 1) * artSize + 1) : null),
        });
    }
    const tables = new Map();
    for (const [k, v] of Object.entries(need(doc.shade_tables_b64, "shade_tables_b64"))) {
        const b = base64ToBytes(v);
        if (b.length !== 256)
            throw new Error(`sprite assets: shade table ${k} has ${b.length} bytes`);
        tables.set(k, b);
    }
    const arrays = need(doc.shade_arrays, "shade_arrays");
    const modeArrays = need(doc.mode_arrays, "mode_arrays");
    const animLut = need(doc.anim_lut, "anim_lut").map((r) => Object.freeze([...r]));
    const nightArray = doc.night_array ?? null;
    if (nightArray !== null && !arrays[nightArray])
        throw new Error(`sprite assets: night_array names the unknown array ${nightArray}`);
    const itemSlotOf = new Map();
    for (const [slot, a] of itemArts)
        itemSlotOf.set(a, slot);
    const artId = (art) => {
        const it = itemSlotOf.get(art);
        if (it !== undefined)
            return { bank: null, slot: it };
        for (const p of pools) {
            if (art.buffer === p.pool.buffer && art.byteOffset >= p.pool.byteOffset && art.byteOffset < p.pool.byteOffset + p.pool.byteLength)
                return { bank: p.name, slot: (art.byteOffset - p.pool.byteOffset) / artSize };
        }
        return null;
    };
    return {
        nightArray,
        artId,
        itemArt: (slot) => itemArts.get(slot) ?? null,
        item: (cls) => items.get(cls) ?? null,
        composite: (cls) => composites.get(cls) ?? null,
        drawsNothing: (cls) => nothing.has(cls),
        bank: (name) => banks.get(name) ?? null,
        animLut: Object.freeze(animLut),
        shadeTable: (name, mirrored) => tables.get(mirrored ? name + MIRRORED_SUFFIX : name) ?? null,
        shadeArray: (name) => arrays[name] ?? null,
        arrayOfMode: (mode) => modeArrays[String(mode)] ?? null,
    };
}
