import { ExtractionCancelled, ExtractionRefused, extractAndStore } from "./flow.js";
export async function fetchBundledRom(url, fetchFn, signal) {
    let answer;
    try {
        answer = await fetchFn(url, { ...(signal ? { signal } : {}), cache: "no-store" });
        if (signal?.aborted)
            throw new ExtractionCancelled();
        if (!answer.ok)
            return null;
        if ((answer.headers?.get("content-type") ?? "").toLowerCase().startsWith("text/html"))
            return null;
        const bytes = new Uint8Array(await answer.arrayBuffer());
        if (signal?.aborted)
            throw new ExtractionCancelled();
        return bytes.length > 0 ? bytes : null;
    }
    catch (err) {
        if (signal?.aborted || err instanceof ExtractionCancelled)
            throw new ExtractionCancelled();
        return null;
    }
}
export async function takeBundledRom(o) {
    let bytes;
    try {
        bytes = await fetchBundledRom(o.url, o.fetch, o.signal);
    }
    catch {
        return { kind: "cancelled" };
    }
    if (bytes === null)
        return { kind: "none" };
    const check = o.verify(bytes);
    if (!check.ok)
        return { kind: "refused", reason: check.reason };
    o.onTaking?.(bytes);
    try {
        const md5 = await extractAndStore(bytes, o.store, o.extraction, o.onProgress ?? (() => undefined), o.signal, o.verify, ...(o.version !== undefined ? [o.version] : []));
        return { kind: "stored", md5 };
    }
    catch (err) {
        if (err instanceof ExtractionCancelled || o.signal?.aborted === true)
            return { kind: "cancelled" };
        if (err instanceof ExtractionRefused)
            return { kind: "refused", reason: err.message };
        return { kind: "failed", message: err instanceof Error ? err.message : String(err) };
    }
}
export const PICK_OWN_NOTE = "Pick your own ROM image.";
