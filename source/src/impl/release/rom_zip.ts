export const REFUSE_TOO_LARGE = "too large for a ROM archive";
export const REFUSE_BROKEN = "cannot read this archive";
export const REFUSE_NO_INFLATE = "this browser cannot unpack .zip files: unpack it and pick the ROM image";
export const refuseNoImage = (n: number): string => `no accepted ROM image in this archive (${n} files)`;
export const TEST_ONLY = { takeFirstWithoutCheck: false, chooseByName: false };
export type InflateRaw = (data: Uint8Array) => Promise<Uint8Array>;
export type RomCheckFn = (bytes: Uint8Array) => {
    readonly ok: boolean;
    readonly reason?: string;
};
export function isZip(b: Uint8Array): boolean {
    return b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
}
export function defaultInflateRaw(): InflateRaw | undefined {
    const g = globalThis as unknown as {
        DecompressionStream?: new (f: string) => unknown;
        Response?: new (b: unknown) => {
            arrayBuffer(): Promise<ArrayBuffer>;
        };
        Blob?: new (p: unknown[]) => {
            stream(): {
                pipeThrough(t: unknown): unknown;
            };
        };
    };
    const DS = g.DecompressionStream, R = g.Response, B = g.Blob;
    if (!DS || !R || !B)
        return undefined;
    try {
        new DS("deflate-raw");
    }
    catch {
        return undefined;
    }
    return async (data) => new Uint8Array(await new R(new B([data]).stream().pipeThrough(new DS("deflate-raw"))).arrayBuffer());
}
export function copierForms(bytes: Uint8Array, romSize: number): Uint8Array[] {
    if (bytes.length !== romSize + 512)
        return [bytes];
    const body = bytes.subarray(512);
    const out = new Uint8Array(romSize);
    const BLOCK = 16384, HALF = BLOCK / 2;
    for (let s = 0; s + BLOCK <= romSize; s += BLOCK) {
        for (let k = 0; k < HALF; k++) {
            out[s + 2 * k + 1] = body[s + k]!;
            out[s + 2 * k] = body[s + HALF + k]!;
        }
    }
    return [body, out];
}
export function acceptedImage(bytes: Uint8Array, romSize: number, check: RomCheckFn): Uint8Array | undefined {
    for (const f of copierForms(bytes, romSize))
        if (check(f).ok)
            return f;
    return undefined;
}
export interface ZipEntry {
    readonly name: string;
    readonly flags: number;
    readonly method: number;
    readonly crc: number;
    readonly csize: number;
    readonly usize: number;
    readonly offset: number;
    readonly folder: boolean;
}
class BrokenZip extends Error {
}
export interface PickedFile {
    readonly name: string;
    readonly size: number;
    arrayBuffer(): Promise<ArrayBuffer>;
    slice(start: number, end: number): {
        arrayBuffer(): Promise<ArrayBuffer>;
    };
}
const readSlice = async (f: PickedFile, a: number, b: number): Promise<Uint8Array> => new Uint8Array(await f.slice(a, Math.min(b, f.size)).arrayBuffer());
const utf8 = (b: Uint8Array): string => new TextDecoder("utf-8").decode(b);
async function readDirectory(f: PickedFile): Promise<ZipEntry[]> {
    const tailStart = Math.max(0, f.size - 65557);
    const tail = await readSlice(f, tailStart, f.size);
    const tv = new DataView(tail.buffer, tail.byteOffset, tail.byteLength);
    let eocd = -1;
    for (let i = tail.length - 22; i >= 0; i--)
        if (tv.getUint32(i, true) === 0x06054b50) {
            eocd = i;
            break;
        }
    if (eocd < 0)
        throw new BrokenZip("no end record");
    if (eocd >= 20 && tv.getUint32(eocd - 20, true) === 0x07064b50)
        throw new BrokenZip("zip64");
    const disk = tv.getUint16(eocd + 4, true), cdDisk = tv.getUint16(eocd + 6, true);
    const count = tv.getUint16(eocd + 10, true), cdSize = tv.getUint32(eocd + 12, true), cdOff = tv.getUint32(eocd + 16, true);
    if (disk !== 0 || cdDisk !== 0 || count === 0xffff || cdSize === 0xffffffff || cdOff === 0xffffffff)
        throw new BrokenZip("zip64 or split");
    if (cdOff + cdSize > tailStart + eocd)
        throw new BrokenZip("directory outside");
    const cd = await readSlice(f, cdOff, cdOff + cdSize);
    if (cd.length !== cdSize)
        throw new BrokenZip("directory truncated");
    const dv = new DataView(cd.buffer, cd.byteOffset, cd.byteLength);
    const out: ZipEntry[] = [];
    let p = 0;
    for (let i = 0; i < count; i++) {
        if (p + 46 > cd.length || dv.getUint32(p, true) !== 0x02014b50)
            throw new BrokenZip("bad directory entry");
        const flags = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true), crc = dv.getUint32(p + 16, true);
        const csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
        const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
        const offset = dv.getUint32(p + 42, true);
        if (csize === 0xffffffff || usize === 0xffffffff || offset === 0xffffffff)
            throw new BrokenZip("zip64 entry");
        if (p + 46 + nlen + elen + clen > cd.length)
            throw new BrokenZip("entry beyond the directory");
        const name = utf8(cd.subarray(p + 46, p + 46 + nlen));
        out.push({ name, flags, method, crc, csize, usize, offset, folder: name.endsWith("/") });
        p += 46 + nlen + elen + clen;
    }
    return out;
}
async function entryData(f: PickedFile, e: ZipEntry): Promise<Uint8Array> {
    const h = await readSlice(f, e.offset, e.offset + 30);
    if (h.length < 30)
        throw new BrokenZip("bad local header");
    const dv = new DataView(h.buffer, h.byteOffset, h.byteLength);
    if (dv.getUint32(0, true) !== 0x04034b50)
        throw new BrokenZip("bad local header");
    const start = e.offset + 30 + dv.getUint16(26, true) + dv.getUint16(28, true);
    const data = await readSlice(f, start, start + e.csize);
    if (data.length !== e.csize)
        throw new BrokenZip("data beyond the file");
    return data;
}
export type ArchiveResult = {
    readonly kind: "image";
    readonly bytes: Uint8Array;
    readonly entry: string;
} | {
    readonly kind: "refused";
    readonly reason: string;
};
export interface ArchiveOptions {
    readonly romSize: number;
    readonly crc32: string;
    readonly check: RomCheckFn;
    readonly inflateRaw?: InflateRaw | undefined;
}
export async function takeFromArchive(f: PickedFile, o: ArchiveOptions): Promise<ArchiveResult> {
    let entries: ZipEntry[];
    try {
        entries = await readDirectory(f);
    }
    catch (e) {
        if (e instanceof BrokenZip)
            return { kind: "refused", reason: REFUSE_BROKEN };
        throw e;
    }
    const want = parseInt(o.crc32, 16);
    let candidates = entries.filter((e) => !e.folder && (e.flags & 1) === 0 && (e.method === 0 || e.method === 8) && (e.usize === o.romSize || e.usize === o.romSize + 512));
    if (TEST_ONLY.chooseByName)
        candidates = candidates.filter((e) => /\.(bin|gen)$/.test(e.name));
    candidates = [...candidates.filter((e) => e.crc === want), ...candidates.filter((e) => e.crc !== want)];
    for (const e of candidates) {
        let raw: Uint8Array;
        try {
            raw = await entryData(f, e);
        }
        catch (x) {
            if (x instanceof BrokenZip)
                return { kind: "refused", reason: REFUSE_BROKEN };
            throw x;
        }
        let bytes: Uint8Array;
        if (e.method === 0)
            bytes = raw;
        else {
            if (!o.inflateRaw)
                return { kind: "refused", reason: REFUSE_NO_INFLATE };
            try {
                bytes = await o.inflateRaw(raw);
            }
            catch {
                return { kind: "refused", reason: REFUSE_BROKEN };
            }
        }
        if (TEST_ONLY.takeFirstWithoutCheck)
            return { kind: "image", bytes, entry: e.name };
        const img = acceptedImage(bytes, o.romSize, o.check);
        if (img)
            return { kind: "image", bytes: img, entry: e.name };
    }
    return { kind: "refused", reason: refuseNoImage(entries.filter((e) => !e.folder).length) };
}
export type PickResult = {
    readonly kind: "image";
    readonly bytes: Uint8Array;
    readonly label?: string;
} | {
    readonly kind: "refused";
    readonly reason: string;
};
export async function takePicked(file: PickedFile, o: ArchiveOptions & {
    readonly zipMax: number;
}): Promise<PickResult> {
    const head = await readSlice(file, 0, 4);
    if (isZip(head)) {
        if (file.size > o.zipMax)
            return { kind: "refused", reason: REFUSE_TOO_LARGE };
        const r = await takeFromArchive(file, o);
        if (r.kind === "refused")
            return r;
        return { kind: "image", bytes: r.bytes, label: `${r.entry} from ${file.name}` };
    }
    if (file.size !== o.romSize && file.size !== o.romSize + 512) {
        const reason = o.check(new Uint8Array(0)).reason ?? "wrong size";
        return { kind: "refused", reason: reason.replace("the file is 0 bytes", `the file is ${file.size} bytes`) };
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const img = acceptedImage(bytes, o.romSize, o.check);
    if (img)
        return { kind: "image", bytes: img };
    return { kind: "refused", reason: o.check(copierForms(bytes, o.romSize)[0]!).reason ?? "wrong md5" };
}
