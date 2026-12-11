import { inflateZlib } from "../boot/inflate.js";
import { packDoc } from "./data_pack.js";
export function packSource(pack, outputs) {
    const decoder = new TextDecoder();
    return {
        data(name) {
            const d = packDoc(pack, name);
            if (d === undefined)
                throw new Error(`the data pack has no ${name}`);
            return d;
        },
        bytes: (path) => outputs.get(path) ?? null,
        text: (path) => {
            const b = outputs.get(path);
            return b === undefined ? null : decoder.decode(b);
        },
        list: (prefix) => [...outputs.keys()].filter((p) => p.startsWith(prefix)).sort(),
        inflate: inflateZlib,
    };
}
export function outputJson(src, path) {
    const t = src.text(path);
    if (t === null)
        throw new Error(`${path}: not among the stored outputs`);
    try {
        return JSON.parse(t);
    }
    catch (e) {
        throw new Error(`${path}: not valid JSON: ${e.message}`);
    }
}
export function outputBytes(src, path) {
    const b = src.bytes(path);
    if (b === null)
        throw new Error(`${path}: not among the stored outputs`);
    return b;
}
