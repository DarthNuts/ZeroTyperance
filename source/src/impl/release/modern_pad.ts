import type { AppConstants } from "./constants.js";
import type { ModernAction } from "./modern_input.js";
const rowsOf = (b: ModernPadBindings): ModernAction[] => Object.keys(b) as ModernAction[];
export type ModernPadBindings = Record<ModernAction, string | null>;
export interface PadFrame {
    readonly buttons: ReadonlyArray<{
        readonly pressed: boolean;
        readonly value: number;
    }>;
    readonly axes: readonly number[];
}
const AXES = { LeftStick: { x: 0, y: 1 }, RightStick: { x: 2, y: 3 } } as const;
const TRIGGER_BUTTONS: readonly number[] = [6, 7];
const STICKS = ["LeftStick", "RightStick"] as const;
const DIRS = ["Up", "Down", "Left", "Right"] as const;
type Stick = (typeof STICKS)[number];
type Dir = (typeof DIRS)[number];
export const padButtonCode = (i: number): string => `Pad${i}`;
const BUTTON_RE = /^Pad(0|[1-9][0-9]*)$/;
const stickOf = (code: string): {
    stick: Stick;
    dir: Dir;
} | null => {
    for (const stick of STICKS)
        for (const dir of DIRS)
            if (code === stick + dir)
                return { stick, dir };
    return null;
};
export const isPadInput = (code: unknown): code is string => typeof code === "string" && (BUTTON_RE.test(code) || stickOf(code) !== null);
export const isStickCode = (code: string): boolean => stickOf(code) !== null;
export const isRightStick = (code: string | null): boolean => code !== null && stickOf(code)?.stick === "RightStick";
export function stickDeflection(code: string, axes: readonly number[]): number {
    const s = stickOf(code);
    if (s === null)
        return 0;
    const a = AXES[s.stick];
    const v = s.dir === "Left" || s.dir === "Right" ? axes[a.x] ?? 0 : axes[a.y] ?? 0;
    const towards = s.dir === "Left" || s.dir === "Up" ? -v : v;
    return Number.isFinite(towards) && towards > 0 ? towards : 0;
}
export function heldPadInputs(f: PadFrame, deadZone: number, trigger: number): Set<string> {
    const out = new Set<string>();
    f.buttons.forEach((b, i) => {
        if (TRIGGER_BUTTONS.includes(i) ? b.value >= trigger : b.pressed)
            out.add(padButtonCode(i));
    });
    for (const stick of STICKS)
        for (const dir of DIRS)
            if (stickDeflection(stick + dir, f.axes) > deadZone)
                out.add(stick + dir);
    return out;
}
export function stickTurnShare(deflection: number, turnDeadZone: number): number {
    if (!(deflection > turnDeadZone))
        return 0;
    return Math.min(1, (deflection - turnDeadZone) / (1 - turnDeadZone));
}
export function defaultModernPad(c: AppConstants): ModernPadBindings {
    const out = {} as ModernPadBindings;
    for (const a of rowsOf(c.modern.pad))
        out[a] = c.modern.pad[a];
    return out;
}
export function rebindModernPad(b: ModernPadBindings, action: ModernAction, code: string): {
    bindings: ModernPadBindings;
    unbound: ModernAction[];
} {
    const out = { ...b };
    const unbound: ModernAction[] = [];
    for (const a of rowsOf(b))
        if (a !== action && out[a] === code) {
            out[a] = null;
            unbound.push(a);
        }
    out[action] = code;
    return { bindings: out, unbound };
}
export function normalizeModernPad(v: unknown, d: ModernPadBindings): ModernPadBindings {
    const src = typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
    if (src === null)
        return { ...d };
    const out = {} as ModernPadBindings;
    const seen = new Set<string>();
    const fromDefault: ModernAction[] = [];
    for (const a of rowsOf(d)) {
        const x = src[a];
        if (x === null)
            out[a] = null;
        else if (isPadInput(x) && !seen.has(x)) {
            out[a] = x;
            seen.add(x);
        }
        else
            fromDefault.push(a);
    }
    for (const a of fromDefault) {
        const x = d[a];
        if (x !== null && seen.has(x))
            out[a] = null;
        else {
            out[a] = x;
            if (x !== null)
                seen.add(x);
        }
    }
    return out;
}
const BUTTON_NAMES: readonly string[] = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Start", "Left stick click", "Right stick click", "D-pad up", "D-pad down", "D-pad left", "D-pad right"];
export function padInputName(code: string | null): string {
    if (code === null)
        return "(unbound)";
    const s = stickOf(code);
    if (s !== null)
        return `${s.stick === "LeftStick" ? "Left" : "Right"} stick ${s.dir.toLowerCase()}`;
    const m = BUTTON_RE.exec(code);
    if (m === null)
        return code;
    return BUTTON_NAMES[Number(m[1])] ?? `button ${m[1]}`;
}
