export class MemoryStateStorage {
    m = new Map();
    async get(slot) { return this.m.get(slot); }
    async put(slot, rec) { this.m.set(slot, rec); }
    async clear() { this.m.clear(); }
}
const SLOTS = "slots";
export class IdbStateStorage {
    name;
    dbp;
    constructor(name) {
        this.name = name;
    }
    db() {
        this.dbp ??= new Promise((res, rej) => {
            const req = indexedDB.open(this.name, 1);
            req.onupgradeneeded = () => { req.result.createObjectStore(SLOTS); };
            req.onsuccess = () => res(req.result);
            req.onerror = () => rej(req.error);
        });
        return this.dbp;
    }
    async get(slot) {
        const db = await this.db();
        const req = db.transaction(SLOTS).objectStore(SLOTS).get(String(slot));
        return new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
    }
    async put(slot, rec) {
        const db = await this.db();
        const tx = db.transaction(SLOTS, "readwrite");
        tx.objectStore(SLOTS).put(rec, String(slot));
        await new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error ?? new Error("transaction aborted")); });
    }
    async clear() {
        const db = await this.db();
        const tx = db.transaction(SLOTS, "readwrite");
        tx.objectStore(SLOTS).clear();
        await new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error ?? new Error("transaction aborted")); });
    }
}
export function stateStorage(c) {
    return typeof indexedDB !== "undefined" ? new IdbStateStorage(c.state.db) : new MemoryStateStorage();
}
export function slotStatus(rec, c, md5) {
    if (!rec)
        return "empty";
    return rec.format === c.state.format && rec.md5 === md5 && typeof rec.state === "string" ? "usable" : "unusable";
}
export function slotLabel(slot, rec, c, md5) {
    const st = slotStatus(rec, c, md5);
    if (st !== "usable")
        return `${slot}  ${st}`;
    return `${slot}  ${rec.level.name}  ${new Date(rec.savedAt).toLocaleString()}`;
}
export function slotNumbers(c) {
    return Array.from({ length: c.state.slots }, (_, i) => i + 1);
}
