import { ASSETS_VERSION, EXPECTED_MD5, MANIFEST_NAME, manifestOf, md5Hex } from "../ztassets/core.js";
import { pruneUnread } from "./read_list.js";
export async function otherVersionStored(store, version = ASSETS_VERSION) {
    try {
        return await store.hasOtherVersion(version);
    }
    catch {
        return false;
    }
}
export async function firstStart(store, version = ASSETS_VERSION) {
    try {
        if (!(await store.isComplete(version)))
            return "rom";
        await pruneUnread(store, version);
        return "menu";
    }
    catch {
        return "rom";
    }
}
export function checkRom(bytes, romSize, acceptedMd5 = EXPECTED_MD5) {
    if (bytes.length !== romSize)
        return { ok: false, reason: `wrong size: the file is ${bytes.length} bytes, the image has ${romSize} bytes` };
    const md5 = md5Hex(bytes);
    if (md5 !== acceptedMd5)
        return { ok: false, reason: `wrong md5: the file's md5 is ${md5}, the accepted image's is ${acceptedMd5}` };
    return { ok: true, md5 };
}
export class ExtractionRefused extends Error {
}
export class ExtractionCancelled extends Error {
    constructor() { super("extraction cancelled"); }
}
export async function extractAndStore(bytes, store, run, onProgress, signal, verify, version = ASSETS_VERSION) {
    const check = verify(bytes);
    if (!check.ok)
        throw new ExtractionRefused(check.reason);
    if (signal?.aborted)
        throw new ExtractionCancelled();
    const outputs = await run(bytes, onProgress, signal);
    if (signal?.aborted)
        throw new ExtractionCancelled();
    const manifest = manifestOf(outputs, check.md5);
    const files = [...outputs.map((f) => ({ path: f.path, bytes: f.bytes })), { path: MANIFEST_NAME, bytes: manifest.bytes }];
    await store.put(check.md5, version, files);
    if (signal?.aborted)
        throw new ExtractionCancelled();
    await store.markComplete(check.md5, version);
    await store.dropOtherVersions(version);
    return check.md5;
}
export async function forget(store) {
    await store.forget();
}
