import { asr, mod, s16, u16 } from "../arith.js";
import { FACE_HIGH_X, FACE_HIGH_Y, FACE_LOW_X, FACE_LOW_Y, rampWordFor } from "../core.js";
import { METATEXTURE_SLOTS } from "../floor_map.js";
import { cellParts } from "../sprite/parts.js";
import { itemRow as itemRowOf, projectCell } from "../sprite/project.js";
const METATEX_DEFS_MIN = 256;
const FACES = [FACE_LOW_Y, FACE_HIGH_Y, FACE_LOW_X, FACE_HIGH_X];
export function recordSnapshot(inp, C, trig) {
    const { pose, floor } = inp;
    const doc = floor.doc;
    const angle = mod(pose.angle, C.ANGLES);
    const m = floor.mode > C.MODE_MAX ? 0 : floor.mode;
    const VX = trig.sin256[angle];
    const VY = trig.neg_cos256[angle];
    const x = u16(pose.x - asr(VX, C.CAMERA_BACK_SHIFT));
    const y = u16(pose.y - asr(VY, C.CAMERA_BACK_SHIFT));
    const cellx = asr(s16(x), C.CELL_SHIFT);
    const celly = asr(s16(y), C.CELL_SHIFT);
    const D = inp.light !== null ? inp.light.viewDistance : C.VIEW_DISTANCE_BY_MODE[m];
    const last = C.MAP_SIDE - 1;
    const box = { cell: [cellx, celly], xl: Math.max(-cellx, -D), xr: Math.min(last - cellx, D), yb: Math.max(-celly, -D), yt: Math.min(last - celly, D) };
    const eye = s16(pose.eye ?? 0);
    const slide = s16(pose.liftHeight ?? 0);
    const side = doc.side;
    const block = new Uint16Array(side * side);
    const cls = new Uint16Array(side * side);
    const doorSet = new Set(inp.doors.map((d) => `${d.cell[0]},${d.cell[1]}`));
    const overlay = new Map(inp.overlay.map((c) => [`${c.cell[0]},${c.cell[1]}`, c.cls]));
    const DR = C.DOOR;
    for (let cy = 0; cy < side; cy++) {
        for (let cx = 0; cx < side; cx++) {
            const i = cy * side + cx;
            block[i] = doc.blocks[i];
            let k = doc.classes[i];
            const key = `${cx},${cy}`;
            const stamped = overlay.get(key);
            if (stamped !== undefined)
                k = stamped;
            else if (doorSet.has(key))
                k = k === DR.CLASS_CLOSED_X ? DR.CLASS_PANE_X : k === DR.CLASS_CLOSED_Y ? DR.CLASS_PANE_Y : k;
            cls[i] = k;
        }
    }
    const defs = Math.max(METATEX_DEFS_MIN, doc.metatextures.length);
    const metatex = new Uint16Array(defs * METATEXTURE_SLOTS);
    doc.metatextures.forEach((def, w) => def.forEach((t, s) => {
        if (s < METATEXTURE_SLOTS)
            metatex[w * METATEXTURE_SLOTS + s] = t;
    }));
    const ramps = [];
    for (let dy = box.yb; dy <= box.yt; dy++) {
        for (let dx = box.xl; dx <= box.xr; dx++) {
            const k = cls[(celly + dy) * side + (cellx + dx)];
            if (!C.RAMP.HIT_CLASSES.includes(k))
                continue;
            for (const face of FACES) {
                const w = rampWordFor(C, k, face, dx, dy, slide);
                if (w !== null)
                    ramps.push({ cell: [cellx + dx, celly + dy], face, hi: w.hi, lo: w.lo });
            }
        }
    }
    return {
        step: inp.step,
        seat: inp.seat,
        floor_key: { episode: doc.episode, floor: doc.floor },
        mode: m,
        cam: { x, y, angle, eye_walls: s16(eye - slide), eye_lanes: eye, slide },
        view_distance: D,
        box,
        map: { side, block, cls },
        metatex,
        doors: inp.doors.map((d) => ({ cell: [d.cell[0], d.cell[1]], timer: d.timer })),
        ramps,
        lit: inp.light?.beamFirst != null,
        night: inp.light?.night === true,
        beam_first: inp.light?.beamFirst ?? null,
        sky: inp.sky,
        entities: [],
        cells: [],
    };
}
export function snapshotObserver(snap, assets) {
    let current = null;
    const frames = new Map();
    return {
        frames,
        entity(e) {
            const entity = { slot: e.slot, x: e.x, y: e.y, z: e.z, S: e.S, sx: e.sx, sy: e.sy, loot: e.loot ?? 0, ...(e.corpse === true ? { corpse: true } : {}), parts: [] };
            snap.entities.push(entity);
            current = entity;
        },
        part(art, mirrored, rect) {
            if (current === null)
                return;
            current.parts.push({ art: assets.artId?.(art) ?? { bank: null, slot: -1 }, mirrored, rect: { left: rect.left, top: rect.top, w: rect.w, h: rect.h } });
        },
        end() {
            current = null;
        },
        corpseFrame(cell, frame) {
            frames.set(`${cell[0]},${cell[1]}`, frame);
        },
    };
}
export function finishSnapshot(snap, inp, C, trig) {
    const { SC, assets } = inp;
    const side = snap.map.side;
    const clearedKeys = new Set(inp.cleared.map((c) => `${c[0]},${c[1]}`));
    const VX = trig.sin256[snap.cam.angle];
    const VY = trig.neg_cos256[snap.cam.angle];
    const [cellx, celly] = snap.box.cell;
    const cam = { cx: snap.cam.x, cy: snap.cam.y, VX, VY, cellx, celly };
    const env = { SC, assets, phase: inp.phase, ...(inp.hyd !== undefined ? { hyd: inp.hyd } : {}), mode: snap.mode, night: snap.night, eye: snap.cam.eye_walls };
    snap.cells.length = 0;
    for (let dy = snap.box.yb; dy <= snap.box.yt; dy++) {
        for (let dx = snap.box.xl; dx <= snap.box.xr; dx++) {
            const x = cellx + dx;
            const y = celly + dy;
            if (x < 0 || y < 0 || x >= side || y >= side)
                continue;
            const cls = clearedKeys.has(`${x},${y}`) ? C.CLASS_OPEN : snap.map.cls[y * side + x];
            if (!SC.ITEM_CLASSES.includes(cls) && !SC.MARKER_CLASSES.includes(cls))
                continue;
            const p = projectCell(u16(x * (1 << C.CELL_SHIFT) + SC.CENTRE), u16(y * (1 << C.CELL_SHIFT) + SC.CENTRE), cam, SC, () => { });
            if (p === null)
                continue;
            const sy = itemRowOf(p.S, snap.cam.eye_walls, SC);
            const parts = cellParts(cls, p.S, p.column, env, inp.frames.get(`${x},${y}`) ?? 1);
            snap.cells.push({ cell: [x, y], cls, S: p.S, sx: p.column, sy, parts });
        }
    }
}
export class SnapshotKeeper {
    kept;
    bySeat = [[], []];
    constructor(kept) {
        this.kept = kept;
    }
    pushRestored(s) {
        const list = this.bySeat[s.seat];
        const first = list[0];
        if (first !== undefined && first.floor_key.episode === s.floor_key.episode && first.floor_key.floor === s.floor_key.floor && s.step < first.step)
            return null;
        const old = list.find((o) => o.step === s.step) ?? null;
        this.push(s);
        return old;
    }
    push(s) {
        const list = this.bySeat[s.seat];
        const at = list.findIndex((o) => o.step === s.step);
        if (at >= 0)
            list.splice(at, list.length - at);
        list.push(s);
        while (list.length > this.kept)
            list.shift();
        return at >= 0;
    }
    pushAfterRestore(s) {
        const list = this.bySeat[s.seat];
        const first = list[0];
        const last = list[list.length - 1];
        const keeps = first !== undefined && last !== undefined && first.floor_key.episode === s.floor_key.episode && first.floor_key.floor === s.floor_key.floor && s.step >= first.step && s.step <= last.step;
        if (!keeps)
            list.length = 0;
        return this.push(s);
    }
    newest(seat) {
        const l = this.bySeat[seat];
        return l.length ? l[l.length - 1] : null;
    }
    kept_(seat) {
        return this.bySeat[seat];
    }
    at(seat, step) {
        return this.bySeat[seat].find((s) => s.step === step) ?? null;
    }
    dropOlder() {
        for (const l of this.bySeat)
            while (l.length > 1)
                l.shift();
    }
    clear() {
        this.bySeat[0].length = 0;
        this.bySeat[1].length = 0;
    }
}
const SINKS = new WeakMap();
let DEFAULT_SINK = null;
export function attachSnapshotSink(state, sink) {
    if (sink === null)
        SINKS.delete(state);
    else
        SINKS.set(state, sink);
}
export const TEST_ONLY_SINK = { atPictureOnly: false };
export function moveSnapshotSink(from, to) {
    if (!from || !to || from === to || TEST_ONLY_SINK.atPictureOnly)
        return;
    const s = SINKS.get(from);
    if (s === undefined)
        return;
    SINKS.delete(from);
    SINKS.set(to, s);
}
export function setDefaultSnapshotSink(sink) {
    DEFAULT_SINK = sink;
}
export function snapshotSinkOf(state) {
    return SINKS.get(state) ?? DEFAULT_SINK;
}
export function serializeSnapshot(s) {
    return JSON.stringify(s, (_k, v) => (v instanceof Uint16Array ? Array.from(v) : v));
}
