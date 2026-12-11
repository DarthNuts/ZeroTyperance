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
    captured;
    element;
    shown = false;
    nodes = new Map();
    input;
    enterAtEnd = new Set();
    touchPointer = new Set();
    awaiting = [];
    byTouch = new Map();
    fromTouch = new Set();
    constructor(parent, c, sink, stage, enter, captured = () => false) {
        this.c = c;
        this.stage = stage;
        this.enter = enter;
        this.captured = captured;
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
            if (e.pointerType === "touch" && this.captured(e.pointerId)) {
                this.fromTouch.add(e.pointerId);
                this.awaiting.push(e.pointerId);
                return;
            }
            this.sync();
            const p = this.local(e);
            this.input.down(e.pointerId, p.x, p.y);
            this.draw();
        });
        el.addEventListener("pointermove", (e) => {
            if (this.fromTouch.has(e.pointerId))
                return;
            const p = this.local(e);
            this.input.move(e.pointerId, p.x, p.y);
            this.paint();
        });
        el.addEventListener("touchstart", (e) => {
            for (const t of Array.from(e.changedTouches)) {
                const id = this.awaiting.shift();
                if (id === undefined)
                    break;
                this.byTouch.set(t.identifier, id);
                this.sync();
                const p = this.local(t);
                this.input.down(id, p.x, p.y);
            }
            this.draw();
        }, { passive: true });
        el.addEventListener("touchmove", (e) => {
            for (const t of Array.from(e.changedTouches)) {
                const id = this.byTouch.get(t.identifier);
                if (id === undefined)
                    continue;
                const p = this.local(t);
                this.input.move(id, p.x, p.y);
            }
            this.paint();
        }, { passive: true });
        const touchEnd = (e) => {
            for (const t of Array.from(e.changedTouches))
                this.byTouch.delete(t.identifier);
        };
        el.addEventListener("touchend", touchEnd, { passive: true });
        el.addEventListener("touchcancel", touchEnd, { passive: true });
        const up = (e) => {
            if (this.fromTouch.delete(e.pointerId)) {
                const i = this.awaiting.indexOf(e.pointerId);
                if (i >= 0)
                    this.awaiting.splice(i, 1);
                for (const [t, id] of this.byTouch)
                    if (id === e.pointerId)
                        this.byTouch.delete(t);
            }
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
            this.awaiting.length = 0;
            this.byTouch.clear();
            this.fromTouch.clear();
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
