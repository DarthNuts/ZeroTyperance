/// <reference lib="dom" />
import { MOUSE_BUTTON } from "./mouse.js";
import type { OriginalMouse } from "./mouse.js";
export type CaptureMode = "raw" | "plain";
export interface LockTarget {
    requestPointerLock(options?: {
        unadjustedMovement?: boolean;
    }): unknown;
}
export async function requestCapture(target: LockTarget, raw: boolean): Promise<CaptureMode> {
    if (raw) {
        try {
            const p = target.requestPointerLock({ unadjustedMovement: true });
            if (p !== undefined && p !== null && typeof (p as Promise<unknown>).then === "function") {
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
export interface MouseHooks {
    move?(movementX: number): void;
    raw?(): boolean;
    onMode?(mode: CaptureMode): void;
    onRelease?(): void;
    rule037?: boolean;
}
export interface PressLike {
    readonly pointerType?: string;
    readonly pointerId?: number;
    readonly isTrusted?: boolean;
}
export function clickCaptures(click: PressLike, pressType: string | null): boolean {
    if (click.isTrusted === false)
        return false;
    const own = typeof click.pointerType === "string" && click.pointerType !== "" ? click.pointerType : null;
    return (own ?? pressType) === "mouse";
}
export interface MouseAttachment {
    poll(nowMs: number): number;
    release(): void;
    readonly locked: boolean;
    touchCaptured(pointerId: number): boolean;
    detach(): void;
}
export function attachMouse(target: HTMLElement, mouse: OriginalMouse, active: () => boolean, onEscape: () => void, hooks: MouseHooks = {}): MouseAttachment {
    const doc = target.ownerDocument;
    let locked = false;
    let wantRelease = false;
    let pressType: string | null = null;
    const capturedTouches = new Set<number>();
    const onClick = (e: Event): void => {
        const mouseClick = hooks.rule037 === true || clickCaptures(e as unknown as PressLike, pressType);
        pressType = null;
        if (!mouseClick)
            return;
        if (!mouse.enabled || !active() || doc.pointerLockElement === target)
            return;
        void requestCapture(target as unknown as LockTarget, hooks.raw?.() ?? false).then((m) => hooks.onMode?.(m));
    };
    const onLockChange = (): void => {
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
    const onMove = (e: MouseEvent): void => { if (locked) {
        if (hooks.move)
            hooks.move(e.movementX);
        else
            mouse.move(e.movementX);
    } };
    const onDown = (e: MouseEvent): void => {
        if (!locked || (e.button !== MOUSE_BUTTON.LEFT && e.button !== MOUSE_BUTTON.RIGHT))
            return;
        mouse.button(e.button, true);
        e.preventDefault();
    };
    const onUp = (e: MouseEvent): void => { mouse.button(e.button, false); };
    const onContext = (e: Event): void => { if (locked)
        e.preventDefault(); };
    const onPress = (e: Event): void => {
        const p = e as unknown as PressLike;
        pressType = typeof p.pointerType === "string" ? p.pointerType : null;
        if (hooks.rule037 === true || p.pointerType !== "touch")
            return;
        if (locked || doc.pointerLockElement === target) {
            if (typeof p.pointerId === "number")
                capturedTouches.add(p.pointerId);
            release();
        }
    };
    const onPressEnd = (e: Event): void => { const id = (e as unknown as PressLike).pointerId; if (typeof id === "number")
        capturedTouches.delete(id); };
    const onAnyClick = (): void => { pressType = null; };
    target.addEventListener("click", onClick);
    doc.addEventListener("pointerlockchange", onLockChange);
    doc.addEventListener("mousemove", onMove);
    doc.addEventListener("mousedown", onDown);
    doc.addEventListener("mouseup", onUp);
    doc.addEventListener("contextmenu", onContext);
    doc.addEventListener("pointerdown", onPress, true);
    doc.addEventListener("pointerup", onPressEnd);
    doc.addEventListener("pointercancel", onPressEnd);
    doc.addEventListener("click", onAnyClick);
    const release = (): void => {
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
        poll(nowMs: number): number {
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
        touchCaptured(pointerId: number): boolean { return capturedTouches.has(pointerId); },
        detach(): void {
            release();
            target.removeEventListener("click", onClick);
            doc.removeEventListener("pointerlockchange", onLockChange);
            doc.removeEventListener("mousemove", onMove);
            doc.removeEventListener("mousedown", onDown);
            doc.removeEventListener("mouseup", onUp);
            doc.removeEventListener("contextmenu", onContext);
            doc.removeEventListener("pointerdown", onPress, true);
            doc.removeEventListener("pointerup", onPressEnd);
            doc.removeEventListener("pointercancel", onPressEnd);
            doc.removeEventListener("click", onAnyClick);
        },
    };
}
