import { artOf, billboardOrder, billboardRects, ownShade, shadeHdOf, shadeOf } from "./billboard.js";
export const OWN_LINE_BASE = 2;
export const BB_INSTANCE_FLOATS = 12;
const TABLE_BYTES = 256;
export function billboardDepth(F, near, far) {
    return (far + near - (2 * far * near) / F) / (far - near);
}
export class ArtAtlas {
    SC;
    keys = new Map();
    arts = [];
    version = 0;
    constructor(SC) {
        this.SC = SC;
    }
    indexOf(bank, slot, art) {
        const key = `${bank ?? ""}:${slot}`;
        let i = this.keys.get(key);
        if (i === undefined) {
            i = this.arts.length;
            this.keys.set(key, i);
            this.arts.push(art);
            this.version++;
        }
        return i;
    }
    pack() {
        const W = this.SC.ART_COLUMNS;
        const H = this.SC.ART_ROWS;
        const n = Math.max(1, this.arts.length);
        const data = new Uint8Array(W * H * n);
        this.arts.forEach((art, k) => {
            for (let c = 0; c < W; c++)
                for (let y = 0; y < H; y++)
                    data[(k * H + y) * W + c] = art[c * H + y] ?? 0;
        });
        return { width: W, height: H * n, data };
    }
}
export class TableSet {
    rows = new Map();
    tables = [];
    version = 0;
    rowOf(t) {
        let r = this.rows.get(t);
        if (r === undefined) {
            r = this.tables.length;
            this.rows.set(t, r);
            this.tables.push(t);
            this.version++;
        }
        return r;
    }
    pack() {
        const n = Math.max(1, this.tables.length);
        const data = new Uint8Array(TABLE_BYTES * n);
        this.tables.forEach((t, r) => data.set(t.subarray(0, TABLE_BYTES), r * TABLE_BYTES));
        return { width: TABLE_BYTES, height: n, data };
    }
}
export function buildBillboardInstances(snap, B, view, C, params, atlas, tables) {
    const { SC, R } = B;
    const rects = billboardRects(snap, B, view, C);
    const order = billboardOrder(rects);
    const out = [];
    for (const id of order) {
        const pr = rects[id];
        const art = artOf(pr.part, B.assets);
        if (art === null)
            continue;
        const shade = pr.part.own !== undefined ? ownShade(B, pr.part.mirrored) : shadeOf(snap, B, shadeHdOf(pr.F, R, SC), pr.part.mirrored, params.smooth);
        if (shade === null)
            continue;
        out.push({
            rect: pr,
            x0: pr.x0,
            y0: pr.y0,
            x1: pr.x1,
            y1: pr.y1,
            F: pr.drawF,
            art: atlas.indexOf(pr.part.art.bank, pr.part.art.slot, art),
            mirrored: pr.part.mirrored,
            rowLo: tables.rowOf(shade.lo),
            rowHi: tables.rowOf(shade.hi),
            w: shade.w,
            beamRow: shade.beam === null ? -1 : tables.rowOf(shade.beam),
            floor: pr.role === "F",
            visible: pr.x1 - pr.x0 > 0 && pr.y1 - pr.y0 > 0,
        });
    }
    return out;
}
export function packInstances(list, colW, rowH) {
    const vis = list.filter((i) => i.visible);
    const floorCount = vis.filter((i) => i.floor).length;
    const data = new Float32Array(vis.length * BB_INSTANCE_FLOATS);
    vis.forEach((b, k) => {
        const o = k * BB_INSTANCE_FLOATS;
        data[o] = b.x0 / colW;
        data[o + 1] = b.y0 / rowH;
        data[o + 2] = b.x1 / colW;
        data[o + 3] = b.y1 / rowH;
        data[o + 4] = b.F;
        data[o + 5] = b.art;
        data[o + 6] = b.mirrored ? 1 : 0;
        data[o + 7] = b.beamRow;
        data[o + 8] = b.rowLo;
        data[o + 9] = b.rowHi;
        data[o + 10] = b.w;
        data[o + 11] = b.rect.part.own !== undefined ? OWN_LINE_BASE + b.rect.part.own.line : b.rect.shadow ? 1 : 0;
    });
    return { data, count: vis.length, floorCount };
}
