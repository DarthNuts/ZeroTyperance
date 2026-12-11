import { trigFrom } from "../rend/trig.js";
import { moveConstantsFrom } from "./constants.js";
export function loadMoveEnvironmentFrom(src) {
    const dataDoc = src.data("move");
    const C = moveConstantsFrom(dataDoc);
    const trigDoc = src.data("trig_table");
    const view = trigFrom(trigDoc, C.ANGLE.UNITS);
    return Object.freeze({ C, view, dataDoc });
}
