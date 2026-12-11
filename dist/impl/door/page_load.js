import { MAPS_FORMAT } from "../hud/floor_classes.js";
import { doorConstantsFrom } from "./constants.js";
export function loadDoorEnvironmentFrom(src) {
    const dataDoc = src.data("door");
    const C = doorConstantsFrom(dataDoc);
    return Object.freeze({ C, dataDoc });
}
function isInt(v) {
    return typeof v === "number" && Number.isInteger(v);
}
export function blockClassTableFrom(mapsDoc) {
    const d = mapsDoc;
    if (!d || typeof d !== "object")
        throw new Error("maps document: not an object");
    if (d.format !== MAPS_FORMAT)
        throw new Error(`maps document: format ${String(d.format)}, expected ${MAPS_FORMAT}`);
    if (!Array.isArray(d.blocks))
        throw new Error("maps document: no blocks table");
    const table = [];
    for (const b of d.blocks) {
        if (!isInt(b.index) || b.index < 0 || !isInt(b.props))
            throw new Error("maps document: a block without index/props");
        while (table.length <= b.index)
            table.push(-1);
        table[b.index] = b.props;
    }
    return table;
}
