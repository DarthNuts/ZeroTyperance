export const REFUSAL_TEXT = {
    no_room: "no such room",
    room_full: "the room is full",
    wrong_code: "wrong code for this room",
    proto: "another version of the co-op protocol",
    server_full: "the server is busy",
    bad_message: "the server did not understand the page",
    too_big: "a message was too big",
    rate: "too many messages",
};
export function refusalText(reason) {
    return REFUSAL_TEXT[reason] ?? `the server refused (${reason})`;
}
export class ServerRefusal extends Error {
    reason;
    constructor(reason) {
        super(refusalText(reason));
        this.reason = reason;
        this.name = "ServerRefusal";
    }
}
export function normalizeServer(text, c) {
    const page = /^http(s?):\/\/([^/?#]*)/i.exec(text.trim());
    if (page !== null)
        return `ws${page[1].toLowerCase()}://${page[2]}${c.serverPath}`;
    const t = text.trim();
    if (t === "")
        return "";
    const withScheme = /^wss?:\/\//i.test(t) ? t : `ws://${t}`;
    const m = /^(wss?:\/\/)([^/]*)(\/.*)?$/i.exec(withScheme);
    const path = m[3] === undefined || m[3] === "/" ? c.serverPath : m[3];
    return `${m[1].toLowerCase()}${m[2]}${path}`;
}
export function pageServer(page, c) {
    return `${page.protocol === "https:" ? "wss" : "ws"}://${page.host}${c.serverPath}`;
}
export function serverInUse(setting, page, c) {
    const s = normalizeServer(setting, c);
    return s !== "" ? s : page !== null ? pageServer(page, c) : "";
}
export const HTTPS_WS_TEXT = "an https page cannot reach a ws:// server: open the page from the host's address";
export function blockedByHttps(page, url) {
    if (TEST_ONLY_HTTPS.openWs)
        return false;
    return page !== null && page.protocol === "https:" && /^ws:\/\//i.test(url) && !isLoopbackServer(url);
}
export const TEST_ONLY_HTTPS = { openWs: false };
export function isLoopbackServer(url) {
    const h = /^wss?:\/\/(?:[^/?#@]*@)?(\[[^\]]*\]|[^/?#:]*)/i.exec(url);
    const host = h ? h[1].toLowerCase() : "";
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}
export const HTTPS_WSS_TEXT = "this page is loaded over https: the co-op server needs a wss:// address";
export function httpsWssLine(urls) { return `${HTTPS_WSS_TEXT} (${urls.join(", ")})`; }
export const NO_SERVER_TEXT = "no co-op server: type one in Server";
export const HEALTH_PATH = "/health";
export const HEALTH_BODY = "ok";
export async function askHealth(page, ms, fetchFn, timers = { setTimeout: (fn, t) => setTimeout(fn, t), clearTimeout: (h) => clearTimeout(h) }) {
    const abort = typeof AbortController === "function" ? new AbortController() : undefined;
    let h = null;
    const late = new Promise((resolve) => {
        h = timers.setTimeout(() => {
            h = null;
            try {
                abort?.abort();
            }
            catch { }
            resolve(false);
        }, ms);
    });
    const asked = (async () => {
        try {
            const res = await fetchFn(`${page.protocol}//${page.host}${HEALTH_PATH}`, abort ? { signal: abort.signal } : {});
            return res.status === 200 && (await res.text()).trim() === HEALTH_BODY;
        }
        catch {
            return false;
        }
    })();
    try {
        return await Promise.race([asked, late]);
    }
    finally {
        if (h !== null)
            timers.clearTimeout(h);
    }
}
export class Unreachable extends Error {
    url;
    constructor(url) {
        super(`cannot reach the co-op server (${url})`);
        this.url = url;
        this.name = "Unreachable";
    }
}
export const DEFAULT_ROOM_NAME = "Zero Tolerance";
export function cleanRoomName(name, c) {
    if (typeof name !== "string")
        return DEFAULT_ROOM_NAME;
    const kept = Array.from(name.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").trim()).slice(0, c.roomNameMax).join("").trimEnd();
    return kept === "" ? DEFAULT_ROOM_NAME : kept;
}
export function askInfo(url, openSocket) {
    return new Promise((resolve, reject) => {
        const ws = openSocket(url);
        let isOpen = false;
        let done = false;
        const finish = (v) => {
            if (done)
                return;
            done = true;
            try {
                ws.close();
            }
            catch { }
            resolve(v);
        };
        ws.onopen = () => { isOpen = true; ws.send(JSON.stringify({ t: "info" })); };
        ws.onerror = () => { };
        ws.onclose = () => {
            if (done)
                return;
            if (!isOpen) {
                done = true;
                reject(new Unreachable(url));
            }
            else
                finish(null);
        };
        ws.onmessage = (ev) => {
            if (typeof ev.data !== "string")
                return;
            let m;
            try {
                m = JSON.parse(ev.data);
            }
            catch {
                return;
            }
            if (m.t === "info")
                finish(typeof m.computer === "string" ? m.computer : "");
            else if (m.t === "error")
                finish(null);
        };
    });
}
export class RoomLister {
    url;
    openSocket;
    proto;
    ws = null;
    opened = null;
    waiting = [];
    unsupported = false;
    constructor(url, openSocket, proto) {
        this.url = url;
        this.openSocket = openSocket;
        this.proto = proto;
    }
    ask() {
        if (this.unsupported)
            return Promise.resolve(null);
        if (this.ws === null)
            this.connect();
        return this.opened.then(() => new Promise((resolve, reject) => {
            this.waiting.push({ resolve, reject });
            this.ws.send(JSON.stringify({ t: "rooms", proto: this.proto }));
        }));
    }
    close() {
        const ws = this.ws;
        this.ws = null;
        this.opened = null;
        for (const w of this.waiting.splice(0))
            w.resolve([]);
        try {
            ws?.close();
        }
        catch { }
    }
    connect() {
        const ws = this.openSocket(this.url);
        this.ws = ws;
        let isOpen = false;
        this.opened = new Promise((resolve, reject) => {
            ws.onopen = () => { isOpen = true; resolve(); };
            ws.onerror = () => { };
            ws.onclose = () => {
                if (ws !== this.ws)
                    return;
                this.ws = null;
                this.opened = null;
                if (!isOpen)
                    reject(new Unreachable(this.url));
                for (const w of this.waiting.splice(0))
                    w.reject(new Unreachable(this.url));
            };
        });
        this.opened.catch(() => undefined);
        ws.onmessage = (ev) => {
            if (ws !== this.ws || typeof ev.data !== "string")
                return;
            let m;
            try {
                m = JSON.parse(ev.data);
            }
            catch {
                return;
            }
            if (m.t === "rooms" && Array.isArray(m.rooms)) {
                const list = m.rooms.filter((r) => r && typeof r.id === "string")
                    .map((r) => ({ id: r.id, name: typeof r.name === "string" ? r.name : DEFAULT_ROOM_NAME, where: typeof r.where === "string" ? r.where : "", age_s: typeof r.age_s === "number" ? r.age_s : 0 }));
                this.waiting.shift()?.resolve(list);
            }
            else if (m.t === "error" && (m.reason === "bad_message" || m.reason === "proto")) {
                this.unsupported = true;
                this.ws = null;
                this.opened = null;
                for (const w of this.waiting.splice(0))
                    w.resolve(null);
                try {
                    ws.close();
                }
                catch { }
            }
        };
    }
}
export function utf8Length(s) {
    let n = 0;
    for (let i = 0; i < s.length; i++) {
        const u = s.charCodeAt(i);
        if (u < 0x80)
            n += 1;
        else if (u < 0x800)
            n += 2;
        else if (u >= 0xd800 && u <= 0xdbff && i + 1 < s.length) {
            n += 4;
            i++;
        }
        else
            n += 3;
    }
    return n;
}
export class ServerClient {
    o;
    state = "connecting";
    seat = null;
    code = null;
    roomName = null;
    roomId = null;
    urls = [];
    peerPresent = false;
    peerLeftReason = null;
    lastError = null;
    oversize = 0;
    rateQueued = 0;
    c;
    ws;
    clock;
    pending = null;
    signals = [];
    signalListener = null;
    relayIn = [];
    relayArrival = null;
    outQueue = [];
    sentAt = [];
    openWaiters = [];
    constructor(o) {
        this.o = o;
        this.c = o.consts;
        this.ws = o.socket;
        this.clock = o.clock ?? Date.now;
        this.wire(this.ws);
    }
    wire(ws) {
        ws.onopen = () => {
            if (ws !== this.ws)
                return;
            if (this.state === "connecting")
                this.state = "open";
            for (const w of this.openWaiters.splice(0))
                w.resolve();
        };
        ws.onmessage = (ev) => {
            if (ws === this.ws && typeof ev.data === "string")
                this.onFrame(ev.data);
        };
        ws.onerror = () => { };
        ws.onclose = () => {
            if (ws === this.ws)
                this.closed();
        };
    }
    reopen() {
        this.ws = this.o.openSocket();
        this.state = "connecting";
        this.seat = null;
        this.code = null;
        this.roomName = null;
        this.roomId = null;
        this.peerPresent = false;
        this.peerLeftReason = null;
        this.lastError = null;
        this.pending = null;
        this.outQueue.length = 0;
        this.wire(this.ws);
        return this.whenOpen();
    }
    whenOpen() {
        if (this.state === "closed")
            return Promise.reject(new Error("the co-op server could not be reached"));
        if (this.state !== "connecting")
            return Promise.resolve();
        return new Promise((resolve, reject) => { this.openWaiters.push({ resolve, reject }); });
    }
    host(name) {
        return this.begin("host", { t: "host", proto: this.c.serverProtocol, ...(name !== undefined ? { name } : {}) });
    }
    join(code, room) {
        return this.begin("join", { t: "join", proto: this.c.serverProtocol, code, ...(room !== undefined ? { room } : {}) });
    }
    begin(kind, m) {
        if (this.state === "closed" && this.o.openSocket)
            return this.reopen().then(() => this.begin(kind, m));
        if (this.state === "closed")
            return Promise.reject(this.lastError ? new ServerRefusal(this.lastError) : new Error("the co-op server could not be reached"));
        if (this.state !== "open")
            return Promise.reject(new Error("already in a room"));
        this.state = kind === "host" ? "hosting" : "joining";
        return new Promise((resolve, reject) => {
            this.pending = { resolve, reject, kind };
            this.sendNow(JSON.stringify(m));
        });
    }
    sendSignal(data) { this.sendFrame(JSON.stringify({ t: "signal", data })); }
    onSignal(cb) {
        this.signalListener = cb;
        if (cb)
            for (const d of this.signals.splice(0))
                cb(d);
    }
    sendRelay(ch, data) { this.sendFrame(JSON.stringify({ t: "relay", ch, data })); }
    relayTransport() {
        const self = this;
        return {
            get onArrival() { return self.relayArrival; },
            set onArrival(f) { self.relayArrival = f; },
            send: (channel, text) => this.sendRelay(channel === "reliable" ? "r" : "u", text),
            receive: () => { this.pump(); return this.relayIn.splice(0); },
            close: () => this.leave(),
        };
    }
    leave() {
        if (this.state === "closed")
            return;
        this.sendNow(JSON.stringify({ t: "leave" }));
        this.state = "closed";
        this.ws.close();
    }
    pump() {
        while (this.outQueue.length > 0 && this.rateOk())
            this.sendNow(this.outQueue.shift());
    }
    rateOk() {
        const now = this.clock();
        while (this.sentAt.length > 0 && now - this.sentAt[0] >= 1000)
            this.sentAt.shift();
        return this.sentAt.length < this.c.serverRate - 1;
    }
    sendFrame(text) {
        if (this.state === "closed")
            return;
        if (utf8Length(text) > this.c.serverFrameMax) {
            this.oversize++;
            return;
        }
        if (this.outQueue.length === 0 && this.rateOk()) {
            this.sendNow(text);
            return;
        }
        this.rateQueued++;
        this.outQueue.push(text);
        this.pump();
    }
    sendNow(text) {
        if (utf8Length(text) > this.c.serverFrameMax) {
            this.oversize++;
            return;
        }
        this.sentAt.push(this.clock());
        this.ws.send(text);
    }
    onFrame(text) {
        let m;
        try {
            m = JSON.parse(text);
        }
        catch {
            return;
        }
        if (typeof m !== "object" || m === null || typeof m.t !== "string")
            return;
        switch (m.t) {
            case "room":
                if (this.pending?.kind === "host") {
                    this.code = String(m.code);
                    this.roomName = typeof m.name === "string" ? m.name : null;
                    this.roomId = typeof m.id === "string" ? m.id : null;
                    this.urls = Array.isArray(m.urls) ? m.urls.filter((u) => typeof u === "string") : [];
                    this.seat = 0;
                    this.state = "in_room";
                    this.settle(null, { code: this.code, seat: 0 });
                }
                break;
            case "joined":
                if (this.pending?.kind === "join") {
                    this.code = String(m.code);
                    this.roomName = typeof m.name === "string" ? m.name : null;
                    this.seat = 1;
                    this.peerPresent = true;
                    this.state = "in_room";
                    this.settle(null, { code: this.code, seat: 1 });
                }
                break;
            case "peer":
                this.peerPresent = true;
                this.peerLeftReason = null;
                this.o.onPeer?.();
                break;
            case "peer_left": {
                const r = (m.reason === "leave" || m.reason === "closed" || m.reason === "timeout" ? m.reason : "closed");
                this.peerPresent = false;
                this.peerLeftReason = r;
                this.o.onPeerLeft?.(r);
                if (this.seat === 1)
                    this.endSocket();
                break;
            }
            case "signal":
                if (this.signalListener)
                    this.signalListener(m.data);
                else
                    this.signals.push(m.data);
                break;
            case "relay":
                if (typeof m.data === "string") {
                    this.relayIn.push(m.data);
                    this.relayArrival?.();
                }
                break;
            case "error": {
                const reason = String(m.reason);
                this.lastError = reason;
                const text = refusalText(reason);
                this.o.onError?.(reason, text);
                if (this.pending && reason !== "rate")
                    this.settle(new ServerRefusal(reason));
                if (reason !== "rate")
                    this.endSocket();
                break;
            }
            default: break;
        }
    }
    settle(err, v) {
        const p = this.pending;
        this.pending = null;
        if (!p)
            return;
        if (err) {
            if (this.state === "hosting" || this.state === "joining")
                this.state = "open";
            p.reject(err);
        }
        else
            p.resolve(v);
    }
    endSocket() {
        if (this.state === "closed")
            return;
        this.state = "closed";
        try {
            this.ws.close();
        }
        catch { }
        for (const w of this.openWaiters.splice(0))
            w.reject(new Error("the co-op server closed the connection"));
        this.o.onClose?.();
    }
    closed() {
        if (this.state === "closed")
            return;
        const wasConnecting = this.state === "connecting";
        this.state = "closed";
        if (this.pending)
            this.settle(new ServerRefusal(this.lastError ?? "closed"));
        for (const w of this.openWaiters.splice(0))
            w.reject(new Error(wasConnecting ? "the co-op server could not be reached" : "the co-op server closed the connection"));
        this.o.onClose?.();
    }
}
