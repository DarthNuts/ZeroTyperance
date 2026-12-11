import { renderSound } from "../ztassets/cmd/audio.js";
const w = self;
w.onmessage = (e) => {
    const m = e.data;
    if (m.type !== "render")
        return;
    void (async () => {
        try {
            const module = await WebAssembly.compile(m.wasm);
            for (const n of m.numbers) {
                w.postMessage({ type: "start", n });
                const r = await renderSound(module, m.rom, m.job, n);
                w.postMessage({ type: "one", n, stat: r.stat, flac: r.flac }, [r.flac.buffer]);
            }
            w.postMessage({ type: "end" });
        }
        catch (err) {
            w.postMessage({ type: "error", message: err instanceof Error ? err.message : String(err) });
        }
    })();
};
