import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../boot/model.js";
import { cornersLayout, mapScale } from "../rend/hd/corners.js";
import { fitScale } from "./settings.js";
const FIVE = 5;
function slotsOf(r) {
    const out = [];
    for (let i = 0; i < FIVE; i++)
        out.push({ x: r.x + (r.w * i) / FIVE, y: r.y, w: r.w / FIVE, h: r.h });
    return out;
}
export function hudRegions(p, C) {
    const cornersDrawn = p.renderer === "custom" && p.layout === "corners";
    let cards, map, idcard;
    if (!cornersDrawn) {
        const { sx, sy } = fitScale(p.stageW, p.stageH, p.keepAspect, p.scale);
        const cw = Math.floor(DISPLAY_WIDTH * sx), ch = Math.floor(DISPLAY_HEIGHT * sy);
        const ox = (p.stageW - cw) / 2, oy = (p.stageH - ch) / 2;
        const kx = cw / DISPLAY_WIDTH, ky = ch / DISPLAY_HEIGHT;
        const through = (r) => ({ x: ox + r[0] * kx, y: oy + r[1] * ky, w: r[2] * kx, h: r[3] * ky });
        cards = through(C.HUD.CARDS);
        map = through(C.HUD.SCANNER);
        idcard = through(C.HUD.IDCARD);
    }
    else {
        const dpr = p.dpr > 0 ? p.dpr : 1;
        const W = Math.max(1, Math.round(p.stageW * dpr)), H = Math.max(1, Math.round(p.stageH * dpr));
        const kx = p.stageW / W, ky = p.stageH / H;
        const lay = cornersLayout(W, H, C);
        const el = (id) => lay.elements.find((e) => e.id === id);
        const sc = el("scanner"), cd = el("cards"), id = el("idcard");
        const sm = mapScale(lay, W, H, p.mapSize);
        map = { x: sc.at.x * kx, y: sc.at.y * ky, w: sc.fw * sm * kx, h: sc.fh * sm * ky };
        cards = { x: (cd.at.x + C.HUD.WING[2] * lay.s) * kx, y: cd.at.y * ky, w: C.HUD.CARDS[2] * lay.s * kx, h: C.HUD.CARDS[3] * lay.s * ky };
        idcard = { x: id.at.x * kx, y: id.at.y * ky, w: id.w * kx, h: id.h * ky };
    }
    return { cards, slots: slotsOf(cards), map, idcard };
}
function inside(x, y, r) {
    return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}
export function hudAt(x, y, r) {
    for (let i = 0; i < r.slots.length; i++)
        if (inside(x, y, r.slots[i]))
            return { kind: "slot", slot: (i + 1) };
    if (inside(x, y, r.map))
        return { kind: "map" };
    if (inside(x, y, r.idcard))
        return { kind: "idcard" };
    return null;
}
