import type { AppConstants } from "./constants.js";
import type { Action, KeyBindings, PadBindings } from "./input.js";
const DIRECTIONS = "directions";
const ACTIONS_OF: Readonly<Record<string, readonly Action[]>> = {
    renderer: ["renderer"], hud_layout: ["layout"], fullscreen: ["fullscreen"], mute: ["mute"], state_save: ["state_save"], state_load: ["state_load"],
    save_password: ["pw_save"], menu: ["menu"], a: ["a"], b: ["b"], c: ["c"], start: ["start"], [DIRECTIONS]: ["up", "down", "left", "right"],
};
const ARROW_CODES: readonly string[] = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
const DPAD_BUTTONS: readonly number[] = [12, 13, 14, 15];
const DEBUG_QUERY = "debug";
export type HowToCardId = "keys" | "pad" | "deck" | "features";
export interface HowToLine {
    readonly cap: string;
    readonly caps: readonly string[];
    readonly name: string;
    readonly bound: boolean;
}
export interface HowToCard {
    readonly id: HowToCardId;
    readonly title: string;
    readonly lines: readonly HowToLine[];
    readonly text: readonly string[];
}
export function padButtonName(b: number, names: readonly string[]): string {
    return names[b] ?? `button ${b}`;
}
export const TEST_ONLY_NAMES: {
    codes352: boolean;
    padUnbound352: boolean;
} = { codes352: false, padUnbound352: false };
export function keyName(code: string, table: Readonly<Record<string, string>>): string {
    if (TEST_ONLY_NAMES.codes352)
        return code;
    let m = /^Key([A-Z])$/.exec(code);
    if (m)
        return m[1]!;
    m = /^Digit([0-9])$/.exec(code);
    if (m)
        return m[1]!;
    m = /^Numpad([0-9])$/.exec(code);
    if (m)
        return `Num ${m[1]!}`;
    if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code))
        return code;
    return Object.prototype.hasOwnProperty.call(table, code) ? table[code]! : code;
}
function lines<T>(c: AppConstants, bound: Record<Action, T | null>, show: (v: T) => string, four: readonly T[], fourCap: string, boundOnly: boolean): HowToLine[] {
    const out: HowToLine[] = [];
    for (const [id, name] of Object.entries(c.howto.actionNames)) {
        const acts = ACTIONS_OF[id] ?? [];
        const have = acts.map((a) => bound[a]).filter((v): v is T => v !== null && v !== undefined);
        const all = id === DIRECTIONS && !TEST_ONLY_NAMES.codes352 && acts.length === four.length && acts.every((a, i) => bound[a] === four[i]);
        const caps = all ? [fourCap] : have.map(show);
        if (caps.length === 0 && boundOnly && !TEST_ONLY_NAMES.padUnbound352)
            continue;
        out.push({ cap: caps.length > 0 ? caps.join(" ") : c.howto.unbound, caps: caps.length > 0 ? caps : [c.howto.unbound], name, bound: caps.length > 0 });
    }
    return out;
}
export function howToCards(c: AppConstants, keys: KeyBindings, pad: PadBindings): HowToCard[] {
    const h = c.howto;
    return [
        { id: "keys", title: h.keysTitle, lines: lines(c, keys, (code: string) => keyName(code, h.keyNames), ARROW_CODES, h.arrows, false), text: [] },
        { id: "pad", title: h.padTitle, lines: lines(c, pad, (b: number) => padButtonName(b, h.padButtons), DPAD_BUTTONS, h.dpad, true), text: [h.padMenu] },
        { id: "deck", title: h.deckTitle, lines: [], text: [h.deck] },
        { id: "features", title: h.featuresTitle, lines: [], text: [...h.features] },
    ];
}
export function howToLayout(wide: boolean): {
    id: HowToCardId;
    column: number;
}[] {
    return wide
        ? [{ id: "keys", column: 0 }, { id: "pad", column: 1 }, { id: "deck", column: 1 }, { id: "features", column: 1 }]
        : [{ id: "deck", column: 0 }, { id: "keys", column: 0 }, { id: "pad", column: 0 }, { id: "features", column: 0 }];
}
export const TEST_ONLY_HOWTO: {
    everyStart: boolean;
    wizardOnly: boolean;
} = { everyStart: false, wizardOnly: false };
export function howToAtStart(setup: {
    readonly done: boolean;
    readonly howto?: boolean;
}, search: string, afterWizard = false): boolean {
    if (new URLSearchParams(search).has(DEBUG_QUERY))
        return false;
    if (TEST_ONLY_HOWTO.wizardOnly && !afterWizard)
        return false;
    return setup.done && (setup.howto === false || TEST_ONLY_HOWTO.everyStart);
}
