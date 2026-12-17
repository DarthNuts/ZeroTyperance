import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../boot/model.js";
import { ACTIONS, defaultKeyBindings, defaultPadBindings } from "./input.js";
import { MODERN_ACTIONS, defaultModernBindings } from "./modern_input.js";
import { defaultModernPad, normalizeModernPad } from "./modern_pad.js";
import { normalizePadDevice } from "./pad_device.js";
export const SETTINGS_VERSION = 1;
const VOLUME_MIN = 0;
export const INTRO_MODES = ["none", "start", "skip"];
const SELECTORS = ["off", "none", "half", "double"];
const PERCENT_MAX = 100;
export const HD_LAYOUTS = ["corners", "bar"];
export const HD_RESOLUTIONS = ["native", "half", "quarter", "original"];
export const HD_MARKERS = ["show", "transparent", "shadow"];
export const HD_TEXTURE_FILTERS = ["sharp", "smooth"];
export const HAND_SIZE_MIN_TENTHS = 5;
export const HAND_SIZE_MAX_TENTHS = 40;
const TENTHS = 10;
const HAND_SIZE_OLD = { normal: 1, double: 2 };
export function handSizeOf(v, d) {
    if (typeof v === "string" && v in HAND_SIZE_OLD)
        return HAND_SIZE_OLD[v];
    if (typeof v !== "number" || !Number.isFinite(v))
        return d;
    return Math.min(HAND_SIZE_MAX_TENTHS, Math.max(HAND_SIZE_MIN_TENTHS, Math.round(v * TENTHS))) / TENTHS;
}
export const MAP_SIZE_DEFAULT = 1;
export const MAP_OPACITY_DEFAULT = 100;
export const MAP_OPACITY_MAX = 100;
export const MAP_OPACITY_STEP = 5;
const GRID_EPS = 1e-9;
export function mapSizeOf(v) {
    if (typeof v !== "number" || !Number.isFinite(v))
        return MAP_SIZE_DEFAULT;
    const t = Math.round(v * TENTHS);
    if (Math.abs(v * TENTHS - t) > GRID_EPS || t < HAND_SIZE_MIN_TENTHS || t > HAND_SIZE_MAX_TENTHS)
        return MAP_SIZE_DEFAULT;
    return t / TENTHS;
}
export function mapOpacityOf(v) {
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > MAP_OPACITY_MAX || v % MAP_OPACITY_STEP !== 0)
        return MAP_OPACITY_DEFAULT;
    return v;
}
export function stepMapSize(cur, delta) {
    return Math.min(HAND_SIZE_MAX_TENTHS, Math.max(HAND_SIZE_MIN_TENTHS, Math.round(cur * TENTHS) + delta)) / TENTHS;
}
export function stepMapOpacity(cur, delta) {
    return Math.min(MAP_OPACITY_MAX, Math.max(0, cur + delta * MAP_OPACITY_STEP));
}
export function stepHandSize(cur, delta) {
    return handSizeOf((Math.round(cur * TENTHS) + delta) / TENTHS, cur);
}
export const VOICE_MODES = ["classic", "once", "once_per_phrase"];
export const VOICE_INTERVAL_MIN = 1;
export const VOICE_INTERVAL_MAX = 60;
const VOICE_INTERVAL_DEFAULT = 10;
export const HD_FRAME_LIMITS = ["display", 60, 30];
export const RENDERERS = ["original", "custom"];
export const FOV_STEP = 5;
const PASSWORD_CHARS = 9;
export function defaultModernSettings(c) {
    return {
        keys: defaultModernBindings(c),
        mouse: { sensitivity: c.modern.mouse.sensDefault, accel: 0, decel: 0, smoothing: 1 },
        turn_cap: "fast", turn_backlog: "steps6", selection: "slots", crouch_toggle: false,
        pad: defaultModernPad(c), stick_speed: c.modern.stickSpeed.def,
    };
}
function modernKeys(v, d) {
    const out = {};
    const seen = new Set();
    const src = isObj(v) ? v : {};
    for (const a of MODERN_ACTIONS) {
        const x = src[a];
        const list = Array.isArray(x) && x.every((e) => typeof e === "string" && e !== "") ? x : d[a];
        out[a] = [];
        for (const code of list)
            if (!seen.has(code)) {
                seen.add(code);
                out[a].push(code);
            }
    }
    return out;
}
function stickSpeedOf(v, c) {
    const s = c.modern.stickSpeed;
    return typeof v === "number" && Number.isInteger(v) && v >= s.min && v <= s.max && (v - s.min) % s.step === 0 ? v : s.def;
}
const PAD_ABC_UNTIL_338 = { a: 0, b: 1, c: 2 };
const ROWS_SINCE_337 = ["renderer", "layout", "moment", "motion_log"];
export function isOldDefaultPad(v, d) {
    if (!isObj(v))
        return false;
    if (ROWS_SINCE_337.some((a) => a in v))
        return false;
    const old = { ...d, ...PAD_ABC_UNTIL_338 };
    return ACTIONS.every((a) => ROWS_SINCE_337.includes(a) || (v[a] ?? null) === old[a]);
}
function normalizeModern(v, c, d) {
    const m = isObj(v) ? v : {};
    const mouse = isObj(m.mouse) ? m.mouse : {};
    return {
        keys: modernKeys(m.keys, d.keys),
        mouse: {
            sensitivity: clampInt(mouse.sensitivity, c.modern.mouse.sensMin, c.modern.mouse.sensMax, d.mouse.sensitivity),
            accel: clampInt(mouse.accel, 0, PERCENT_MAX, d.mouse.accel),
            decel: clampInt(mouse.decel, 0, PERCENT_MAX, d.mouse.decel),
            smoothing: clampInt(mouse.smoothing, 1, c.modern.mouse.smoothMax, d.mouse.smoothing),
        },
        turn_cap: oneOf(m.turn_cap, ["original", "fast"], d.turn_cap),
        turn_backlog: oneOf(m.turn_backlog, ["steps6", "unlimited"], d.turn_backlog),
        selection: oneOf(m.selection, ["carousel", "slots"], d.selection),
        crouch_toggle: bool(m.crouch_toggle, d.crouch_toggle),
        pad: normalizeModernPad(m.pad, d.pad),
        stick_speed: stickSpeedOf(m.stick_speed, c),
    };
}
export function defaultHdSettings() {
    return { layout: "corners", fov: "auto", resolution: "native", smooth_motion: true, smooth_shading: true, texture_filter: "sharp", loot: true, markers: "transparent", hand_size: 2, frame_limit: "display", map_size: MAP_SIZE_DEFAULT, map_opacity: MAP_OPACITY_DEFAULT };
}
function fovOf(v, range, d) {
    if (v === "auto")
        return "auto";
    if (typeof v !== "number" || !Number.isInteger(v) || v % FOV_STEP !== 0)
        return d;
    if (range ? v < range.min || v > range.max : v < 1)
        return d;
    return v;
}
function normalizeHd(v, range, d) {
    const h = isObj(v) ? v : {};
    return {
        layout: oneOf(h.layout, HD_LAYOUTS, d.layout),
        fov: fovOf(h.fov, range, d.fov),
        resolution: oneOf(h.resolution, HD_RESOLUTIONS, d.resolution),
        smooth_motion: bool(h.smooth_motion, d.smooth_motion),
        smooth_shading: bool(h.smooth_shading, d.smooth_shading),
        texture_filter: oneOf(h.texture_filter, HD_TEXTURE_FILTERS, d.texture_filter),
        loot: bool(h.loot, d.loot),
        markers: oneOf(h.markers, HD_MARKERS, d.markers),
        hand_size: handSizeOf(h.hand_size, d.hand_size),
        frame_limit: HD_FRAME_LIMITS.includes(h.frame_limit) ? h.frame_limit : d.frame_limit,
        map_size: mapSizeOf(h.map_size),
        map_opacity: mapOpacityOf(h.map_opacity),
    };
}
export function defaultSettings(c) {
    return {
        version: SETTINGS_VERSION,
        setup: { done: false, howto: false },
        speed: { mode: "original", custom_steps: c.speed.customDefault },
        video: { scale: "fit", filter: "nearest", keep_aspect: true, renderer: "custom", hd: defaultHdSettings(), show_ping: false },
        audio: { volume: c.audio.volumeDefault, mute: false, voice_mode: "once_per_phrase", voice_interval: VOICE_INTERVAL_DEFAULT },
        game: { intro: "start", fix_990: true },
        cheats: { c1: false, c2: false, c3: false, c4: false, c5: "off", c6: "off" },
        input: { keys: defaultKeyBindings(c), pad: defaultPadBindings(c), pad_device: "auto", touch: c.touch.default, touch_layout: "actions", touch_stick: "turn", touch_area: "off", mouse: { enabled: false, sensitivity: c.mouse.sensDefault, raw: false },
            scheme: "modern", modern: defaultModernSettings(c) },
        passwords: { saved: Array.from({ length: c.pw.slots }, () => "") },
        net: { server: "", stun: [], delay: null },
    };
}
const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const bool = (v, d) => (typeof v === "boolean" ? v : d);
function clampInt(v, lo, hi, d) {
    if (typeof v !== "number" || !Number.isFinite(v))
        return d;
    return Math.min(hi, Math.max(lo, Math.round(v)));
}
function oneOf(v, allowed, d) {
    return typeof v === "string" && allowed.includes(v) ? v : d;
}
function bindings(v, d, ok) {
    if (!isObj(v))
        return { ...d };
    const out = { ...d };
    const seen = new Set();
    const fromDefault = [];
    for (const a of ACTIONS) {
        const x = v[a];
        if (x === null)
            out[a] = null;
        else if (ok(x) && !seen.has(x)) {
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
function introOf(game, d) {
    if (typeof game.intro === "string" && INTRO_MODES.includes(game.intro))
        return game.intro;
    if (typeof game.skip_intro === "boolean")
        return game.skip_intro ? "skip" : "start";
    return d;
}
export function normalizeSettings(v, c, fov) {
    const d = defaultSettings(c);
    if (!isObj(v) || v.version !== SETTINGS_VERSION)
        return d;
    const speed = isObj(v.speed) ? v.speed : {};
    const video = isObj(v.video) ? v.video : {};
    const audio = isObj(v.audio) ? v.audio : {};
    const game = isObj(v.game) ? v.game : {};
    const cheats = isObj(v.cheats) ? v.cheats : {};
    const input = isObj(v.input) ? v.input : {};
    const mouse = isObj(input.mouse) ? input.mouse : {};
    const pw = isObj(v.passwords) ? v.passwords : {};
    const net = isObj(v.net) ? v.net : {};
    const setup = isObj(v.setup) ? v.setup : {};
    const scale = video.scale;
    return {
        version: SETTINGS_VERSION,
        setup: { done: bool(setup.done, true), howto: bool(setup.howto, true) },
        speed: {
            mode: oneOf(speed.mode, ["original", "custom"], d.speed.mode),
            custom_steps: clampInt(speed.custom_steps, c.speed.customMin, c.speed.customMax, d.speed.custom_steps),
        },
        video: {
            scale: scale === "fit" ? "fit" : typeof scale === "number" && Number.isInteger(scale) && scale >= 1 ? scale : d.video.scale,
            filter: oneOf(video.filter, ["nearest", "smooth"], d.video.filter),
            keep_aspect: bool(video.keep_aspect, d.video.keep_aspect),
            renderer: oneOf(video.renderer, RENDERERS, d.video.renderer),
            hd: normalizeHd(video.hd, fov, d.video.hd),
            show_ping: bool(video.show_ping, d.video.show_ping),
        },
        audio: {
            volume: clampInt(audio.volume, VOLUME_MIN, c.audio.volumeMax, d.audio.volume),
            mute: bool(audio.mute, d.audio.mute),
            voice_mode: oneOf(audio.voice_mode, VOICE_MODES, d.audio.voice_mode),
            voice_interval: clampInt(audio.voice_interval, VOICE_INTERVAL_MIN, VOICE_INTERVAL_MAX, d.audio.voice_interval),
        },
        game: { intro: introOf(game, d.game.intro), fix_990: bool(game.fix_990, d.game.fix_990) },
        cheats: {
            c1: bool(cheats.c1, false), c2: bool(cheats.c2, false), c3: bool(cheats.c3, false), c4: bool(cheats.c4, false),
            c5: oneOf(cheats.c5, SELECTORS, "off"), c6: oneOf(cheats.c6, SELECTORS, "off"),
        },
        input: {
            keys: bindings(input.keys, d.input.keys, (x) => typeof x === "string" && x !== ""),
            pad: isOldDefaultPad(input.pad, d.input.pad) ? { ...d.input.pad }
                : bindings(input.pad, d.input.pad, (x) => typeof x === "number" && Number.isInteger(x) && x >= 0),
            pad_device: normalizePadDevice(input.pad_device),
            touch: oneOf(input.touch, ["auto", "on", "off"], d.input.touch),
            touch_layout: oneOf(input.touch_layout, ["actions", "abc"], d.input.touch_layout),
            touch_stick: oneOf(input.touch_stick, ["turn", "strafe"], d.input.touch_stick),
            touch_area: oneOf(input.touch_area, ["off", "strafe", "turn"], d.input.touch_area),
            scheme: oneOf(input.scheme, ["original", "modern"], d.input.scheme),
            modern: normalizeModern(input.modern, c, d.input.modern),
            mouse: {
                enabled: bool(mouse.enabled, d.input.mouse.enabled),
                sensitivity: clampInt(mouse.sensitivity, c.mouse.sensMin, c.mouse.sensMax, d.input.mouse.sensitivity),
                raw: bool(mouse.raw, d.input.mouse.raw),
            },
        },
        passwords: {
            saved: d.passwords.saved.map((_, i) => {
                const v = Array.isArray(pw.saved) ? pw.saved[i] : undefined;
                return typeof v === "string" && [...v].length === PASSWORD_CHARS ? v : "";
            }),
        },
        net: {
            server: typeof net.server === "string" ? net.server : "",
            stun: Array.isArray(net.stun) ? net.stun.filter((x) => typeof x === "string" && x !== "") : [],
            delay: typeof net.delay === "number" && Number.isInteger(net.delay) && net.delay >= 0 ? net.delay : null,
        },
    };
}
export function loadSettings(s, c, fov) {
    if (!s)
        return defaultSettings(c);
    try {
        const raw = s.getItem(c.settingsKey);
        if (raw === null || raw === undefined)
            return defaultSettings(c);
        return normalizeSettings(JSON.parse(raw), c, fov);
    }
    catch {
        return defaultSettings(c);
    }
}
export function saveSettings(s, c, v, fov) {
    if (!s)
        return false;
    try {
        s.setItem(c.settingsKey, JSON.stringify({ ...normalizeSettings(v, c, fov), version: SETTINGS_VERSION }));
        return true;
    }
    catch {
        return false;
    }
}
export class MemoryKeyValueStorage {
    map = new Map();
    getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
    setItem(k, v) { this.map.set(k, v); }
    removeItem(k) { this.map.delete(k); }
}
export function fitScale(winW, winH, keepAspect, scale = "fit") {
    const fx = winW / DISPLAY_WIDTH;
    const fy = winH / DISPLAY_HEIGHT;
    if (scale === "fit")
        return keepAspect ? { sx: Math.min(fx, fy), sy: Math.min(fx, fy) } : { sx: fx, sy: fy };
    const k = Math.max(1, Math.min(scale, Math.floor(keepAspect ? Math.min(fx, fy) : Math.min(fx, fy))));
    return { sx: k, sy: k };
}
export function drawnRenderer(s, webgl2Available) {
    return s.video.renderer === "custom" && webgl2Available ? "custom" : "original";
}
export function hdDrawSettings(s) {
    const h = s.video.hd;
    return { resolution: h.resolution, layout: h.layout, smooth_motion: h.smooth_motion, loot: h.loot, markers: h.markers, hand_size: h.hand_size, frame_limit: h.frame_limit, map_size: h.map_size, map_opacity: h.map_opacity, params: { fov: h.fov, smooth: h.smooth_shading, filter: h.texture_filter } };
}
export const GAMEPLAY_ROW_IDS = ["speed", "custom_steps", "intro", "fix990", "setup"];
export const HUD_ROW_IDS = ["hd_layout", "hd_hand_size", "hd_map_size", "hd_map_opacity"];
export function hudRowIds(s) {
    return HUD_ROW_IDS.filter((id) => id === "hd_layout" || s.video.hd.layout === "corners");
}
export function hudPageShown(s, webgl2Available) {
    return drawnRenderer(s, webgl2Available) === "custom";
}
export const HD_ROW_IDS = ["hd_fov", "hd_resolution", "hd_smooth_motion", "hd_frame_limit", "hd_smooth_shading", "hd_texture_filter", "hd_loot", "hd_markers"];
export function videoRowIds(s, webgl2Available, offer = "offered") {
    const shown = (id) => id !== "hd_frame_limit" || s.video.hd.smooth_motion;
    const hd = drawnRenderer(s, webgl2Available) === "custom" ? HD_ROW_IDS.filter(shown) : [];
    const fs = offer === "offered" ? ["fullscreen"] : offer === "none" ? ["add_to_home", "add_to_home_note"] : [];
    return ["scale", "filter", "keep_aspect", "renderer", ...hd, ...fs, "show_ping"];
}
export const RENDERER_CHOICES = ["original", "custom", "classic_smooth"];
export const RENDERER_LABELS = { original: "Original", custom: "Custom", classic_smooth: "Classic smooth" };
const CLASSIC_SMOOTH = { layout: "bar", resolution: "original", fov: "auto", smooth_motion: true };
export function isClassicSmooth(s) {
    const h = s.video.hd;
    return s.video.renderer === "custom" && h.layout === CLASSIC_SMOOTH.layout && h.resolution === CLASSIC_SMOOTH.resolution && h.fov === CLASSIC_SMOOTH.fov && h.smooth_motion === CLASSIC_SMOOTH.smooth_motion;
}
export function rendererChoice(s) {
    return s.video.renderer === "original" ? "original" : isClassicSmooth(s) ? "classic_smooth" : "custom";
}
export function withRendererChoice(s, c) {
    const v = s.video;
    if (c === "original")
        return { ...s, video: { ...v, renderer: "original" } };
    if (c === "classic_smooth")
        return { ...s, video: { ...v, renderer: "custom", hd: { ...v.hd, ...CLASSIC_SMOOTH } } };
    const back = isClassicSmooth({ ...s, video: { ...v, renderer: "custom" } });
    const d = defaultHdSettings();
    return { ...s, video: { ...v, renderer: "custom", hd: back ? { ...v.hd, layout: d.layout, resolution: d.resolution, fov: d.fov, smooth_motion: d.smooth_motion } : v.hd } };
}
export const CUSTOM_NEEDS_WEBGL2 = "Custom needs WebGL2: this browser shows Original";
export const CUSTOM_COULD_NOT_START = "Custom could not start: Original shown";
export function rendererNote(s, webgl2Available, customFailed = false) {
    if (s.video.renderer === "custom" && webgl2Available && customFailed)
        return CUSTOM_COULD_NOT_START;
    return s.video.renderer === "custom" && !webgl2Available ? CUSTOM_NEEDS_WEBGL2 : "";
}
export function fovChoices(range) {
    const out = ["auto"];
    for (let v = range.min; v <= range.max; v += FOV_STEP)
        out.push(v);
    return out;
}
export function cycle(list, cur, delta) {
    const at = Math.max(0, list.indexOf(cur));
    return list[(at + delta + list.length) % list.length];
}
export function adjustHdRow(s, id, delta, range) {
    const v = s.video, h = v.hd;
    const set = (hd) => ({ ...s, video: { ...v, hd: { ...h, ...hd } } });
    switch (id) {
        case "renderer": return withRendererChoice(s, cycle(RENDERER_CHOICES, rendererChoice(s), delta));
        case "hd_layout": return set({ layout: cycle(HD_LAYOUTS, h.layout, delta) });
        case "hd_hand_size": return set({ hand_size: stepHandSize(h.hand_size, delta) });
        case "hd_map_size": return set({ map_size: stepMapSize(h.map_size, delta) });
        case "hd_map_opacity": return set({ map_opacity: stepMapOpacity(h.map_opacity, delta) });
        case "hd_frame_limit": return set({ frame_limit: cycle(HD_FRAME_LIMITS, h.frame_limit, delta) });
        case "hd_fov": return range ? set({ fov: cycle(fovChoices(range), h.fov, delta) }) : s;
        case "hd_resolution": return set({ resolution: cycle(HD_RESOLUTIONS, h.resolution, delta) });
        case "hd_smooth_motion": return set({ smooth_motion: !h.smooth_motion });
        case "hd_smooth_shading": return set({ smooth_shading: !h.smooth_shading });
        case "hd_texture_filter": return set({ texture_filter: cycle(HD_TEXTURE_FILTERS, h.texture_filter, delta) });
        case "hd_loot": return set({ loot: !h.loot });
        case "hd_markers": return set({ markers: cycle(HD_MARKERS, h.markers, delta) });
        default: return s;
    }
}
