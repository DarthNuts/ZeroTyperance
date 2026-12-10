import { renderSound } from "../ztassets/cmd/audio.js";
import type { RenderAll, SoundResult } from "../ztassets/cmd/audio.js";
import type { DetailEvent } from "./extract_details.js";
export interface PoolWorker {
    onmessage: ((e: {
        data: unknown;
    }) => void) | null;
    onerror: ((e: {
        message?: string;
    }) => void) | null;
    postMessage(m: unknown): void;
    terminate(): void;
}
export type WorkerFactory = () => PoolWorker;
export function splitInterleaved<T>(items: readonly T[], parts: number): T[][] {
    const out: T[][] = Array.from({ length: Math.max(1, Math.min(parts, items.length)) }, () => []);
    items.forEach((x, i) => out[i % out.length]!.push(x));
    return out;
}
export function parallelRenderAll(make: WorkerFactory, cores: number, signal?: {
    readonly aborted: boolean;
}, onDetail?: (e: DetailEvent) => void): RenderAll {
    const tell = (e: DetailEvent): void => { try {
        onDetail?.(e);
    }
    catch { } };
    return async ({ wasm, rom, job, numbers, onDone }) => {
        const shares = splitInterleaved(numbers, cores);
        tell({ k: "pool", size: shares.length, total: numbers.length });
        const results = new Map<number, SoundResult>();
        const workers: PoolWorker[] = [];
        let closed = false;
        try {
            await Promise.all(shares.map((share, k) => new Promise<void>((resolve, reject0) => {
                const reject = (err: unknown): void => {
                    if (!closed && !(err instanceof CallbackError))
                        tell({ k: "failed", worker: k, message: err instanceof Error ? err.message : String(err) });
                    reject0(err);
                };
                let w: PoolWorker;
                try {
                    w = make();
                }
                catch (err) {
                    reject(err);
                    return;
                }
                workers.push(w);
                w.onmessage = (e) => {
                    if (closed)
                        return;
                    const m = e.data as {
                        type: string;
                        n?: number;
                        stat?: Record<string, number>;
                        flac?: Uint8Array;
                        message?: string;
                    };
                    if (m.type === "start")
                        tell({ k: "start", worker: k, n: m.n! });
                    else if (m.type === "one") {
                        results.set(m.n!, { stat: m.stat!, flac: m.flac! });
                        tell({ k: "one", worker: k, n: m.n! });
                        try {
                            onDone();
                        }
                        catch (err) {
                            closed = true;
                            reject(new CallbackError(err));
                        }
                    }
                    else if (m.type === "end") {
                        tell({ k: "end", worker: k });
                        resolve();
                    }
                    else if (m.type === "error")
                        reject(new Error(m.message));
                };
                w.onerror = (e) => reject(new Error(e.message || "an audio worker failed"));
                (w as {
                    onmessageerror?: unknown;
                }).onmessageerror = () => reject(new Error("an audio worker message failed"));
                try {
                    w.postMessage({ type: "render", wasm: wasm.slice(), rom: rom.slice(), job, numbers: share });
                }
                catch (err) {
                    reject(err);
                }
            })));
        }
        catch (err) {
            if (err instanceof CallbackError)
                throw err.cause;
        }
        finally {
            closed = true;
            for (const w of workers) {
                try {
                    w.terminate();
                }
                catch { }
            }
        }
        if (signal?.aborted)
            throw new Error("cancelled");
        const missing = numbers.filter((n) => !results.has(n));
        if (missing.length > 0) {
            tell({ k: "single", total: numbers.length });
            const module = await WebAssembly.compile(wasm as BufferSource);
            for (const n of missing) {
                await new Promise<void>((r) => setTimeout(r, 0));
                tell({ k: "start", worker: -1, n });
                results.set(n, await renderSound(module, rom, job, n));
                tell({ k: "one", worker: -1, n });
                onDone();
                if (signal?.aborted)
                    throw new Error("cancelled");
            }
        }
        return results;
    };
}
class CallbackError {
    constructor(readonly cause: unknown) { }
}
