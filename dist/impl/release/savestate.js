export class Externals {
    rebuilt;
    byObject = new Map();
    byName = new Map();
    classes = new Map();
    constructor(roots, classes = [], rebuilt = new Set()) {
        this.rebuilt = rebuilt;
        for (const c of classes)
            this.classes.set(c.name, c.prototype);
        for (const [name, v] of Object.entries(roots))
            this.walk(v, name);
    }
    walk(v, path) {
        if ((typeof v !== "object" && typeof v !== "function") || v === null)
            return;
        if (this.byObject.has(v))
            return;
        this.byObject.set(v, path);
        this.byName.set(path, v);
        if (typeof v === "function")
            return;
        if (ArrayBuffer.isView(v))
            return;
        if (v instanceof Map) {
            let i = 0;
            for (const [k, x] of v) {
                this.walk(k, `${path}.<k${i}>`);
                this.walk(x, `${path}.<v${i}>`);
                i++;
            }
            return;
        }
        if (v instanceof Set) {
            let i = 0;
            for (const x of v)
                this.walk(x, `${path}.<s${i++}>`);
            return;
        }
        const proto = Object.getPrototypeOf(v);
        if (proto && proto !== Object.prototype && proto !== Array.prototype && proto.constructor?.name)
            this.classes.set(proto.constructor.name, proto);
        for (const key of Object.keys(v))
            this.walk(v[key], `${path}.${key}`);
    }
}
const TYPED = {
    Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array,
    BigInt64Array: BigInt64Array, BigUint64Array: BigUint64Array,
};
export function writeGraph(root, ext) {
    const ids = new Map();
    const nodes = [];
    const value = (v, path) => {
        switch (typeof v) {
            case "number":
                if (Number.isFinite(v) && !Object.is(v, -0))
                    return v;
                return { n: Object.is(v, -0) ? "-0" : String(v) };
            case "string":
            case "boolean": return v;
            case "undefined": return { u: 1 };
            case "bigint": return { b: v.toString() };
            case "symbol": throw new Error(`a symbol at ${path}`);
        }
        if (v === null)
            return null;
        const shared = ext.byObject.get(v);
        if (shared !== undefined)
            return { x: shared };
        if (typeof v === "function") {
            if (ext.rebuilt.has(path.slice(path.lastIndexOf(".") + 1)))
                return { u: 1 };
            throw new Error(`a function that is not shared data at ${path}`);
        }
        const o = v;
        const seen = ids.get(o);
        if (seen !== undefined)
            return { r: seen };
        const id = nodes.length;
        ids.set(o, id);
        nodes.push(null);
        let node;
        if (Array.isArray(o)) {
            node = { k: "a", v: o.map((x, i) => value(x, `${path}[${i}]`)) };
        }
        else if (ArrayBuffer.isView(o)) {
            const c = o.constructor.name;
            if (!(c in TYPED))
                throw new Error(`a ${c} at ${path}`);
            const arr = Array.from(o);
            node = { k: "t", c, v: typeof arr[0] === "bigint" ? arr.map(String) : arr };
        }
        else if (o instanceof Map) {
            node = { k: "m", v: [...o].map(([a, b], i) => [value(a, `${path}.<k${i}>`), value(b, `${path}.<v${i}>`)]) };
        }
        else if (o instanceof Set) {
            node = { k: "s", v: [...o].map((x, i) => value(x, `${path}.<s${i}>`)) };
        }
        else if (o instanceof Date) {
            node = { k: "d", v: o.getTime() };
        }
        else {
            const proto = Object.getPrototypeOf(o);
            let p;
            if (proto === null)
                p = "-";
            else if (proto === Object.prototype)
                p = null;
            else {
                p = proto.constructor?.name ?? "";
                if (ext.classes.get(p) !== proto)
                    throw new Error(`an instance of the unregistered class ${p || "(anonymous)"} at ${path}`);
            }
            const unsaved = proto?.constructor?.unsavedFields ?? [];
            node = { k: "o", p, f: Object.keys(o).filter((key) => !unsaved.includes(key)).map((key) => [key, value(o[key], `${path}.${key}`)]) };
        }
        nodes[id] = node;
        return { r: id };
    };
    const r = value(root, "state");
    return { root: r, nodes };
}
export function survey(root, ext) {
    const classes = new Map();
    const functions = [];
    const seen = new Set();
    const walk = (v, path) => {
        if ((typeof v !== "object" && typeof v !== "function") || v === null || ext.byObject.has(v) || seen.has(v))
            return;
        seen.add(v);
        if (typeof v === "function") {
            if (!ext.rebuilt.has(path.slice(path.lastIndexOf(".") + 1)))
                functions.push(path);
            return;
        }
        if (ArrayBuffer.isView(v))
            return;
        if (v instanceof Map) {
            let i = 0;
            for (const [a, b] of v) {
                walk(a, `${path}.<k${i}>`);
                walk(b, `${path}.<v${i}>`);
                i++;
            }
            return;
        }
        if (v instanceof Set) {
            let i = 0;
            for (const x of v)
                walk(x, `${path}.<s${i++}>`);
            return;
        }
        const proto = Object.getPrototypeOf(v);
        if (proto && proto !== Object.prototype && proto !== Array.prototype && !(v instanceof Date)) {
            const n = proto.constructor?.name ?? "";
            if (ext.classes.get(n) !== proto && !classes.has(n))
                classes.set(n, path);
        }
        const unsaved = proto?.constructor?.unsavedFields ?? [];
        for (const key of Object.keys(v))
            if (!unsaved.includes(key))
                walk(v[key], `${path}.${key}`);
    };
    walk(root, "state");
    return { classes, functions };
}
export function readGraph(data, ext) {
    const built = new Array(data.nodes.length);
    data.nodes.forEach((raw, i) => {
        const n = raw;
        switch (n.k) {
            case "a":
                built[i] = new Array(n.v.length);
                break;
            case "t": {
                const C = TYPED[n.c];
                if (!C)
                    throw new Error(`unknown typed array ${n.c}`);
                built[i] = new C(n.c.startsWith("Big") ? n.v.map((x) => BigInt(x)) : n.v);
                break;
            }
            case "m":
                built[i] = new Map();
                break;
            case "s":
                built[i] = new Set();
                break;
            case "d":
                built[i] = new Date(n.v);
                break;
            case "o": {
                if (n.p === null)
                    built[i] = {};
                else if (n.p === "-")
                    built[i] = Object.create(null);
                else {
                    const proto = ext.classes.get(n.p);
                    if (!proto)
                        throw new Error(`unknown class ${n.p}`);
                    built[i] = Object.create(proto);
                }
                break;
            }
            default: throw new Error(`bad node ${i}`);
        }
    });
    const value = (v) => {
        if (v === null || typeof v !== "object")
            return v;
        const t = v;
        if (t.r !== undefined)
            return built[t.r];
        if (t.x !== undefined) {
            if (!ext.byName.has(t.x))
                throw new Error(`unknown shared data ${t.x}`);
            return ext.byName.get(t.x);
        }
        if (t.u !== undefined)
            return undefined;
        if (t.n !== undefined)
            return t.n === "-0" ? -0 : Number(t.n);
        if (t.b !== undefined)
            return BigInt(t.b);
        throw new Error("bad value");
    };
    data.nodes.forEach((raw, i) => {
        const n = raw;
        const b = built[i];
        if (n.k === "a")
            n.v.forEach((x, j) => { b[j] = value(x); });
        else if (n.k === "m")
            for (const [a, c] of n.v)
                b.set(value(a), value(c));
        else if (n.k === "s")
            for (const x of n.v)
                b.add(value(x));
        else if (n.k === "o")
            for (const [key, x] of n.f)
                b[key] = value(x);
    });
    return value(data.root);
}
const PRIM_ARRAY_MIN = 16;
function primitiveArray(o) {
    if (o.length < PRIM_ARRAY_MIN)
        return false;
    for (let i = 0; i < o.length; i++) {
        const x = o[i];
        if (x !== null && typeof x === "object")
            return false;
        if (typeof x === "function")
            return false;
    }
    return true;
}
function sameTyped(a, b) {
    if (a.byteLength !== b.byteLength || a.constructor !== b.constructor)
        return false;
    const x = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), y = new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
    for (let i = 0; i < x.length; i++)
        if (x[i] !== y[i])
            return false;
    return true;
}
function samePrims(a, b) {
    if (a.length !== b.length)
        return false;
    for (let i = 0; i < a.length; i++)
        if (!Object.is(a[i], b[i]))
            return false;
    return true;
}
export function freezeGraph(root, ext, memo) {
    const ids = new Map();
    const nodes = [];
    let copiedBytes = 0, sharedBytes = 0;
    const value = (v, parent, key) => {
        if (v === null || (typeof v !== "object" && typeof v !== "function")) {
            if (typeof v === "symbol")
                throw new Error(`a symbol at ${parent}.${key}`);
            return v;
        }
        const path = `${parent}.${key}`;
        const shared = ext.byObject.get(v);
        if (shared !== undefined)
            return { x: shared };
        if (typeof v === "function") {
            if (ext.rebuilt.has(key))
                return undefined;
            throw new Error(`a function that is not shared data at ${path}`);
        }
        const o = v;
        const seen = ids.get(o);
        if (seen !== undefined)
            return { r: seen };
        const id = nodes.length;
        ids.set(o, id);
        nodes.push(null);
        let node;
        if (Array.isArray(o)) {
            if (primitiveArray(o)) {
                const m = memo.get(o)?.src;
                if (m !== undefined && samePrims(m, o)) {
                    node = { k: "P", v: m };
                    sharedBytes += o.length * 8;
                }
                else {
                    const c = o.slice();
                    memo.set(o, { src: c });
                    node = { k: "P", v: c };
                    copiedBytes += o.length * 8;
                }
            }
            else
                node = { k: "a", v: o.map((x, i) => (x !== null && typeof x === "object") || typeof x === "function" || typeof x === "symbol" ? value(x, path, `[${i}]`) : x) };
        }
        else if (ArrayBuffer.isView(o)) {
            const c = o.constructor.name;
            if (!(c in TYPED))
                throw new Error(`a ${c} at ${path}`);
            const m = memo.get(o)?.src;
            if (m !== undefined && sameTyped(m, o)) {
                node = { k: "t", c, v: m };
                sharedBytes += o.byteLength;
            }
            else {
                const copy = o.slice();
                memo.set(o, { src: copy });
                node = { k: "t", c, v: copy };
                copiedBytes += o.byteLength;
            }
        }
        else if (o instanceof Map) {
            node = { k: "m", v: [...o].map(([a, b], i) => [value(a, path, `<k${i}>`), value(b, path, `<v${i}>`)]) };
        }
        else if (o instanceof Set) {
            node = { k: "s", v: [...o].map((x, i) => value(x, path, `<s${i}>`)) };
        }
        else if (o instanceof Date) {
            node = { k: "d", v: o.getTime() };
        }
        else {
            const proto = Object.getPrototypeOf(o);
            let p;
            if (proto === null)
                p = "-";
            else if (proto === Object.prototype)
                p = null;
            else {
                p = proto.constructor?.name ?? "";
                if (ext.classes.get(p) !== proto)
                    throw new Error(`an instance of the unregistered class ${p || "(anonymous)"} at ${path}`);
            }
            const unsaved = proto?.constructor?.unsavedFields ?? [];
            const f = [];
            for (const key of Object.keys(o))
                if (!unsaved.includes(key))
                    f.push([key, value(o[key], path, key)]);
            node = { k: "o", p, f };
        }
        nodes[id] = node;
        return { r: id };
    };
    const r = value(root, "", "state");
    return { root: r, nodes, copiedBytes, sharedBytes };
}
export function thawGraph(g, ext, memo) {
    const built = new Array(g.nodes.length);
    g.nodes.forEach((n, i) => {
        switch (n.k) {
            case "a":
                built[i] = new Array(n.v.length);
                break;
            case "P":
                built[i] = n.v.slice();
                memo?.set(built[i], { src: n.v });
                break;
            case "t":
                built[i] = n.v.slice();
                memo?.set(built[i], { src: n.v });
                break;
            case "m":
                built[i] = new Map();
                break;
            case "s":
                built[i] = new Set();
                break;
            case "d":
                built[i] = new Date(n.v);
                break;
            case "o": {
                if (n.p === null)
                    built[i] = {};
                else if (n.p === "-")
                    built[i] = Object.create(null);
                else {
                    const proto = ext.classes.get(n.p);
                    if (!proto)
                        throw new Error(`unknown class ${n.p}`);
                    built[i] = Object.create(proto);
                }
                break;
            }
        }
    });
    const value = (v) => {
        if (v === null || typeof v !== "object")
            return v;
        const t = v;
        if (t.r !== undefined)
            return built[t.r];
        if (t.x !== undefined) {
            if (!ext.byName.has(t.x))
                throw new Error(`unknown shared data ${t.x}`);
            return ext.byName.get(t.x);
        }
        throw new Error("bad frozen value");
    };
    g.nodes.forEach((n, i) => {
        const b = built[i];
        if (n.k === "a")
            n.v.forEach((x, j) => { b[j] = value(x); });
        else if (n.k === "m")
            for (const [a, c] of n.v)
                b.set(value(a), value(c));
        else if (n.k === "s")
            for (const x of n.v)
                b.add(value(x));
        else if (n.k === "o")
            for (const [key, x] of n.f)
                b[key] = value(x);
    });
    return value(g.root);
}
