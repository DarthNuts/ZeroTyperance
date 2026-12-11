import { MOUSE_BUTTON } from "./mouse.js";
export async function requestCapture(target, raw) {
    if (raw) {
        try {
            const p = target.requestPointerLock({ unadjustedMovement: true });
            if (p !== undefined && p !== null && typeof p.then === "function") {
                await p;
                return "raw";
            }
            return "plain";
        }
        catch { }
    }
    try {
        await Promise.resolve(target.requestPointerLock());
    }
    catch { }
    return "plain";
}
export function attachMouse(target, mouse, active, onEscape, hooks = {}) {
    const doc = target.ownerDocument;
    let locked = false;
    let wantRelease = false;
    const onClick = () => {
        if (!mouse.enabled || !active() || doc.pointerLockElement === target)
            return;
        void requestCapture(target, hooks.raw?.() ?? false).then((m) => hooks.onMode?.(m));
    };
    const onLockChange = () => {
        if (doc.pointerLockElement === target) {
            locked = true;
            target.style.cursor = "none";
            return;
        }
        const wasLocked = locked;
        locked = false;
        target.style.cursor = "";
        mouse.reset();
        if (wasLocked)
            hooks.onRelease?.();
        if (wasLocked && !wantRelease && active())
            onEscape();
        wantRelease = false;
    };
    const onMove = (e) => {
        if (locked) {
            if (hooks.move)
                hooks.move(e.movementX);
            else
                mouse.move(e.movementX);
        }
    };
    const onDown = (e) => {
        if (!locked || (e.button !== MOUSE_BUTTON.LEFT && e.button !== MOUSE_BUTTON.RIGHT))
            return;
        mouse.button(e.button, true);
        e.preventDefault();
    };
    const onUp = (e) => { mouse.button(e.button, false); };
    const onContext = (e) => {
        if (locked)
            e.preventDefault();
    };
    target.addEventListener("click", onClick);
    doc.addEventListener("pointerlockchange", onLockChange);
    doc.addEventListener("mousemove", onMove);
    doc.addEventListener("mousedown", onDown);
    doc.addEventListener("mouseup", onUp);
    doc.addEventListener("contextmenu", onContext);
    const release = () => {
        if (doc.pointerLockElement === target) {
            wantRelease = true;
            doc.exitPointerLock();
        }
        const was = locked;
        locked = false;
        target.style.cursor = "";
        mouse.reset();
        if (was)
            hooks.onRelease?.();
    };
    return {
        poll(nowMs) {
            if (!locked)
                return 0;
            if (!mouse.enabled || !active()) {
                release();
                return 0;
            }
            mouse.advance(nowMs);
            return mouse.bits();
        },
        release,
        get locked() { return locked; },
        detach() {
            release();
            target.removeEventListener("click", onClick);
            doc.removeEventListener("pointerlockchange", onLockChange);
            doc.removeEventListener("mousemove", onMove);
            doc.removeEventListener("mousedown", onDown);
            doc.removeEventListener("mouseup", onUp);
            doc.removeEventListener("contextmenu", onContext);
        },
    };
}
