import { opacityOf } from "./touch.js";
import { TouchInput } from "./touch_input.js";
const LABEL = { dpad: "", a: "A", b: "B", c: "C", start: "Start", menu: "Menu", stick: "", fire: "Fire", jump: "Jump", crouch: "Crouch", next: "Next", fullscreen: "Full" };
export const TOUCH_LAYER_Z = 8;
export function touchLayerCss() {
    return `position:absolute;inset:0;touch-action:none;user-select:none;-webkit-user-select:none;z-index:${TOUCH_LAYER_Z}`;
}
export class TouchOverlay {
    c;
    stage;
    enter;
    element;
    shown = false;
    nodes = new Map();
    input;
    enterAtEnd = new Set();
    touchPointer = new Set();
    constructor(parent, c, sink, stage, enter) {
        this.c = c;
        this.stage = stage;
        this.enter = enter;
        const el = document.createElement("div");
        el.className = "zt-touch";
        el.style.cssText = touchLayerCss();
        el.hidden = true;
        parent.appendChild(el);
        this.element = el;
        this.input = new TouchInput(c, { ...sink, fullscreen: (id) => this.ask(id) });
        el.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            if (e.pointerType === "touch")
                this.touchPointer.add(e.pointerId);
            else
                this.touchPointer.delete(e.pointerId);
            this.sync();
            const p = this.local(e);
            this.input.down(e.pointerId, p.x, p.y);
            this.draw();
        });
        el.addEventListener("pointermove", (e) => { const p = this.local(e); this.input.move(e.pointerId, p.x, p.y); this.paint(); });
        const up = (e) => {
            if (e.type === "pointerup" && this.enterAtEnd.delete(e.pointerId))
                this.enter();
            this.enterAtEnd.delete(e.pointerId);
            this.touchPointer.delete(e.pointerId);
            this.input.up(e.pointerId);
            this.draw();
        };
        el.addEventListener("pointerup", up);
        el.addEventListener("pointercancel", up);
        el.addEventListener("lostpointercapture", up);
        window.addEventListener("resize", () => this.draw());
    }
    ask(id) {
        if (this.touchPointer.has(id))
            this.enterAtEnd.add(id);
        else
            this.enter();
    }
    local(e) {
        const r = this.element.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    sync() {
        this.input.setStage({ w: this.element.clientWidth, h: this.element.clientHeight, ...this.stage() });
    }
    setVisible(v) {
        if (v === this.shown) {
            if (v)
                this.draw();
            return;
        }
        this.shown = v;
        this.element.hidden = !v;
        if (!v) {
            this.enterAtEnd.clear();
            this.input.clear();
        }
        else
            this.draw();
    }
    draw() {
        if (!this.shown)
            return;
        this.sync();
        this.paint();
    }
    paint() {
        if (!this.shown)
            return;
        const drawn = new Set();
        for (const k of this.input.controls) {
            drawn.add(k.id);
            let n = this.nodes.get(k.id);
            if (!n) {
                n = document.createElement("div");
                n.textContent = LABEL[k.id];
                n.style.cssText = "position:absolute;border-radius:50%;background:#fff;color:#000;display:flex;align-items:center;justify-content:center;font:bold 14px sans-serif;pointer-events:none;box-sizing:border-box";
                this.element.appendChild(n);
                this.nodes.set(k.id, n);
            }
            n.hidden = false;
            n.style.display = "flex";
            n.style.left = `${k.cx - k.r}px`;
            n.style.top = `${k.cy - k.r}px`;
            n.style.width = n.style.height = `${2 * k.r}px`;
            n.style.opacity = String(opacityOf(this.input.pressed.has(k.id), this.c));
        }
        for (const [id, n] of this.nodes)
            if (!drawn.has(id)) {
                n.hidden = true;
                n.style.display = "none";
            }
    }
}
