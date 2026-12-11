import { BUNDLE_PATHS, pageBundle } from "./page_bundles.js";
import { dataPackFrom } from "./data_pack.js";
import { packSource } from "./pack_source.js";
const SKIPPED_PREFIX = "audio/";
export async function fetchDataPack(url, fetchFn = (u) => fetch(u)) {
    const r = await fetchFn(url);
    if (!r.ok)
        throw new Error(`${String(url)}: ${r.status}`);
    return dataPackFrom(await r.json());
}
export class PageBundles {
    store;
    md5;
    version;
    pack;
    onStep;
    src = null;
    loading = null;
    built = new Map();
    constructor(store, md5, version, pack, onStep = () => { }) {
        this.store = store;
        this.md5 = md5;
        this.version = version;
        this.pack = pack;
        this.onStep = onStep;
    }
    reset() {
        this.src = null;
        this.loading = null;
        this.built.clear();
    }
    async load() {
        if (this.src)
            return this.src;
        this.loading ??= (async () => {
            this.onStep("fetching the data pack");
            const pack = await this.pack();
            this.onStep("listing the stored files");
            const paths = (await this.store.list(this.md5, this.version)).filter((p) => !p.startsWith(SKIPPED_PREFIX));
            this.onStep(`reading the stored files 0/${paths.length}`);
            const all = await this.store.getMany(this.md5, this.version, paths, (n, total) => this.onStep(`reading the stored files ${n}/${total}`));
            const outputs = new Map();
            paths.forEach((path, i) => {
                const bytes = all[i];
                if (bytes)
                    outputs.set(path, bytes);
            });
            this.src = { source: packSource(pack, outputs), pack };
            return this.src;
        })();
        return this.loading;
    }
    async source(path) {
        if (!BUNDLE_PATHS.includes(path))
            return undefined;
        const cached = this.built.get(path);
        if (cached !== undefined)
            return cached;
        const { source, pack } = await this.load();
        this.onStep(`building ${path}`);
        const value = pageBundle(path, source, pack.tick);
        if (value === undefined)
            return undefined;
        const text = JSON.stringify(value);
        this.built.set(path, text);
        return text;
    }
}
