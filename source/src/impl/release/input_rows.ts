import type { Action, KeyBindings, PadBindings } from "./input.js";
import type { ModernAction, ModernBindings } from "./modern_input.js";
export type InputScheme = "original" | "modern";
export type InputRowKind = "controls" | "keyboard_page" | "gamepad_page" | "device" | "binding" | "defaults" | "modern_binding" | "modern_defaults" | "touch_page" | "touch_show" | "touch_layout" | "touch_stick" | "touch_area" | "mouse" | "mouse_sensitivity" | "modern_sensitivity" | "modern_accel" | "modern_decel" | "modern_smoothing" | "turn_cap" | "selection" | "crouch_toggle" | "turn_backlog" | "raw_mouse" | "stick_speed";
export const turnBacklogText = (v: "steps6" | "unlimited"): string => (v === "steps6" ? "6 steps" : "No limit");
export interface InputRowDesc {
    kind: InputRowKind;
    action?: string;
    label: string;
}
export interface InputRowsSpec {
    scheme: InputScheme;
    actions: readonly string[];
    hotkeys: readonly string[];
    modernActions: readonly string[];
    labels: Readonly<Record<string, string>>;
    modernLabels: Readonly<Record<string, string>>;
    motionLog?: boolean;
}
export const MOTION_LOG_ROW = "motion_log";
export const ORIGINAL_PREFIX = "Original: ";
export type InputPage = "input" | "keyboard" | "gamepad" | "touch";
export function bindingRowLayout(s: InputRowsSpec): InputRowDesc[] {
    const bind = (a: string, prefix = ""): InputRowDesc => ({ kind: "binding", action: a, label: prefix + s.labels[a]! });
    const actions = s.motionLog === true ? s.actions : s.actions.filter((a) => a !== MOTION_LOG_ROW);
    if (s.scheme === "original")
        return [...actions.map((a) => bind(a)), { kind: "defaults", label: "Defaults" }];
    const pageKeys = actions.filter((a) => s.hotkeys.includes(a));
    const original = actions.filter((a) => !s.hotkeys.includes(a));
    return [
        ...s.modernActions.map((a): InputRowDesc => ({ kind: "modern_binding", action: a, label: s.modernLabels[a]! })),
        { kind: "modern_defaults", label: "Defaults" },
        ...pageKeys.map((a) => bind(a)),
        ...original.map((a) => bind(a, ORIGINAL_PREFIX)),
        { kind: "defaults", label: "Original and page key defaults" },
    ];
}
export const keyboardRowLayout = (s: InputRowsSpec): InputRowDesc[] => bindingRowLayout(s);
export function gamepadRowLayout(s: InputRowsSpec): InputRowDesc[] {
    return [
        { kind: "device", label: "Device" },
        ...bindingRowLayout(s),
        ...(s.scheme === "modern" ? [{ kind: "stick_speed", label: "Stick turn speed" } as InputRowDesc] : []),
    ];
}
export function touchRowLayout(): InputRowDesc[] {
    return [
        { kind: "touch_show", label: "Show" },
        { kind: "touch_layout", label: "Buttons" },
        { kind: "touch_stick", label: "Stick" },
        { kind: "touch_area", label: "Empty area" },
    ];
}
export const TOUCH_SHOW_VALUES = ["auto", "on", "off"] as const;
export const TOUCH_LAYOUT_VALUES = ["actions", "abc"] as const;
export const TOUCH_STICK_VALUES = ["turn", "strafe"] as const;
export const TOUCH_AREA_VALUES = ["off", "strafe", "turn"] as const;
const TOUCH_TEXTS: Readonly<Record<string, string>> = { auto: "Auto", on: "On", off: "Off", actions: "Actions", abc: "ABC", turn: "Turn", strafe: "Strafe" };
export const touchValueText = (v: string): string => TOUCH_TEXTS[v] ?? v;
export function stepChoice<T>(values: readonly T[], now: T, delta: number): T {
    const n = values.length;
    const i = Math.max(0, values.indexOf(now));
    return values[(((i + delta) % n) + n) % n]!;
}
export const pageRowLayout = (page: InputPage, s: InputRowsSpec): InputRowDesc[] => page === "keyboard" ? keyboardRowLayout(s) : page === "gamepad" ? gamepadRowLayout(s) : page === "touch" ? touchRowLayout() : inputRowLayout(s);
export function inputRowLayout(s: InputRowsSpec): InputRowDesc[] {
    const controls: InputRowDesc = { kind: "controls", label: "Controls" };
    const pages: InputRowDesc[] = [{ kind: "keyboard_page", label: "Keyboard" }, { kind: "gamepad_page", label: "Gamepad" }, { kind: "touch_page", label: "Touch controls" }];
    if (s.scheme === "original") {
        return [
            controls,
            ...pages,
            { kind: "mouse", label: "Mouse" },
            { kind: "mouse_sensitivity", label: "Mouse sensitivity" },
            { kind: "raw_mouse", label: "Raw mouse" },
        ];
    }
    return [
        controls,
        ...pages,
        { kind: "modern_sensitivity", label: "Mouse sensitivity" },
        { kind: "modern_accel", label: "Mouse acceleration" },
        { kind: "modern_decel", label: "Mouse deceleration" },
        { kind: "modern_smoothing", label: "Mouse smoothing" },
        { kind: "raw_mouse", label: "Raw mouse" },
        { kind: "turn_cap", label: "Turn cap" },
        { kind: "turn_backlog", label: "Turn backlog" },
        { kind: "selection", label: "Selection" },
        { kind: "crouch_toggle", label: "Crouch toggle" },
    ];
}
export const CLEAR_KEY_CODES: readonly string[] = ["Delete", "Backspace"];
export const isClearKey = (code: string): boolean => CLEAR_KEY_CODES.includes(code);
export const MENU_CLEAR_REFUSED = "The menu key cannot be cleared; bind it to another key.";
export type ClearPart = "key" | "pad";
export interface ClearResult {
    keys: KeyBindings;
    pad: PadBindings;
    note: string | null;
    changed: boolean;
}
export function clearBinding(keys: KeyBindings, pad: PadBindings, action: Action, part: ClearPart): ClearResult {
    if (action === "menu")
        return { keys, pad, note: MENU_CLEAR_REFUSED, changed: false };
    if (part === "pad") {
        if (pad[action] === null)
            return { keys, pad, note: null, changed: false };
        return { keys, pad: { ...pad, [action]: null }, note: null, changed: true };
    }
    if (keys[action] === null)
        return { keys, pad, note: null, changed: false };
    return { keys: { ...keys, [action]: null }, pad, note: null, changed: true };
}
export function clearModernPad<T extends Record<string, string | null>>(b: T, action: keyof T): {
    bindings: T;
    changed: boolean;
} {
    if (b[action] === null)
        return { bindings: b, changed: false };
    return { bindings: { ...b, [action]: null }, changed: true };
}
export function clearModernBinding(b: ModernBindings, action: ModernAction): {
    bindings: ModernBindings;
    changed: boolean;
} {
    if (b[action].length === 0)
        return { bindings: b, changed: false };
    return { bindings: { ...b, [action]: [] }, changed: true };
}
