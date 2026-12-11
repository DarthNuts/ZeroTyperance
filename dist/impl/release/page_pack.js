import { bareName, packDoc } from "./data_pack.js";
export const ROM_TABLES_NAME = "rom_tables";
export const TABLES_FILE = "tables/tables.json";
export const TABLES_FILE_FORMAT = "zt-rom-tables/1";
export function romTableList(pack) {
    const doc = packDoc(pack, ROM_TABLES_NAME);
    if (!doc || !Array.isArray(doc.tables))
        throw new Error(`the data pack has no ${ROM_TABLES_NAME} list`);
    return doc.tables.map((e, i) => {
        const x = e;
        if (!x || typeof x.id !== "string" || typeof x.file !== "string" || typeof x.path !== "string")
            throw new Error(`${ROM_TABLES_NAME}: entry ${i} has no id, file and path`);
        return { id: x.id, file: x.file, path: x.path };
    });
}
export function pathSteps(path) {
    const steps = [];
    let again = "";
    for (const m of path.matchAll(/([^.[\]]+)|\[(\d+)\]/g)) {
        if (m[1] !== undefined) {
            again += (again === "" ? "" : ".") + m[1];
            steps.push(m[1]);
        }
        else {
            again += `[${m[2]}]`;
            steps.push(Number(m[2]));
        }
    }
    if (steps.length === 0 || again !== path)
        throw new Error(`${ROM_TABLES_NAME}: the path ${JSON.stringify(path)} is not dotted keys and [index]`);
    return steps;
}
function holderOf(doc, path) {
    const steps = pathSteps(path);
    let at = doc;
    for (const s of steps.slice(0, -1)) {
        if (at === null || typeof at !== "object" || !Object.prototype.hasOwnProperty.call(at, s))
            throw new Error(`${ROM_TABLES_NAME}: ${path}: no ${String(s)}`);
        at = at[s];
    }
    const last = steps[steps.length - 1];
    if (at === null || typeof at !== "object" || !Object.prototype.hasOwnProperty.call(at, last))
        throw new Error(`${ROM_TABLES_NAME}: ${path}: no ${String(last)}`);
    return { holder: at, last };
}
export function valueAt(doc, path) {
    const { holder, last } = holderOf(doc, path);
    return holder[last];
}
function fileKey(files, name) {
    if (Object.prototype.hasOwnProperty.call(files, name))
        return name;
    for (const k of Object.keys(files))
        if (bareName(k) === name)
            return k;
    throw new Error(`${ROM_TABLES_NAME}: the data pack has no file ${name}`);
}
function withListed(pack, list, value) {
    const files = JSON.parse(JSON.stringify(pack.files));
    for (const e of list) {
        const { holder, last } = holderOf(files[fileKey(files, e.file)], e.path);
        holder[last] = value(e);
    }
    return { format: pack.format, files, tick: pack.tick };
}
export function nullListed(pack) {
    return withListed(pack, romTableList(pack), () => null);
}
export function romTablesFrom(bytes) {
    try {
        const d = JSON.parse(new TextDecoder().decode(bytes));
        if (!d || d.format !== TABLES_FILE_FORMAT || d.tables === null || typeof d.tables !== "object" || Array.isArray(d.tables))
            return undefined;
        return d.tables;
    }
    catch {
        return undefined;
    }
}
export function fillPack(pack, tables) {
    const list = romTableList(pack);
    const missing = list.filter((e) => !Object.prototype.hasOwnProperty.call(tables, e.id)).map((e) => e.id);
    if (missing.length > 0)
        return { ok: false, missing };
    return { ok: true, pack: withListed(pack, list, (e) => tables[e.id]) };
}
export function fillFromStored(pack, tablesBytes) {
    const tables = tablesBytes === undefined ? undefined : romTablesFrom(tablesBytes);
    if (tables === undefined)
        return { ok: false, missing: romTableList(pack).map((e) => e.id) };
    return fillPack(pack, tables);
}
let current = null;
export function openPagePack(readPack, store, md5, version) {
    const opening = (async () => fillFromStored(await readPack(), await store.get(md5, version, TABLES_FILE)))();
    current = opening;
    opening.catch(() => {
        if (current === opening)
            current = null;
    });
    return opening;
}
export function closePagePack() {
    current = null;
}
export async function pagePack() {
    if (current === null)
        throw new Error("the data pack is not open (the ROM gate comes first)");
    const f = await current;
    if (!f.ok)
        throw new Error(`the stored set lacks ${f.missing.length} of the ROM's tables`);
    return f.pack;
}
export async function pagePackDoc(names) {
    const pack = await pagePack();
    for (const n of names) {
        const hit = packDoc(pack, n);
        if (hit !== undefined)
            return hit;
    }
    throw new Error(`the data pack has no ${names.join(" / ")}`);
}
