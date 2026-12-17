import type { AppConstants } from "./constants.js";
import { HD_LAYOUTS, RENDERER_CHOICES, VOICE_MODES, loadSettings, saveSettings, withRendererChoice } from "./settings.js";
import type { HdLayout, KeyValueStorage, RendererChoice, Settings, VoiceMode } from "./settings.js";
type Scheme = Settings["input"]["scheme"];
export const ADDRESS_PARAMS = { renderer: "renderer", controls: "controls", hud: "hud", voice: "voice" } as const;
const DEBUG_QUERY = "debug";
const SCHEMES: readonly Scheme[] = ["original", "modern"];
export interface AddressChoices {
    renderer?: RendererChoice;
    controls?: Scheme;
    hud?: HdLayout;
    voice?: VoiceMode;
}
function valueOf<T extends string>(q: URLSearchParams, name: string, list: readonly T[]): T | undefined {
    const v = q.get(name);
    return v !== null && (list as readonly string[]).includes(v) ? (v as T) : undefined;
}
export function addressChoices(search: string): AddressChoices {
    const q = new URLSearchParams(search);
    if (q.has(DEBUG_QUERY))
        return {};
    const out: AddressChoices = {};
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
export const hasAddressChoices = (a: AddressChoices): boolean => a.renderer !== undefined || a.controls !== undefined || a.hud !== undefined || a.voice !== undefined;
export function withAddressChoices(s: Settings, a: AddressChoices): Settings {
    if (!hasAddressChoices(a))
        return s;
    let out: Settings = { ...s, setup: { ...s.setup, done: true } };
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
export function applyAddressAtStart(search: string, storage: KeyValueStorage | undefined, c: AppConstants): AddressChoices {
    return addressAtStart(search, storage, c).named;
}
export const TEST_ONLY_ADDRESS: {
    ignoreRefusedWrite39: boolean;
} = { ignoreRefusedWrite39: false };
export function addressAtStart(search: string, storage: KeyValueStorage | undefined, c: AppConstants): {
    named: AddressChoices;
    unstored: AddressChoices | undefined;
} {
    const named = addressChoices(search);
    if (!hasAddressChoices(named))
        return { named, unstored: undefined };
    const stored = saveSettings(storage, c, withAddressChoices(loadSettings(storage, c), named));
    return { named, unstored: stored || (storage !== undefined && TEST_ONLY_ADDRESS.ignoreRefusedWrite39) ? undefined : named };
}
