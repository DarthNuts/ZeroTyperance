export const turnBacklogText = (v) => (v === "steps6" ? "6 steps" : "No limit");
export const MOTION_LOG_ROW = "motion_log";
export const ORIGINAL_PREFIX = "Original: ";
export function bindingRowLayout(s) {
    const bind = (a, prefix = "") => ({ kind: "binding", action: a, label: prefix + s.labels[a] });
    const actions = s.motionLog === true ? s.actions : s.actions.filter((a) => a !== MOTION_LOG_ROW);
    if (s.scheme === "original")
        return [...actions.map((a) => bind(a)), { kind: "defaults", label: "Defaults" }];
    const pageKeys = actions.filter((a) => s.hotkeys.includes(a));
    const original = actions.filter((a) => !s.hotkeys.includes(a));
    return [
        ...s.modernActions.map((a) => ({ kind: "modern_binding", action: a, label: s.modernLabels[a] })),
        { kind: "modern_defaults", label: "Defaults" },
        ...pageKeys.map((a) => bind(a)),
        ...original.map((a) => bind(a, ORIGINAL_PREFIX)),
        { kind: "defaults", label: "Original and page key defaults" },
    ];
}
export const keyboardRowLayout = (s) => bindingRowLayout(s);
export function gamepadRowLayout(s) {
    return [
        { kind: "device", label: "Device" },
        ...bindingRowLayout(s),
        ...(s.scheme === "modern" ? [{ kind: "stick_speed", label: "Stick turn speed" }] : []),
    ];
}
export function touchRowLayout() {
    return [
        { kind: "touch_show", label: "Show" },
        { kind: "touch_layout", label: "Buttons" },
        { kind: "touch_stick", label: "Stick" },
        { kind: "touch_area", label: "Empty area" },
    ];
}
export const TOUCH_SHOW_VALUES = ["auto", "on", "off"];
export const TOUCH_LAYOUT_VALUES = ["actions", "abc"];
export const TOUCH_STICK_VALUES = ["turn", "strafe"];
export const TOUCH_AREA_VALUES = ["off", "strafe", "turn"];
const TOUCH_TEXTS = { auto: "Auto", on: "On", off: "Off", actions: "Actions", abc: "ABC", turn: "Turn", strafe: "Strafe" };
export const touchValueText = (v) => TOUCH_TEXTS[v] ?? v;
export function stepChoice(values, now, delta) {
    const n = values.length;
    const i = Math.max(0, values.indexOf(now));
    return values[(((i + delta) % n) + n) % n];
}
export const pageRowLayout = (page, s) => page === "keyboard" ? keyboardRowLayout(s) : page === "gamepad" ? gamepadRowLayout(s) : page === "touch" ? touchRowLayout() : inputRowLayout(s);
export function inputRowLayout(s) {
    const controls = { kind: "controls", label: "Controls" };
    const pages = [{ kind: "keyboard_page", label: "Keyboard" }, { kind: "gamepad_page", label: "Gamepad" }, { kind: "touch_page", label: "Touch controls" }];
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
export const CLEAR_KEY_CODES = ["Delete", "Backspace"];
export const isClearKey = (code) => CLEAR_KEY_CODES.includes(code);
export const MENU_CLEAR_REFUSED = "The menu key cannot be cleared; bind it to another key.";
export function clearBinding(keys, pad, action, part) {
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
export function clearModernPad(b, action) {
    if (b[action] === null)
        return { bindings: b, changed: false };
    return { bindings: { ...b, [action]: null }, changed: true };
}
export function clearModernBinding(b, action) {
    if (b[action].length === 0)
        return { bindings: b, changed: false };
    return { bindings: { ...b, [action]: [] }, changed: true };
}
