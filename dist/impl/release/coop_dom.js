import { CoopPage } from "./coop_page.js";
import { startCoopLive } from "./coop_live.js";
import { stepPace } from "./scheduler.js";
import { roomCode } from "../net/rollback.js";
import { broadcastTransport } from "../net/transport.js";
import { NO_SERVER_TEXT, httpsWssLine, DEFAULT_ROOM_NAME, RoomLister, ServerClient, ServerRefusal, Unreachable, askInfo, blockedByHttps, normalizeServer, serverInUse } from "../net/server_client.js";
import { openSessionTransport } from "../net/webrtc_transport.js";
import { iceServers } from "../net/stun_config.js";
import { PASSWORD_LENGTH, normalizeEntry } from "./passwords.js";
export const CHARACTER_NAMES = Object.freeze(["Ishii", "Haile", "Wolf", "Ramos", "Gjoerup"]);
const REAL_TIMERS = { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (h) => clearTimeout(h) };
const LOBBY_ASK_MS = 250;
const LOBBY_ASKS = 8;
export function localConnector(c, rand, timers = REAL_TIMERS, BC = BroadcastChannel) {
    const lobbyName = (code) => `zt-lobby-${code}`;
    return {
        host: async (name) => {
            const code = roomCode(c, rand);
            const lobby = new BC(lobbyName(code));
            let guest = null;
            let tp = null;
            let resolvePeer;
            const peer = new Promise((r) => { resolvePeer = r; });
            lobby.onmessage = (ev) => {
                const m = ev.data;
                if (!m || m.t !== "join")
                    return;
                if (guest !== null && guest !== m.id) {
                    lobby.postMessage({ t: "full", id: m.id });
                    return;
                }
                if (tp === null) {
                    guest = m.id;
                    tp = broadcastTransport(code, 0);
                    resolvePeer(tp);
                }
                lobby.postMessage({ t: "welcome", id: m.id });
            };
            return { code, name: name ?? DEFAULT_ROOM_NAME, peer, cancel: () => { lobby.close(); } };
        },
        join: (codeText) => new Promise((resolve, reject) => {
            const code = codeText.trim().toUpperCase();
            const tp = broadcastTransport(code, 1);
            const lobby = new BC(lobbyName(code));
            const id = String(Math.floor(rand() * 1e9)) + String(Math.floor(rand() * 1e9));
            let asks = 0;
            let timer = null;
            const done = () => {
                if (timer !== null)
                    timers.clearTimeout(timer);
                lobby.close();
            };
            lobby.onmessage = (ev) => {
                const m = ev.data;
                if (!m || m.id !== id)
                    return;
                if (m.t === "welcome") {
                    done();
                    resolve(tp);
                }
                else if (m.t === "full") {
                    done();
                    tp.close();
                    reject(new Error("the room is full"));
                }
            };
            const ask = () => {
                if (asks >= LOBBY_ASKS) {
                    done();
                    tp.close();
                    reject(new Error("no such room"));
                    return;
                }
                asks++;
                lobby.postMessage({ t: "join", id });
                timer = timers.setTimeout(ask, LOBBY_ASK_MS);
            };
            ask();
        }),
    };
}
export function onlineConnector(url, settings, c, Socket = WebSocket, limit) {
    const ice = iceServers(c, { server: url, stun: settings.net.stun });
    const reach = (client, ws) => new Promise((resolve, reject) => {
        let h = null;
        let settled = false;
        const done = (ok) => {
            if (settled)
                return;
            settled = true;
            if (h !== null)
                limit.timers.clearTimeout(h);
            if (ok)
                resolve();
            else
                reject(new Unreachable(url));
        };
        if (limit)
            h = limit.timers.setTimeout(() => {
                h = null;
                done(false);
                try {
                    ws.close();
                }
                catch { }
            }, limit.ms);
        client.whenOpen().then(() => done(true), () => done(false));
    });
    let lister = null;
    return {
        server: url,
        host: async (name) => {
            let arrived;
            const peerHere = new Promise((r) => { arrived = r; });
            let onPeer;
            const ws = new Socket(url);
            const client = new ServerClient({ consts: c, socket: ws, openSocket: () => new Socket(url), onPeer: () => { onPeer?.(); } });
            onPeer = arrived;
            await reach(client, ws);
            const { code } = await client.host(name);
            const peer = peerHere.then(() => openSessionTransport(client, 0, ice, { consts: c })).then((s) => Object.assign(s.transport, { path: s.kind }));
            return { code, id: client.roomId ?? "", name: client.roomName ?? name, urls: [...client.urls], peer, cancel: () => client.leave() };
        },
        join: async (code, room) => {
            const ws = new Socket(url);
            const client = new ServerClient({ consts: c, socket: ws, openSocket: () => new Socket(url) });
            await reach(client, ws);
            await client.join(code.trim(), room);
            const s = await openSessionTransport(client, 1, ice, { consts: c });
            return Object.assign(s.transport, { path: s.kind });
        },
        rooms: () => { lister ??= new RoomLister(url, (u) => new Socket(u), c.serverProtocol); return lister.ask(); },
        info: () => new Promise((resolve, reject) => {
            let h = null;
            let done = false;
            let sock = null;
            if (limit)
                h = limit.timers.setTimeout(() => {
                    h = null;
                    if (done)
                        return;
                    done = true;
                    try {
                        sock?.close();
                    }
                    catch { }
                    reject(new Unreachable(url));
                }, limit.ms);
            askInfo(url, (u) => (sock = new Socket(u))).then((v) => {
                if (done)
                    return;
                done = true;
                if (h !== null)
                    limit.timers.clearTimeout(h);
                resolve(v);
            }, (e) => {
                if (done)
                    return;
                done = true;
                if (h !== null)
                    limit.timers.clearTimeout(h);
                reject(e);
            });
        }),
        closeRooms: () => { lister?.close(); lister = null; },
    };
}
export function failureWords(err) {
    if (err instanceof ServerRefusal)
        return err.message;
    return err instanceof Error ? err.message : String(err);
}
export function roomRow(r) {
    return { label: r.name, value: `${r.where !== "" ? `on ${r.where}, ` : ""}waiting ${r.age_s} s` };
}
export function hostUrlsLine(urls) { return `or your partner opens ${urls.join("  ")}`; }
export const CODE_ENTRY_TEXT = "Type the room code the host tells you";
export const NO_ROOM_TEXT = "no open game on this network";
export function normalizeCode(text) {
    return text.toUpperCase().replace(/[\s-]+/g, "");
}
export function hostScreenLine(screen) {
    switch (screen) {
        case null: return "Connecting to the host";
        case "title": return "The host is in the title menu";
        case "options": return "The host is in the options";
        case "password": return "The host is entering a password";
        case "starting": return "The host is starting the game";
    }
}
export const SPINNER_TURN_MS = 1000;
export function pacedCore(app, core, start) {
    core.setPace?.(speedPace(app, start.options["speed"]));
    return core;
}
export function speedPace(app, speed) {
    const sp = speed;
    const mode = sp?.mode === "custom" ? "custom" : "original";
    return stepPace(app, mode, typeof sp?.custom_steps === "number" ? sp.custom_steps : app.speed.customDefault);
}
export const HOST_ROW = 0, JOIN_ROW = 1, SERVER_ROW = 2;
export const TEST_ONLY_COOP_DOM = { ownAlways: false };
export const DEFAULT_FALLBACK_TEXT = "then this page's own server";
export function defaultServerText(coopServer) { return `${coopServer} ${DEFAULT_FALLBACK_TEXT}`; }
export function serverHostText(url) {
    const m = /^wss?:\/\/(?:[^/?#@]*@)?([^/?#]+)/i.exec(url);
    return m ? m[1] : "";
}
export function createCoopPage(deps) {
    let role = null;
    let phase = "idle";
    let view = "main";
    let hostStart = null;
    let pwCell = [];
    let freeEntry = null;
    const pc = deps.passwordChoice;
    function chooseStart(code) {
        if (code === null)
            hostStart = null;
        else {
            const t = pc?.check(code) ?? null;
            if (t === null)
                return false;
            hostStart = { code, name: pc.levelName(t) };
        }
        view = "name";
        freeEntry = null;
        note = "";
        deps.requestRender();
        return true;
    }
    function openChooser() {
        view = "password";
        pwCell = [];
        freeEntry = null;
        note = "";
        if (pc?.rows() === null && pc.load)
            void pc.load().then(() => deps.requestRender(), () => deps.requestRender());
        deps.requestRender();
    }
    let roomName = DEFAULT_ROOM_NAME;
    let nameTyped = false;
    let infoToken = 0;
    let shownName = "";
    let roomId = "";
    let entry = null;
    let rooms = null;
    let roomServer = new Map();
    let unlisted = false;
    let sources = [];
    let listTimer = null;
    let listToken = 0;
    let hostUrls = [];
    const timers = deps.timers ?? REAL_TIMERS;
    const pageLoc = () => {
        if (deps.page !== undefined)
            return deps.page;
        const g = globalThis.location;
        return g ? { protocol: g.protocol, host: g.host } : null;
    };
    const ownOrTyped = () => serverInUse(deps.getSettings().net.server, pageLoc(), deps.net);
    const defaultOn = () => deps.app.coopServer !== "" && normalizeServer(deps.getSettings().net.server, deps.net) === "";
    let own = deps.health ? "unknown" : "yes";
    let ownAsk = null;
    const emptyRow = () => normalizeServer(deps.getSettings().net.server, deps.net) === "";
    const ownPending = () => own === "unknown" && emptyRow() && pageLoc() !== null;
    function askOwn() {
        ownAsk ??= (TEST_ONLY_COOP_DOM.ownAlways ? Promise.resolve(true) : deps.health().catch(() => false)).then((ok) => { own = ok ? "yes" : "no"; deps.requestRender(); });
        return ownAsk;
    }
    const servers = () => {
        const typed = !emptyRow();
        if (typed)
            return [ownOrTyped()];
        if (own === "yes") {
            const mine = ownOrTyped();
            if (!defaultOn())
                return [mine];
            return mine === "" || mine === deps.app.coopServer ? [deps.app.coopServer] : [deps.app.coopServer, mine];
        }
        return defaultOn() ? [deps.app.coopServer] : [];
    };
    const inUse = () => servers()[0] ?? "";
    const split = (urls) => ({
        open: urls.filter((u) => !blockedByHttps(pageLoc(), u)), blocked: urls.filter((u) => blockedByHttps(pageLoc(), u)),
    });
    const noneLine = (blocked) => blocked.length > 0 ? httpsWssLine(blocked) : NO_SERVER_TEXT;
    const connectorFor = (url) => defaultOn() && url === deps.app.coopServer ? deps.connector(url, { ms: deps.net.serverReachMs, timers }) : deps.connector(url);
    let via = "";
    let code = "";
    let note = "";
    let liveH = null;
    let transportH = null;
    let cancelRoom = null;
    let token = 0;
    let selfLeft = false;
    function serverRowText() {
        if (ownPending())
            void askOwn();
        const list = servers();
        if (defaultOn())
            return own === "yes" ? defaultServerText(deps.app.coopServer) : deps.app.coopServer;
        if (list.length === 0)
            return own === "unknown" ? "" : "(none)";
        return list[0] || "(the page's own server)";
    }
    const coop = () => liveH?.coop ?? null;
    const name = (i) => deps.characterNames[i] ?? CHARACTER_NAMES[i] ?? "partner";
    function status() {
        const cp = coop();
        if (!cp && note === "" && phase === "idle" && own === "no" && servers().length === 0)
            return NO_SERVER_TEXT;
        const through = serverHostText(via);
        if (cp)
            return through !== "" ? `${cp.statusLine} (through ${through})` : cp.statusLine;
        return note;
    }
    function fail(err) {
        note = err instanceof Unreachable ? err.message : `refused: ${failureWords(err)}`;
        phase = "idle";
        role = null;
        cancelRoom?.();
        cancelRoom = null;
        deps.requestRender();
    }
    function begin(transport, seat, hostCode) {
        const s = deps.getSettings();
        code = hostCode;
        transportH = transport;
        closeJoinPage();
        let shownTold = false;
        deps.sessionAudio?.(seat);
        const tellShown = () => {
            if (!shownTold && liveH && phase === "open") {
                shownTold = true;
                phase = "session";
                deps.onSessionStart(liveH);
                deps.requestRender();
            }
        };
        liveH = startCoopLive({
            ...deps.live,
            drawScreen: (pic) => { tellShown(); deps.live.drawScreen?.(pic); },
            consts: deps.app,
            path: () => transport.path ?? "direct",
            speed: { mode: s.speed.mode, custom_steps: s.speed.custom_steps },
            characterName: name,
            makePage: (hooks) => {
                const cp = new CoopPage({
                    consts: deps.net, hello: deps.hello, clock: hooks.clock, transport, seat, makeCore: (start) => pacedCore(deps.app, deps.makeCore(start), start), ...(deps.scheme ? { scheme: deps.scheme() } : {}),
                    onDraw: hooks.onDraw, onEffect: hooks.onEffect, onAudio: hooks.onAudio,
                    screens: deps.screens,
                    screenPace: (start) => speedPace(deps.app, start ? start.options["speed"] : deps.getSettings().speed),
                    startWith: () => ({ settings: deps.getSettings(), seed: deps.seed() }),
                    ...(deps.onScreenEvents ? { onScreenEvents: deps.onScreenEvents } : {}),
                    ...(deps.onConfirmed ? { onConfirmed: (step, saved) => deps.onConfirmed(seat, step, saved) } : {}),
                });
                cp.code = hostCode;
                return cp;
            },
            onLine: (l) => { deps.onLine?.(l); },
            onStatus: () => {
                const cp = coop();
                if (cp && cp.screenPicture() !== null)
                    tellShown();
                deps.requestRender();
            },
            onStarted: () => { tellShown(); deps.requestRender(); },
            onEnd: (reason) => { phase = "over"; deps.onSessionEnd?.(reason, !selfLeft && liveH !== null && liveH.coop.page.partnerLost); deps.requestRender(); },
            ...(deps.onGameOver ? { onGameOver: deps.onGameOver } : {}),
        });
        phase = "open";
        note = "";
        deps.requestRender();
    }
    async function open(as, only, listedId) {
        if (phase !== "idle")
            return;
        if (as === "join" && code === "") {
            note = "type the room code into the Join row";
            deps.requestRender();
            return;
        }
        if (only === undefined && ownPending()) {
            await askOwn();
            if (phase !== "idle")
                return;
        }
        const { open: tries, blocked } = split(only !== undefined ? [only] : servers());
        if (tries.length === 0) {
            note = noneLine(blocked);
            deps.requestRender();
            return;
        }
        const mine = ++token;
        roomId = "";
        shownName = as === "join" && entry !== null && listedId === entry.id ? entry.name : "";
        role = as;
        phase = "connecting";
        note = "connecting";
        hostUrls = [];
        via = "";
        deps.requestRender();
        const unreached = [...blocked];
        let refusal = null;
        try {
            for (const url of tries) {
                const conn = only !== undefined ? deps.connector(url) : connectorFor(url);
                if (as === "host") {
                    let h;
                    try {
                        h = await conn.host(roomName);
                    }
                    catch (err) {
                        if (mine !== token)
                            return;
                        if (err instanceof Unreachable) {
                            unreached.push(url);
                            continue;
                        }
                        throw err;
                    }
                    if (mine !== token) {
                        h.cancel();
                        return;
                    }
                    via = conn.server ?? "";
                    code = h.code;
                    shownName = h.name ?? roomName;
                    roomId = h.id ?? "";
                    hostUrls = h.urls ?? [];
                    note = "waiting for the partner";
                    cancelRoom = h.cancel;
                    deps.requestRender();
                    const tp = await h.peer;
                    if (mine !== token) {
                        tp.close();
                        return;
                    }
                    begin(tp, 0, h.code);
                    return;
                }
                let tp;
                try {
                    tp = await conn.join(code, listedId);
                }
                catch (err) {
                    if (mine !== token)
                        return;
                    if (err instanceof Unreachable) {
                        unreached.push(url);
                        continue;
                    }
                    if (err instanceof ServerRefusal && err.reason === "no_room") {
                        refusal = err;
                        continue;
                    }
                    throw err;
                }
                if (mine !== token) {
                    tp.close();
                    return;
                }
                via = conn.server ?? "";
                begin(tp, 1, code);
                return;
            }
            throw refusal ?? new Unreachable(unreached.join(", "));
        }
        catch (err) {
            if (mine !== token)
                return;
            fail(err);
            if (err === refusal && defaultOn() && unreached.includes(deps.app.coopServer)) {
                note = `${note} (cannot reach ${deps.app.coopServer})`;
                deps.requestRender();
            }
        }
    }
    function merge() {
        const seen = new Map();
        const out = [];
        let any = false;
        for (const s of sources) {
            if (s.rooms === null)
                continue;
            any = true;
            for (const r of s.rooms) {
                const k = r.id;
                if (seen.has(k))
                    continue;
                seen.set(k, s.url);
                out.push(r);
            }
        }
        rooms = any ? out : null;
        roomServer = seen;
        unlisted = sources.length > 0 && sources.every((s) => s.unlisted);
    }
    function listLine() {
        if (sources.length < 2)
            return "";
        if (sources.every((x) => x.unreached))
            return new Unreachable(sources.map((x) => x.url).join(", ")).message;
        const dflt = defaultOn() ? sources.find((x) => x.url === deps.app.coopServer) : undefined;
        return dflt !== undefined && dflt.unreached ? new Unreachable(dflt.url).message : "";
    }
    function poll() {
        listTimer = null;
        if (view !== "join" && view !== "entry")
            return;
        const mine = listToken;
        if (phase === "idle") {
            for (const s of sources) {
                if (s.unlisted || !s.conn.rooms)
                    continue;
                s.conn.rooms().then((list) => {
                    if (mine !== listToken)
                        return;
                    s.unreached = false;
                    if (list === null) {
                        s.unlisted = true;
                        s.rooms = null;
                    }
                    else {
                        s.rooms = list;
                    }
                    merge();
                    const line = listLine();
                    if (line !== "" && phase === "idle" && (note === "" || note.startsWith("cannot reach")))
                        note = line;
                    else if (line === "" && note.startsWith("cannot reach"))
                        note = "";
                    deps.requestRender();
                }, (err) => {
                    if (mine !== listToken)
                        return;
                    s.unreached = true;
                    s.rooms = null;
                    merge();
                    if (phase === "idle") {
                        if (sources.length === 1)
                            note = failureWords(err);
                        else if (sources.every((x) => x.unreached))
                            note = listLine();
                        else {
                            const line = listLine();
                            if (line !== "" && (note === "" || note.startsWith("cannot reach")))
                                note = line;
                        }
                    }
                    deps.requestRender();
                });
            }
        }
        listTimer = timers.setTimeout(poll, deps.net.roomListMs);
    }
    function openNamePage() {
        view = "name";
        hostStart = null;
        roomName = DEFAULT_ROOM_NAME;
        nameTyped = false;
        note = "";
        const mine = ++infoToken;
        deps.requestRender();
        const ask = (i) => {
            if (ownPending()) {
                void askOwn().then(() => ask(i));
                return;
            }
            const urls = split(servers()).open;
            if (i >= urls.length || mine !== infoToken)
                return;
            const conn = connectorFor(urls[i]);
            if (!conn.info)
                return;
            conn.info().then((computer) => {
                if (mine !== infoToken || view !== "name" || nameTyped || phase !== "idle")
                    return;
                roomName = computer !== null && computer !== "" ? computer : DEFAULT_ROOM_NAME;
                deps.requestRender();
            }, () => { ask(i + 1); });
        };
        ask(0);
    }
    function openJoinPage() {
        closeJoinPage();
        view = "join";
        rooms = null;
        roomServer = new Map();
        unlisted = false;
        note = "";
        if (ownPending()) {
            const mine = listToken;
            deps.requestRender();
            void askOwn().then(() => {
                if (mine === listToken && view === "join" && sources.length === 0)
                    openJoinPage();
            });
            return;
        }
        const { open: urls, blocked } = split(servers());
        if (urls.length === 0) {
            note = noneLine(blocked);
            deps.requestRender();
            return;
        }
        sources = urls.map((url) => ({ url, conn: deps.connector(url), rooms: null, unlisted: false, unreached: false }));
        deps.requestRender();
        poll();
    }
    function closeJoinPage() {
        listToken++;
        if (listTimer !== null)
            timers.clearTimeout(listTimer);
        listTimer = null;
        for (const s of sources)
            s.conn.closeRooms?.();
        sources = [];
        view = "main";
        entry = null;
    }
    function keepServer(text) {
        deps.saveServer?.(normalizeServer(text, deps.net));
        note = "";
        deps.requestRender();
    }
    function leave() {
        token++;
        cancelRoom?.();
        cancelRoom = null;
        if (liveH) {
            if (phase === "session") {
                selfLeft = true;
                liveH.leave();
            }
            else {
                liveH.stop();
                liveH = null;
                deps.sessionAudio?.(null);
            }
        }
        if (phase !== "session") {
            phase = "idle";
            note = "";
            role = null;
        }
        deps.requestRender();
    }
    function quit() {
        token++;
        closeJoinPage();
        cancelRoom?.();
        cancelRoom = null;
        if (liveH) {
            liveH.leave();
            liveH.stop();
            liveH = null;
            deps.sessionAudio?.(null);
        }
        transportH?.close();
        transportH = null;
        phase = "idle";
        role = null;
        note = "";
    }
    const idle = () => phase === "idle";
    const inGame = () => phase === "session" || (phase === "over" && liveH !== null && liveH.coop.page.core !== null);
    let serverText = null;
    const busyLabel = () => (phase === "session" || phase === "over" ? "Leave" : "Cancel");
    return {
        get phase() { return phase; },
        get inSession() { return phase === "session" || (phase === "over" && liveH !== null && liveH.coop.page.core !== null); },
        get code() { return code; },
        get hostUrls() { return hostUrls.length > 0 ? hostUrlsLine(hostUrls) : ""; },
        status,
        waitingScreen(nowMs) {
            if (role !== "join" || (phase !== "connecting" && phase !== "open"))
                return null;
            const cp = coop();
            const turn = ((nowMs % SPINNER_TURN_MS) + SPINNER_TURN_MS) % SPINNER_TURN_MS;
            return { heading: "Waiting for the host", line: hostScreenLine(cp ? cp.hostScreen : null), angle: (turn * 360) / SPINNER_TURN_MS, row: busyLabel() };
        },
        setCode(text) {
            if (idle())
                code = normalizeCode(text);
        },
        joinCode: () => {
            if (view === "entry" && entry !== null)
                void open("join", entry.url, entry.id);
            else
                void open("join");
        },
        setServer: (text) => {
            if (idle()) {
                serverText = null;
                keepServer(text);
            }
        },
        server: inUse,
        get joinPage() { return view === "join"; },
        rooms: () => rooms,
        back() {
            if (!idle() || view === "main")
                return false;
            if (view === "password") {
                view = "name";
                freeEntry = null;
            }
            else if (view === "name") {
                view = "main";
                infoToken++;
            }
            else if (view === "entry") {
                view = "join";
                entry = null;
                code = "";
            }
            else
                closeJoinPage();
            note = "";
            deps.requestRender();
            return true;
        },
        setRoomName(text) {
            if (idle() && view === "name") {
                roomName = text;
                nameTyped = true;
            }
        },
        get roomName() { return roomName; },
        get hostStart() { return hostStart; },
        setFreeEntry(text) {
            if (view === "password") {
                freeEntry = text === null ? null : normalizeEntry(text);
                deps.requestRender();
            }
        },
        playFreeEntry() { return view === "password" && freeEntry !== null && chooseStart(freeEntry); },
        pickCell(index, id) {
            if (view === "password" && index >= 1) {
                pwCell[index - 1] = id;
                deps.requestRender();
            }
        },
        get view() { return view; },
        get shownName() { return shownName; },
        get roomId() { return roomId; },
        live: () => liveH,
        leave,
        quit,
        items() {
            if (!idle() && role !== null) {
                const room = { label: busyLabel(), value: shownName !== "" ? `room ${shownName}` : code === "" ? "(opening the room)" : `room ${code}` };
                return inGame() ? [room, { label: "Host a game", value: "ends this game" }, { label: "Join a game", value: "ends this game" }] : [room];
            }
            if (view === "name")
                return [{ label: "Room name", value: roomName }, { label: "Password", value: hostStart === null ? "New game" : `${hostStart.code}  ${hostStart.name}` }, { label: "Open room", value: "" }];
            if (view === "password") {
                const rows = pc?.rows() ?? null;
                const slots = pc?.saved() ?? [];
                const out = [{ label: "New game", value: "" }];
                if (rows === null)
                    return [...out, { label: "Loading the list...", value: "" }];
                rows.forEach((r, i) => {
                    const saved = `Saved ${slots[i] || "-"}`, def = `Default ${r.code}`;
                    const sv = (pwCell[i] ?? "default") === "saved";
                    out.push({ label: r.name, value: sv ? `[${saved}]  ${def}` : `${saved}  [${def}]`, group: `Episode ${r.episode + 1}`, cells: [{ id: "saved", text: sv ? `[${saved}]` : saved }, { id: "default", text: sv ? def : `[${def}]` }] });
                });
                for (const x of pc.extras())
                    out.push({ label: `${x.code} (${pc.levelName(x)})`, value: x.code, group: "Extra codes" });
                out.push({ label: "Free entry...", value: freeEntry ?? "" });
                return out;
            }
            if (view === "entry")
                return [{ label: "Room code", value: code || "(type the room code)" }];
            if (view === "join") {
                const rows = rooms === null ? [] : rooms.length === 0 ? [{ label: NO_ROOM_TEXT, value: "" }] : rooms.map(roomRow);
                rows.push({ label: "Room code", value: code || "(type the room code)" });
                return rows;
            }
            return [
                { label: "Host a game", value: "" },
                { label: "Join a game", value: "" },
                { label: "Server", value: serverRowText() },
            ];
        },
        adjust(index, _delta, chosen) {
            if (!chosen)
                return;
            if (!idle()) {
                if (index === 0)
                    leave();
                else if (inGame() && (index === 1 || index === 2)) {
                    quit();
                    deps.onSessionDropped?.();
                    deps.requestRender();
                    if (index === 1)
                        openNamePage();
                    else
                        openJoinPage();
                }
                return;
            }
            if (view === "name") {
                if (index === 0 || index === 2)
                    void open("host");
                else if (index === 1 && pc !== undefined)
                    openChooser();
                return;
            }
            if (view === "password") {
                if (index === 0) {
                    if (chosen)
                        chooseStart(null);
                    return;
                }
                const rows = pc?.rows() ?? null;
                if (rows === null)
                    return;
                const i = index - 1;
                if (i < rows.length) {
                    if (!chosen) {
                        pwCell[i] = (pwCell[i] ?? "default") === "saved" ? "default" : "saved";
                        deps.requestRender();
                        return;
                    }
                    const code = (pwCell[i] ?? "default") === "saved" ? pc.saved()[i] ?? "" : rows[i].code;
                    if (code !== "")
                        chooseStart(code);
                }
                else if (i < rows.length + pc.extras().length) {
                    if (chosen)
                        chooseStart(pc.extras()[i - rows.length].code);
                }
                else if (chosen) {
                    freeEntry = freeEntry === null ? "" : null;
                    deps.requestRender();
                }
                return;
            }
            if (view === "entry") {
                if (index === 0 && entry !== null)
                    void open("join", entry.url, entry.id);
                return;
            }
            if (view === "join") {
                const listed = rooms ?? [];
                if (index < listed.length) {
                    const r = listed[index];
                    entry = { id: r.id, name: r.name, url: roomServer.get(r.id) };
                    view = "entry";
                    code = "";
                    note = "";
                    deps.requestRender();
                }
                else if (index === (rooms === null ? 0 : Math.max(1, listed.length)))
                    void open("join");
                return;
            }
            if (index === HOST_ROW)
                openNamePage();
            else if (index === JOIN_ROW)
                openJoinPage();
            else if (index === SERVER_ROW) {
                const t = serverText ?? deps.getSettings().net.server;
                serverText = null;
                keepServer(t);
            }
        },
        renderExtra(panel, tiles = []) {
            const into = (index, only, ...els) => {
                const tile = tiles[index];
                for (const el of els)
                    el.addEventListener("click", (ev) => ev.stopPropagation());
                if (!tile) {
                    panel.append(...els);
                    return;
                }
                tile.className += only ? " zt-field zt-fieldonly" : " zt-field";
                tile.append(...els);
            };
            if (role === "host" && code !== "" && (phase === "connecting" || phase === "open")) {
                if (shownName !== "") {
                    const nm = document.createElement("div");
                    nm.style.cssText = "font:bold 22px sans-serif;margin:12px 0 0";
                    nm.textContent = shownName;
                    panel.appendChild(nm);
                }
                const big = document.createElement("div");
                big.style.cssText = "font:bold 48px monospace;letter-spacing:.2em;margin:12px 0 4px";
                big.textContent = code;
                panel.appendChild(big);
                const tell = document.createElement("div");
                tell.className = "zt-note";
                tell.textContent = "tell it to your partner";
                panel.appendChild(tell);
                if (hostUrls.length > 0) {
                    const urls = document.createElement("div");
                    urls.className = "zt-note";
                    urls.textContent = hostUrlsLine(hostUrls);
                    panel.appendChild(urls);
                }
            }
            if (idle() && view === "main") {
                const input = document.createElement("input");
                input.type = "text";
                input.value = serverText ?? deps.getSettings().net.server;
                input.size = 40;
                input.placeholder = `co-op server (empty: ${deps.app.coopServer !== "" ? (own === "yes" ? defaultServerText(deps.app.coopServer) : deps.app.coopServer) : own !== "yes" ? "none" : serverInUse("", pageLoc(), deps.net) || "the page's own"})`;
                input.spellcheck = false;
                input.autocomplete = "off";
                input.addEventListener("input", () => { serverText = input.value; });
                input.addEventListener("keydown", (ev) => {
                    ev.stopPropagation();
                    if (ev.key === "Enter") {
                        serverText = null;
                        keepServer(input.value);
                    }
                });
                into(SERVER_ROW, false, input);
            }
            if (idle() && view === "name") {
                const input = document.createElement("input");
                input.type = "text";
                input.value = roomName;
                input.maxLength = deps.net.roomNameMax;
                input.size = deps.net.roomNameMax + 2;
                input.placeholder = "room name";
                input.spellcheck = false;
                input.autocomplete = "off";
                input.addEventListener("input", () => { roomName = input.value; nameTyped = true; });
                input.addEventListener("keydown", (ev) => {
                    if (ev.key === "Escape")
                        return;
                    ev.stopPropagation();
                    if (ev.key === "Enter") {
                        roomName = input.value;
                        void open("host");
                    }
                });
                into(0, true, input);
                setTimeout(() => {
                    input.focus();
                    if (!nameTyped)
                        input.select();
                }, 0);
            }
            if (idle() && view === "password" && freeEntry !== null && pc !== undefined) {
                const input = document.createElement("input");
                input.type = "text";
                input.maxLength = PASSWORD_LENGTH;
                input.value = freeEntry;
                input.size = 14;
                input.spellcheck = false;
                input.autocomplete = "off";
                const verdict = document.createElement("div");
                verdict.className = "zt-note";
                const play = document.createElement("button");
                play.textContent = "Play";
                const saveBtn = document.createElement("button");
                saveBtn.textContent = "Save";
                const judge = () => {
                    const t = pc.check(freeEntry ?? "");
                    verdict.textContent = t ? `Accepted: ${pc.levelName(t)}` : "The game refuses this password.";
                    play.disabled = saveBtn.disabled = t === null;
                    return t;
                };
                input.addEventListener("input", () => {
                    const n = normalizeEntry(input.value);
                    if (n !== input.value)
                        input.value = n;
                    freeEntry = n;
                    judge();
                });
                input.addEventListener("keydown", (ev) => {
                    if (ev.key === "Escape")
                        return;
                    ev.stopPropagation();
                    if (ev.key === "Enter" && judge())
                        chooseStart(freeEntry ?? "");
                });
                play.addEventListener("click", () => {
                    if (judge())
                        chooseStart(freeEntry ?? "");
                });
                saveBtn.addEventListener("click", () => {
                    const t = judge();
                    if (t && pc.store) {
                        note = pc.store(freeEntry ?? "", t) ? `Saved for ${pc.levelName(t)}.` : "No level row for this password.";
                        deps.requestRender();
                    }
                });
                into(tiles.length - 1, false, input, play, saveBtn, verdict);
                judge();
                setTimeout(() => input.focus(), 0);
            }
            if (idle() && view === "entry" && entry !== null) {
                const nm = document.createElement("div");
                nm.style.cssText = "font:bold 22px sans-serif;margin:12px 0 0";
                nm.textContent = entry.name;
                const line = document.createElement("div");
                line.className = "zt-note";
                line.textContent = CODE_ENTRY_TEXT;
                const input = document.createElement("input");
                input.type = "text";
                input.value = code;
                input.size = deps.net.roomCodeLen + 4;
                input.placeholder = "room code";
                input.spellcheck = false;
                input.autocomplete = "off";
                const target = entry;
                input.addEventListener("input", () => { code = normalizeCode(input.value); });
                input.addEventListener("keydown", (ev) => {
                    if (ev.key === "Escape")
                        return;
                    ev.stopPropagation();
                    if (ev.key === "Enter") {
                        code = normalizeCode(input.value);
                        void open("join", target.url, target.id);
                    }
                });
                panel.append(nm, line);
                into(0, true, input);
                setTimeout(() => input.focus(), 0);
            }
            if (idle() && view === "join") {
                const input = document.createElement("input");
                input.type = "text";
                input.value = code;
                input.size = deps.net.roomCodeLen + 4;
                input.placeholder = "room code";
                input.spellcheck = false;
                input.autocomplete = "off";
                input.addEventListener("input", () => { code = normalizeCode(input.value); });
                input.addEventListener("keydown", (ev) => {
                    ev.stopPropagation();
                    if (ev.key === "Enter") {
                        code = normalizeCode(input.value);
                        void open("join");
                    }
                });
                into(tiles.length - 1, true, input);
            }
            const line = document.createElement("div");
            line.className = "zt-note";
            line.textContent = status();
            panel.appendChild(line);
        },
    };
}
