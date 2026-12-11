export class PathAgreement {
    localOpen = false;
    peerOpen = false;
    relay = false;
    localOpened() { this.localOpen = true; }
    localRelay() { this.relay = true; }
    peerReported(k) {
        if (k === "relay")
            this.relay = true;
        else
            this.peerOpen = true;
    }
    decision() {
        if (this.relay)
            return "relay";
        return this.localOpen && this.peerOpen ? "direct" : null;
    }
}
export function openSessionTransport(client, seat, iceServers, opts) {
    const PC = opts.PeerConnection ?? globalThis.RTCPeerConnection;
    const setT = opts.setTimeout ?? ((fn, ms) => setTimeout(fn, ms));
    const clearT = opts.clearTimeout ?? ((h) => clearTimeout(h));
    return new Promise((resolve) => {
        let done = false;
        let pc = null;
        let timer = null;
        const agree = new PathAgreement();
        let chain = Promise.resolve();
        const inbox = [];
        let arrival = null;
        const chans = {};
        const finishRelay = (tellPeer) => {
            if (done)
                return;
            done = true;
            if (timer !== null)
                clearT(timer);
            if (tellPeer)
                client.sendSignal({ k: "relay" });
            try {
                pc?.close();
            }
            catch { }
            client.onSignal(null);
            resolve({ transport: client.relayTransport(), kind: "relay" });
        };
        const finishDirect = () => {
            if (done)
                return;
            done = true;
            if (timer !== null)
                clearT(timer);
            client.onSignal(null);
            const t = {
                get onArrival() { return arrival; },
                set onArrival(f) { arrival = f; },
                send(channel, text) {
                    const dc = channel === "reliable" ? chans.r : chans.u;
                    if (dc && dc.readyState === "open")
                        dc.send(text);
                },
                receive: () => inbox.splice(0),
                close() {
                    try {
                        pc?.close();
                    }
                    catch { }
                    client.leave();
                },
            };
            resolve({ transport: t, kind: "direct" });
        };
        const check = () => {
            if (agree.decision() === "direct")
                finishDirect();
        };
        timer = setT(() => { agree.localRelay(); finishRelay(true); }, opts.consts.connectTimeoutMs);
        if (!PC) {
            finishRelay(true);
            return;
        }
        try {
            pc = new PC({ iceServers });
        }
        catch {
            finishRelay(true);
            return;
        }
        const conn = pc;
        const wire = (name, dc) => {
            chans[name] = dc;
            dc.onmessage = (ev) => {
                if (typeof ev.data === "string") {
                    inbox.push(ev.data);
                    arrival?.();
                }
            };
            dc.onopen = () => {
                if (chans.r?.readyState === "open" && chans.u?.readyState === "open" && agree.decision() === null) {
                    agree.localOpened();
                    client.sendSignal({ k: "open" });
                    check();
                }
            };
        };
        wire("r", conn.createDataChannel("r", { negotiated: true, id: 0, ordered: true }));
        wire("u", conn.createDataChannel("u", { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }));
        conn.onicecandidate = (ev) => {
            if (!done)
                client.sendSignal({ k: "cand", cand: ev.candidate ? ev.candidate.toJSON() : null });
        };
        conn.onconnectionstatechange = () => {
            if (conn.connectionState === "failed")
                finishRelay(true);
        };
        client.onSignal((data) => {
            if (done)
                return;
            const s = data;
            if (!s || typeof s !== "object")
                return;
            chain = chain.then(async () => {
                if (done)
                    return;
                try {
                    if (s.k === "offer") {
                        await conn.setRemoteDescription(s.sdp);
                        const ans = await conn.createAnswer();
                        await conn.setLocalDescription(ans);
                        client.sendSignal({ k: "answer", sdp: ans });
                    }
                    else if (s.k === "answer") {
                        await conn.setRemoteDescription(s.sdp);
                    }
                    else if (s.k === "cand") {
                        if (s.cand)
                            await conn.addIceCandidate(s.cand);
                    }
                    else if (s.k === "open") {
                        agree.peerReported("open");
                        check();
                    }
                    else if (s.k === "relay") {
                        agree.peerReported("relay");
                        finishRelay(false);
                    }
                }
                catch {
                    finishRelay(true);
                }
            });
        });
        if (seat === 0) {
            void (async () => {
                try {
                    const offer = await conn.createOffer();
                    await conn.setLocalDescription(offer);
                    client.sendSignal({ k: "offer", sdp: offer });
                }
                catch {
                    finishRelay(true);
                }
            })();
        }
    });
}
