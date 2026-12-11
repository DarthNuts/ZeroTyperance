import { decodeIndexedPng } from "../boot/png.js";
import { rendConstantsFrom } from "./constants.js";
import { trigFrom } from "./trig.js";
import { MAPS_FORMAT, floorDocFrom, floorMapFrom } from "./floor_map.js";
import { TEXTURES_FORMAT, rendAssetsFrom } from "./assets.js";
import { outputBytes, outputJson } from "../release/pack_source.js";
export function loadRendEnvironmentFrom(src) {
    const dataDoc = src.data("rend_wall");
    const C = rendConstantsFrom(dataDoc);
    const trigDoc = src.data("trig_table");
    const trig = trigFrom(trigDoc, C.ANGLES);
    return Object.freeze({ C, trig, dataDoc, trigDoc });
}
const cache = new WeakMap();
export function mapsDocumentFrom(src, episode) {
    let per = cache.get(src);
    if (per === undefined)
        cache.set(src, (per = new Map()));
    const cached = per.get(episode);
    if (cached !== undefined)
        return cached;
    const paths = src.list("maps/").filter((n) => n.endsWith(".json"));
    if (paths.length === 0)
        throw new Error("maps/: no stored maps documents (the extraction has not run)");
    for (const p of paths) {
        const doc = outputJson(src, p);
        if (doc.format !== MAPS_FORMAT || doc.episode?.index !== episode)
            continue;
        per.set(episode, doc);
        return doc;
    }
    throw new Error(`maps/: no ${MAPS_FORMAT} document of episode ${episode}`);
}
export function loadFloorFrom(src, episode, floor, C) {
    return floorMapFrom(floorDocFrom(mapsDocumentFrom(src, episode), floor, C.MAP_SIDE));
}
export function loadRendAssetsFrom(src, C) {
    const texDoc = outputJson(src, "textures/textures.json");
    const palDoc = outputJson(src, "palettes/palettes.json");
    if (texDoc.format !== TEXTURES_FORMAT)
        throw new Error(`textures.json: format ${String(texDoc.format)}, expected ${TEXTURES_FORMAT}`);
    const count = texDoc.textures?.count;
    if (typeof count !== "number" || !Number.isInteger(count) || count <= 0)
        throw new Error("textures.json: textures.count is not a positive integer");
    const pattern = typeof texDoc.textures?.png_pattern === "string" ? texDoc.textures.png_pattern : "tex_<index:03d>.png";
    const images = [];
    for (let t = 0; t < count; t++) {
        const name = pattern.replace(/<index:0(\d)d>/, (_m, w) => String(t).padStart(Number(w), "0"));
        const img = decodeIndexedPng(outputBytes(src, `textures/${name}`), (z) => src.inflate(z));
        images.push({ width: img.width, height: img.height, pixels: img.pixels });
    }
    return rendAssetsFrom(palDoc, images, C);
}
