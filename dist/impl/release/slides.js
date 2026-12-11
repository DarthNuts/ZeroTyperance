export class SlideShow {
    count;
    ms;
    base = 0;
    startedAt = 0;
    constructor(count, ms) {
        this.count = count;
        this.ms = ms;
        if (!(count >= 1) || !(ms > 0))
            throw new Error("a slideshow needs at least one slide and a positive time");
    }
    start(now) { this.base = 0; this.startedAt = now; }
    at(now) {
        const passed = Math.max(0, Math.floor((now - this.startedAt) / this.ms));
        return (this.base + passed) % this.count;
    }
    show(i, now) {
        this.base = ((Math.trunc(i) % this.count) + this.count) % this.count;
        this.startedAt = now;
        return this.base;
    }
    next(now) { return this.show(this.at(now) + 1, now); }
    prev(now) { return this.show(this.at(now) - 1, now); }
}
const BACK = "#181818", FORE = "#ddd", ACCENT = "#fc6", LINE = "#666";
const PIC_W = 160, PIC_H = 90;
export function drawSlidePicture(g, i, w = PIC_W, h = PIC_H) {
    g.fillStyle = BACK;
    g.fillRect(0, 0, w, h);
    g.lineWidth = 2;
    g.strokeStyle = LINE;
    const circle = (x, y, r, fill) => {
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        if (fill)
            g.fill();
        else
            g.stroke();
    };
    const line = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    switch (((Math.trunc(i) % 6) + 6) % 6) {
        case 0: {
            g.strokeRect(8, 14, w - 16, h - 28);
            g.fillStyle = LINE;
            g.fillRect(9, h / 2, w - 18, h / 2 - 15);
            g.fillStyle = ACCENT;
            circle(w * 0.7, h * 0.38, 9, true);
            break;
        }
        case 1: {
            g.strokeRect(w / 2 - 14, 20, 28, 46);
            line(w / 2, 20, w / 2, 40);
            g.strokeStyle = ACCENT;
            circle(w / 2, 43, 36, false);
            g.fillStyle = FORE;
            g.fillRect(w / 2 - 2, 26, 4, 8);
            break;
        }
        case 2: {
            g.strokeStyle = ACCENT;
            line(w * 0.3, h / 2, w * 0.7, h / 2);
            g.fillStyle = FORE;
            circle(w * 0.3, h / 2, 14, true);
            circle(w * 0.7, h / 2, 14, true);
            break;
        }
        case 3: {
            for (let k = 0; k < 10; k++) {
                const x = 8 + k * ((w - 16) / 10);
                g.strokeStyle = LINE;
                g.strokeRect(x, 30, 10, 30);
                g.fillStyle = k % 2 === 0 ? ACCENT : FORE;
                g.fillRect(x + 1, k % 2 === 0 ? 31 : 46, 8, 13);
            }
            break;
        }
        case 4: {
            for (let k = 0; k < 6; k++) {
                const x = 12 + k * 24;
                g.strokeStyle = LINE;
                g.strokeRect(x, 30, 20, 30);
                g.fillStyle = k % 3 === 0 ? ACCENT : FORE;
                g.fillRect(x + 7, 41, 6, 8);
            }
            break;
        }
        default: {
            g.strokeStyle = FORE;
            g.strokeRect(w / 2 - 24, 12, 48, 66);
            g.fillStyle = LINE;
            g.fillRect(w / 2 - 16, 12, 32, 16);
            g.strokeStyle = ACCENT;
            line(w / 2, 36, w / 2, 62);
            line(w / 2 - 8, 54, w / 2, 62);
            line(w / 2 + 8, 54, w / 2, 62);
            break;
        }
    }
}
export function pageSlideEnv() {
    return {
        now: () => Date.now(),
        setInterval: (fn, ms) => setInterval(fn, ms),
        clearInterval: (h) => clearInterval(h),
        keys: typeof window !== "undefined" ? window : undefined,
    };
}
const WATCH_MS = 250;
export function mountSlideshow(box, content, env = pageSlideEnv()) {
    const n = Math.min(content.titles.length, content.texts.length);
    const doc = box.ownerDocument;
    const model = new SlideShow(n, content.ms);
    model.start(env.now());
    box.textContent = "";
    const title = doc.createElement("h2");
    const text = doc.createElement("p");
    const canvas = doc.createElement("canvas");
    canvas.width = PIC_W;
    canvas.height = PIC_H;
    const dots = doc.createElement("div");
    const buttons = [];
    let shown = -1;
    const paint = (i) => {
        if (i === shown)
            return;
        shown = i;
        title.textContent = content.titles[i];
        text.textContent = content.texts[i];
        const g = canvas.getContext?.("2d");
        if (g)
            drawSlidePicture(g, i);
        buttons.forEach((b, k) => {
            b.setAttribute("aria-current", k === i ? "true" : "false");
            b.style.background = k === i ? ACCENT : LINE;
        });
    };
    for (let k = 0; k < n; k++) {
        const b = doc.createElement("button");
        b.setAttribute("aria-label", `slide ${k + 1} of ${n}`);
        b.style.width = "12px";
        b.style.height = "12px";
        b.style.padding = "0";
        b.style.margin = "0 4px";
        b.style.border = "0";
        b.style.borderRadius = "6px";
        b.addEventListener("click", () => { paint(model.show(k, env.now())); });
        buttons.push(b);
        dots.appendChild(b);
    }
    box.appendChild(title);
    box.appendChild(canvas);
    box.appendChild(text);
    box.appendChild(dots);
    paint(model.at(env.now()));
    const handle = env.setInterval(() => { paint(model.at(env.now())); }, WATCH_MS);
    const onKey = (e) => {
        if (e.key === "ArrowLeft")
            paint(model.prev(env.now()));
        else if (e.key === "ArrowRight")
            paint(model.next(env.now()));
    };
    env.keys?.addEventListener("keydown", onKey);
    let stopped = false;
    return {
        current: () => model.at(env.now()),
        show: (i) => { paint(model.show(i, env.now())); },
        next: () => { paint(model.next(env.now())); },
        prev: () => { paint(model.prev(env.now())); },
        stop: () => {
            if (stopped)
                return;
            stopped = true;
            env.clearInterval(handle);
            env.keys?.removeEventListener("keydown", onKey);
            box.textContent = "";
        },
    };
}
