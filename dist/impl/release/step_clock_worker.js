const w = self;
let timer = null;
w.onmessage = (e) => {
    const m = e.data;
    if (timer !== null) {
        clearInterval(timer);
        timer = null;
    }
    if (m.type === "start")
        timer = setInterval(() => w.postMessage({ type: "tick" }), Math.max(1, m.ms ?? 1));
};
export {};
