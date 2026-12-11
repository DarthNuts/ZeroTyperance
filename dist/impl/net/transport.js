export function localPair() {
    const boxes = [[], []];
    const end = (me) => ({
        send: (_channel, text) => { boxes[1 - me].push(text); },
        receive: () => boxes[me].splice(0),
    });
    return [end(0), end(1)];
}
export function broadcastTransport(room, seat) {
    const bc = new BroadcastChannel(`zt-net-${room}`);
    const inbox = [];
    let onArrival = null;
    bc.onmessage = (ev) => {
        const m = ev.data;
        if (m && m.from !== seat && typeof m.text === "string") {
            inbox.push(m.text);
            onArrival?.();
        }
    };
    return {
        get onArrival() { return onArrival; },
        set onArrival(f) { onArrival = f; },
        send: (channel, text) => bc.postMessage({ from: seat, channel, text }),
        receive: () => inbox.splice(0),
        close: () => bc.close(),
    };
}
