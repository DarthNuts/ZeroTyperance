export const isRelayRequest = (m) => m.type === "audio-spawn" || m.type === "audio-post" || m.type === "audio-terminate";
export const isRelayReply = (m) => m.type === "audio-msg" || m.type === "audio-error";
export function transferList(msg) {
    const out = [];
    if (msg && typeof msg === "object") {
        for (const v of Object.values(msg)) {
            if (v instanceof Uint8Array && v.buffer instanceof ArrayBuffer && !out.includes(v.buffer))
                out.push(v.buffer);
        }
    }
    return out;
}
export function relayFactory(post) {
    const proxies = new Map();
    let next = 0;
    const make = () => {
        const id = next++;
        const proxy = {
            onmessage: null, onerror: null,
            postMessage(msg) { post({ type: "audio-post", id, msg }, transferList(msg)); },
            terminate() { proxies.delete(id); post({ type: "audio-terminate", id }, []); },
        };
        proxies.set(id, proxy);
        post({ type: "audio-spawn", id }, []);
        return proxy;
    };
    const onReply = (m) => {
        const p = proxies.get(m.id);
        if (!p)
            return;
        if (m.type === "audio-msg")
            p.onmessage?.({ data: m.data });
        else
            p.onerror?.({ message: m.message });
    };
    return { make, onReply };
}
export class AudioRelayHost {
    spawn;
    reply;
    workers = new Map();
    constructor(spawn, reply) {
        this.spawn = spawn;
        this.reply = reply;
    }
    handle(m) {
        if (!isRelayRequest(m))
            return false;
        if (m.type === "audio-spawn") {
            try {
                const w = this.spawn();
                this.workers.set(m.id, w);
                const id = m.id;
                w.onmessage = (e) => this.reply({ type: "audio-msg", id, data: e.data }, transferList(e.data));
                w.onerror = (e) => this.reply({ type: "audio-error", id, message: e.message || "an audio worker failed" }, []);
                w.onmessageerror = () => this.reply({ type: "audio-error", id, message: "an audio worker message failed" }, []);
            }
            catch (err) {
                this.reply({ type: "audio-error", id: m.id, message: err instanceof Error ? err.message : String(err) }, []);
            }
        }
        else if (m.type === "audio-post") {
            try {
                this.workers.get(m.id)?.postMessage(m.msg);
            }
            catch (err) {
                this.reply({ type: "audio-error", id: m.id, message: err instanceof Error ? err.message : String(err) }, []);
            }
        }
        else {
            this.workers.get(m.id)?.terminate();
            this.workers.delete(m.id);
        }
        return true;
    }
    terminateAll() {
        for (const w of this.workers.values())
            w.terminate();
        this.workers.clear();
    }
}
