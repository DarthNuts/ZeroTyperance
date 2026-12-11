import { blendSnapshots } from "../blend.js";
import { withCamera } from "../smooth.js";
import { hdDefaults, renderColumns } from "../column.js";
import { LootTracker, withLoot } from "../loot.js";
const partFromJson = (q) => (q.own ? { ...q, own: { art: Uint8Array.from(q.own.art), line: q.own.line } } : q);
const partToJson = (q) => (q.own ? { ...q, own: { art: Array.from(q.own.art), line: q.own.line } } : q);
export function snapshotFromJson(o) {
    const s = o;
    if (!s || typeof s !== "object" || !s.map || !s.cam || !s.box)
        throw new Error("probe: not a view snapshot");
    const cells = (s.cells ?? []).map((c) => ({ ...c, parts: c.parts.map(partFromJson) }));
    const entities = (s.entities ?? []).map((e) => ({ ...e, parts: e.parts.map(partFromJson) }));
    return { ...s, map: { side: s.map.side, block: Uint16Array.from(s.map.block), cls: Uint16Array.from(s.map.cls) }, metatex: Uint16Array.from(s.metatex), entities, cells };
}
export function snapshotToJson(s) {
    return {
        ...s, map: { side: s.map.side, block: Array.from(s.map.block), cls: Array.from(s.map.cls) }, metatex: Array.from(s.metatex),
        cells: s.cells.map((c) => ({ ...c, parts: c.parts.map(partToJson) })), entities: s.entities.map((e) => ({ ...e, parts: e.parts.map(partToJson) })),
    };
}
export function probeBillboards(snap, settings, b, C, R) {
    const tracker = new LootTracker(C, R, b.trig);
    const loot = tracker.cells(snap, b.bb, settings.hd.loot === false ? null : b.loot, undefined, 0);
    return { snap: withLoot(snap, loot), bb: { ...b.bb, markers: settings.hd.markers ?? "show" } };
}
export function probeSnapshot(view, C, R) {
    if (!Array.isArray(view.snapshots) || view.snapshots.length !== 2)
        throw new Error("probe: `view.snapshots` must hold two snapshots");
    if (typeof view.alpha !== "number" || !(view.alpha >= 0 && view.alpha <= 1))
        throw new Error("probe: `view.alpha` must lie in 0 .. 1");
    const prev = snapshotFromJson(view.snapshots[0]);
    const next = snapshotFromJson(view.snapshots[1]);
    const s = view.alpha >= 1 ? next : blendSnapshots(next, prev, view.alpha, C, R);
    return view.camera === undefined ? s : withCamera(s, view.camera);
}
export function probeParams(settings, C) {
    const h = settings.hd;
    return { ...hdDefaults(C), fov: h.params.fov, smooth: h.params.smooth, filter: h.params.filter };
}
export function probeArea(cols, rows, settings) {
    if (!(Number.isInteger(cols) && Number.isInteger(rows) && cols > 0 && rows > 0))
        throw new Error("probe: the area's size must be two positive integers");
    return { cols, rows, width: cols, height: rows, bar: settings.hd.layout === "bar" };
}
export function probeScreen(snap, st) {
    return { palette: st.assets.cramOf(snap.floor_key.episode, snap.night), backdrop: 0 };
}
export function probeColumns(input, st, C, cols, rows, billboards) {
    const drawn = probeSnapshot(input.view, C, st.R);
    const withBb = billboards ? probeBillboards(drawn, input.settings, billboards, C, st.R) : null;
    const snap = withBb?.snap ?? drawn;
    const bb = withBb?.bb ?? null;
    const params = probeParams(input.settings, C);
    const area = probeArea(cols, rows, input.settings);
    const screen = probeScreen(snap, st);
    return { snap, rgba: renderColumns(snap, st, screen, params, area, C, bb ?? undefined).rgba, params, area, screen, bb };
}
export function differingPixels(a, b) {
    if (a.length !== b.length)
        throw new Error("probe: pictures of different sizes");
    let n = 0;
    for (let i = 0; i < a.length; i += 4)
        if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2])
            n++;
    return n;
}
