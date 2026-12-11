import { decodeIndexedPng } from "../boot/png.js";
import { outputBytes, outputJson } from "../release/pack_source.js";
import { handConstantsFrom } from "./constants.js";
import { handAssetsFrom } from "./assets.js";
export function loadHandEnvironmentFrom(src) {
    const dataDoc = src.data("weapon");
    return Object.freeze({ C: handConstantsFrom(dataDoc), dataDoc });
}
export function loadHandAssetsFrom(src, C) {
    const docPath = "weapons/weapons.json";
    const doc = outputJson(src, docPath);
    const sheets = new Map();
    for (const e of doc.entries ?? []) {
        if (typeof e.name !== "string" || typeof e.png !== "string")
            throw new Error(`${docPath}: an entry without name / png`);
        sheets.set(e.name, decodeIndexedPng(outputBytes(src, `weapons/${e.png}`), (z) => src.inflate(z)));
    }
    return handAssetsFrom(doc, sheets, C);
}
