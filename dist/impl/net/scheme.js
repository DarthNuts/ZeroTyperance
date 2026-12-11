import { decodeModernInput, encodeModernInput } from "../modern/canonical.js";
export const ORIGINAL_SCHEME = Object.freeze({ scheme: "original" });
const BYTE = 8;
const BYTE_MASK = 0xff;
const ORIGINAL_SHIFT = 3 * BYTE;
export function packModernPad(i, originalByte = 0) {
    const [b0, b1, b2] = encodeModernInput(i);
    return ((b0 | (b1 << BYTE) | (b2 << (2 * BYTE)) | ((originalByte & BYTE_MASK) << ORIGINAL_SHIFT)) >>> 0);
}
export function originalByteOfPad(p) {
    return (p >>> ORIGINAL_SHIFT) & BYTE_MASK;
}
export function unpackModernPad(p) {
    return decodeModernInput([p & BYTE_MASK, (p >> BYTE) & BYTE_MASK, (p >> (2 * BYTE)) & BYTE_MASK]);
}
export function schemeOf(v) {
    const o = v;
    if (o && o.scheme === "modern" && (o.turnCap === "original" || o.turnCap === "fast") && (o.selection === "carousel" || o.selection === "slots")) {
        return { scheme: "modern", turnCap: o.turnCap, selection: o.selection };
    }
    return ORIGINAL_SCHEME;
}
