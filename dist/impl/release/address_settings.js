import { HD_LAYOUTS, RENDERER_CHOICES, VOICE_MODES, loadSettings, saveSettings, withRendererChoice } from "./settings.js";
export const ADDRESS_PARAMS = { renderer: "renderer", controls: "controls", hud: "hud", voice: "voice" };
const DEBUG_QUERY = "debug";
const SCHEMES = ["original", "modern"];
function valueOf(q, name, list) {
    const v = q.get(name);
    return v !== null && list.includes(v) ? v : undefined;
}
export function addressChoices(search) {
    const q = new URLSearchParams(search);
    if (q.has(DEBUG_QUERY))
        return {};
    const out = {};
    const renderer = valueOf(q, ADDRESS_PARAMS.renderer, RENDERER_CHOICES);
    const controls = valueOf(q, ADDRESS_PARAMS.controls, SCHEMES);
    const hud = valueOf(q, ADDRESS_PARAMS.hud, HD_LAYOUTS);
    if (renderer !== undefined)
        out.renderer = renderer;
    if (controls !== undefined)
        out.controls = controls;
    if (hud !== undefined)
        out.hud = hud;
    const voice = valueOf(q, ADDRESS_PARAMS.voice, VOICE_MODES);
    if (voice !== undefined)
        out.voice = voice;
    return out;
}
export const hasAddressChoices = (a) => a.renderer !== undefined || a.controls !== undefined || a.hud !== undefined || a.voice !== undefined;
export function withAddressChoices(s, a) {
    if (!hasAddressChoices(a))
        return s;
    let out = { ...s, setup: { ...s.setup, done: true } };
    if (a.renderer !== undefined)
        out = withRendererChoice(out, a.renderer);
    if (a.controls !== undefined)
        out = { ...out, input: { ...out.input, scheme: a.controls } };
    if (a.hud !== undefined)
        out = { ...out, video: { ...out.video, hd: { ...out.video.hd, layout: a.hud } } };
    if (a.voice !== undefined)
        out = { ...out, audio: { ...out.audio, voice_mode: a.voice } };
    return out;
}
export function applyAddressAtStart(search, storage, c) {
    return addressAtStart(search, storage, c).named;
}
export const TEST_ONLY_ADDRESS = { ignoreRefusedWrite39: false };
export function addressAtStart(search, storage, c) {
    const named = addressChoices(search);
    if (!hasAddressChoices(named))
        return { named, unstored: undefined };
    const stored = saveSettings(storage, c, withAddressChoices(loadSettings(storage, c), named));
    return { named, unstored: stored || (storage !== undefined && TEST_ONLY_ADDRESS.ignoreRefusedWrite39) ? undefined : named };
}
