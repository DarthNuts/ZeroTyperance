export const APP_DATA_FORMAT = "zt-spec-data/1";
export const APP_SPEC = "ZT-APP-RELEASE";
export const APP_DATA_URL = "release_constants.json";
export const APP_VERSION_ID = "APP.VERSION";
export const UNVERSIONED = "0.0.0-unversioned";
export interface AppConstants {
    readonly title: string;
    readonly notice: string;
    readonly appVersion: string;
    readonly coopServer: string;
    readonly rom: {
        readonly bundled: string;
        readonly bundledNote: string;
        readonly zipMax: number;
        readonly crc32: string;
        readonly pickNote: string;
    };
    readonly romSize: number;
    readonly assetsDb: string;
    readonly settingsKey: string;
    readonly speed: {
        readonly originalBlanks: number;
        readonly customMin: number;
        readonly customMax: number;
        readonly customDefault: number;
    };
    readonly keys: Readonly<Record<"up" | "down" | "left" | "right" | "a" | "b" | "c" | "start" | "menu" | "fullscreen" | "mute" | "stateSave" | "stateLoad" | "savePassword" | "renderer" | "layout" | "moment" | "motionLog", string>>;
    readonly pad: Readonly<Record<"up" | "down" | "left" | "right" | "a" | "b" | "c" | "start" | "menu", number>> & {
        readonly stickDeadZone: number;
        readonly trigger: number;
    };
    readonly audio: {
        readonly volumeDefault: number;
        readonly volumeMax: number;
        readonly volumeStep: number;
    };
    readonly state: {
        readonly slots: number;
        readonly format: number;
        readonly db: string;
    };
    readonly quit: {
        readonly waitMs: number;
        readonly refused: string;
    };
    readonly style: {
        readonly colours: Readonly<Record<"overlay" | "tile" | "line" | "selected" | "accent" | "text" | "secondary" | "icon", string>>;
        readonly fonts: {
            readonly title: string;
            readonly text: string;
        };
        readonly maxW: number;
        readonly narrowW: number;
        readonly heroH: number;
        readonly rootCols: number;
        readonly colsWide: number;
        readonly colsNarrow: number;
        readonly minTouch: number;
        readonly radius: number;
        readonly titleSlant: number;
        readonly dialogW: number;
        readonly headerGap: number;
        readonly hubLines: Readonly<Record<string, string>>;
    };
    readonly howto: {
        readonly keysTitle: string;
        readonly actionNames: Readonly<Record<string, string>>;
        readonly unbound: string;
        readonly padTitle: string;
        readonly padButtons: readonly string[];
        readonly padMenu: string;
        readonly deckTitle: string;
        readonly deck: string;
        readonly featuresTitle: string;
        readonly features: readonly string[];
        readonly keyNames: Readonly<Record<string, string>>;
        readonly arrows: string;
        readonly dpad: string;
    };
    readonly pw: {
        readonly slots: number;
        readonly noticeMs: number;
        readonly none: string;
    };
    readonly mouse: {
        readonly sensMin: number;
        readonly sensMax: number;
        readonly sensDefault: number;
        readonly drain: number;
        readonly capBlanks: number;
        readonly spikeRefMs: number;
        readonly spikeMinCounts: number;
        readonly spikeRateFactor: number;
        readonly spikeConfirmDiv: number;
    };
    readonly modern: {
        readonly keys: Readonly<Record<"forward" | "back" | "strafeLeft" | "strafeRight" | "turnLeft" | "turnRight" | "jump" | "crouch" | "fire" | "nextItem" | "prevItem" | "slot1" | "slot2" | "slot3" | "slot4" | "slot5" | "pause", readonly string[]>>;
        readonly mouse: {
            readonly sensMin: number;
            readonly sensMax: number;
            readonly sensDefault: number;
            readonly smoothMax: number;
        };
        readonly turnBacklogSteps: number;
        readonly pad: Readonly<Record<"forward" | "back" | "strafeLeft" | "strafeRight" | "turnLeft" | "turnRight" | "jump" | "crouch" | "fire" | "nextItem" | "prevItem" | "slot1" | "slot2" | "slot3" | "slot4" | "slot5" | "pause", string>>;
        readonly padTurnDeadZone: number;
        readonly stickSpeed: {
            readonly def: number;
            readonly min: number;
            readonly max: number;
            readonly step: number;
        };
    };
    readonly motionLogBobUnits: number;
    readonly slides: {
        readonly titles: readonly string[];
        readonly texts: readonly string[];
        readonly ms: number;
    };
    readonly extract: {
        readonly startWaitMs: number;
        readonly estimateAfter: number;
        readonly slowMs: number;
    };
    readonly touch: {
        readonly default: "auto" | "on" | "off";
        readonly dpadSize: number;
        readonly dpadDeadzone: number;
        readonly buttonSize: number;
        readonly margin: number;
        readonly opacity: number;
        readonly landscapeRatio: number;
        readonly dpadSizeLandscape: number;
        readonly buttonSizeLandscape: number;
        readonly diamondSpread: number;
        readonly turnCountsPerWidth: number;
        readonly areaDeadzone: number;
    };
}
export const COOP_SERVER_ID = "APP.COOP_SERVER";
export function isCoopServerAddress(v: string): boolean {
    return /^wss?:\/\/[^/?#\s]+(?:[/?#]\S*)?$/i.test(v);
}
function coopServer(v: unknown): string {
    if (typeof v !== "string" || (v !== "" && !isCoopServerAddress(v)))
        throw new Error(`app_release.json: ${COOP_SERVER_ID} is neither empty nor a ws:// / wss:// address`);
    return v;
}
function touchMode(v: string): "auto" | "on" | "off" {
    if (v !== "auto" && v !== "on" && v !== "off")
        throw new Error(`app_release.json: APP.TOUCH.DEFAULT ${v}`);
    return v;
}
interface DataDoc {
    format?: unknown;
    spec?: unknown;
    constants?: unknown;
}
export function appConstantsFrom(doc: unknown): AppConstants {
    const d = doc as DataDoc | null;
    if (!d || typeof d !== "object")
        throw new Error("app_release.json: not an object");
    if (d.format !== APP_DATA_FORMAT)
        throw new Error(`app_release.json: format ${String(d.format)}`);
    if (d.spec !== APP_SPEC)
        throw new Error(`app_release.json: spec ${String(d.spec)}`);
    if (!Array.isArray(d.constants))
        throw new Error("app_release.json: no constants array");
    const byId = new Map<string, unknown>();
    for (const c of d.constants as {
        id?: unknown;
        value?: unknown;
    }[]) {
        if (typeof c.id !== "string" || !c.id.startsWith("APP."))
            throw new Error("app_release.json: a constant without an APP.* id");
        byId.set(c.id, c.value);
    }
    const int = (id: string): number => {
        const v = byId.get(id);
        if (typeof v !== "number" || !Number.isInteger(v))
            throw new Error(`app_release.json: ${id} is not an integer`);
        return v;
    };
    const num = (id: string): number => {
        const v = byId.get(id);
        if (typeof v !== "number" || !Number.isFinite(v))
            throw new Error(`app_release.json: ${id} is not a number`);
        return v;
    };
    const name = (id: string): string => {
        const v = byId.get(id);
        if (typeof v !== "string" || v === "")
            throw new Error(`app_release.json: ${id} is not a name`);
        return v;
    };
    const list = (id: string): readonly string[] => {
        const v = byId.get(id);
        if (!Array.isArray(v) || v.length === 0 || v.some((x) => typeof x !== "string" || x === ""))
            throw new Error(`app_release.json: ${id} is not a list of bindings`);
        return Object.freeze([...(v as string[])]);
    };
    const texts = (id: string, keys?: readonly string[]): Readonly<Record<string, string>> => {
        const v = byId.get(id);
        if (v === null || typeof v !== "object" || Array.isArray(v))
            throw new Error(`app_release.json: ${id} is not an object of texts`);
        const o = v as Record<string, unknown>;
        for (const k of keys ?? Object.keys(o))
            if (typeof o[k] !== "string" || o[k] === "")
                throw new Error(`app_release.json: ${id}.${k} is not a text`);
        return Object.freeze({ ...(o as Record<string, string>) });
    };
    return Object.freeze({
        title: name("APP.TITLE"),
        notice: name("APP.NOTICE"),
        appVersion: byId.has(APP_VERSION_ID) ? name(APP_VERSION_ID) : UNVERSIONED,
        coopServer: coopServer(byId.get(COOP_SERVER_ID)),
        rom: Object.freeze({ bundled: name("APP.ROM.BUNDLED"), bundledNote: name("APP.ROM.BUNDLED_NOTE"), zipMax: int("APP.ROM.ZIP_MAX"), crc32: name("APP.ROM.CRC32"), pickNote: name("APP.ROM.PICK_NOTE") }),
        romSize: int("APP.ROM.SIZE"),
        assetsDb: name("APP.STORE.ASSETS_DB"),
        settingsKey: name("APP.STORE.SETTINGS_KEY"),
        speed: Object.freeze({
            originalBlanks: int("APP.SPEED.ORIGINAL_BLANKS"),
            customMin: int("APP.SPEED.CUSTOM_MIN"),
            customMax: int("APP.SPEED.CUSTOM_MAX"),
            customDefault: int("APP.SPEED.CUSTOM_DEFAULT"),
        }),
        keys: Object.freeze({
            up: name("APP.KEYS.UP"), down: name("APP.KEYS.DOWN"), left: name("APP.KEYS.LEFT"), right: name("APP.KEYS.RIGHT"),
            a: name("APP.KEYS.A"), b: name("APP.KEYS.B"), c: name("APP.KEYS.C"), start: name("APP.KEYS.START"),
            menu: name("APP.KEYS.MENU"), fullscreen: name("APP.KEYS.FULLSCREEN"), mute: name("APP.KEYS.MUTE"),
            stateSave: name("APP.KEYS.STATE_SAVE"), stateLoad: name("APP.KEYS.STATE_LOAD"), savePassword: name("APP.KEYS.SAVE_PASSWORD"), renderer: name("APP.KEYS.RENDERER"), layout: name("APP.KEYS.LAYOUT"), moment: name("APP.KEYS.MOMENT"), motionLog: name("APP.KEYS.MOTIONLOG"),
        }),
        quit: Object.freeze({ waitMs: int("APP.QUIT.WAIT_MS"), refused: name("APP.QUIT.REFUSED") }),
        style: Object.freeze({
            colours: texts("APP.STYLE.COLOURS", ["overlay", "tile", "line", "selected", "accent", "text", "secondary", "icon"]) as AppConstants["style"]["colours"],
            fonts: texts("APP.STYLE.FONTS", ["title", "text"]) as AppConstants["style"]["fonts"],
            maxW: int("APP.STYLE.MAX_W"), narrowW: int("APP.STYLE.NARROW_W"), heroH: int("APP.STYLE.HERO_H"), rootCols: int("APP.STYLE.ROOT_COLS"),
            colsWide: int("APP.STYLE.COLS_WIDE"), colsNarrow: int("APP.STYLE.COLS_NARROW"), minTouch: int("APP.STYLE.MIN_TOUCH"), radius: int("APP.STYLE.RADIUS"),
            titleSlant: int("APP.STYLE.TITLE_SLANT"), hubLines: texts("APP.STYLE.HUB_LINES"),
            dialogW: int("APP.STYLE.DIALOG_W"), headerGap: int("APP.STYLE.HEADER_GAP"),
        }),
        howto: Object.freeze({
            keysTitle: name("APP.HOWTO.KEYS_TITLE"), actionNames: texts("APP.HOWTO.ACTION_NAMES"), unbound: name("APP.HOWTO.UNBOUND"), padTitle: name("APP.HOWTO.PAD_TITLE"),
            padButtons: list("APP.HOWTO.PAD_BUTTONS"), padMenu: name("APP.HOWTO.PAD_MENU"), deckTitle: name("APP.HOWTO.DECK_TITLE"), deck: name("APP.HOWTO.DECK"),
            featuresTitle: name("APP.HOWTO.FEATURES_TITLE"), features: list("APP.HOWTO.FEATURES"),
            keyNames: texts("APP.HOWTO.KEY_NAMES"), arrows: name("APP.HOWTO.ARROWS"), dpad: name("APP.HOWTO.DPAD"),
        }),
        pw: Object.freeze({ slots: int("APP.PW.SLOTS"), noticeMs: int("APP.PW.NOTICE_MS"), none: name("APP.PW.NONE") }),
        mouse: Object.freeze({
            sensMin: int("APP.MOUSE.SENS_MIN"), sensMax: int("APP.MOUSE.SENS_MAX"), sensDefault: int("APP.MOUSE.SENS_DEFAULT"),
            drain: int("APP.MOUSE.DRAIN"), capBlanks: int("APP.MOUSE.CAP_BLANKS"),
            spikeRefMs: int("APP.MOUSE.SPIKE_REF_MS"), spikeMinCounts: int("APP.MOUSE.SPIKE_MIN_COUNTS"), spikeRateFactor: int("APP.MOUSE.SPIKE_RATE_FACTOR"), spikeConfirmDiv: int("APP.MOUSE.SPIKE_CONFIRM_DIV"),
        }),
        state: Object.freeze({ slots: int("APP.STATE.SLOTS"), format: int("APP.STATE.FORMAT"), db: name("APP.STORE.STATES_DB") }),
        pad: Object.freeze({
            up: int("APP.PAD.UP"), down: int("APP.PAD.DOWN"), left: int("APP.PAD.LEFT"), right: int("APP.PAD.RIGHT"),
            a: int("APP.PAD.A"), b: int("APP.PAD.B"), c: int("APP.PAD.C"), start: int("APP.PAD.START"), menu: int("APP.PAD.MENU"),
            stickDeadZone: num("APP.PAD.STICK_DEADZONE"), trigger: num("APP.PAD.TRIGGER"),
        }),
        modern: Object.freeze({
            keys: Object.freeze({
                forward: list("APP.MODERN.KEYS.FORWARD"), back: list("APP.MODERN.KEYS.BACK"),
                strafeLeft: list("APP.MODERN.KEYS.STRAFE_LEFT"), strafeRight: list("APP.MODERN.KEYS.STRAFE_RIGHT"),
                turnLeft: list("APP.MODERN.KEYS.TURN_LEFT"), turnRight: list("APP.MODERN.KEYS.TURN_RIGHT"),
                jump: list("APP.MODERN.KEYS.JUMP"), crouch: list("APP.MODERN.KEYS.CROUCH"), fire: list("APP.MODERN.KEYS.FIRE"),
                nextItem: list("APP.MODERN.KEYS.NEXT_ITEM"), prevItem: list("APP.MODERN.KEYS.PREV_ITEM"),
                slot1: list("APP.MODERN.KEYS.SLOT_1"), slot2: list("APP.MODERN.KEYS.SLOT_2"), slot3: list("APP.MODERN.KEYS.SLOT_3"),
                slot4: list("APP.MODERN.KEYS.SLOT_4"), slot5: list("APP.MODERN.KEYS.SLOT_5"), pause: list("APP.MODERN.KEYS.PAUSE"),
            }),
            mouse: Object.freeze({
                sensMin: int("APP.MODERN.MOUSE.SENS_MIN"), sensMax: int("APP.MODERN.MOUSE.SENS_MAX"),
                sensDefault: int("APP.MODERN.MOUSE.SENS_DEFAULT"), smoothMax: int("APP.MODERN.MOUSE.SMOOTH_MAX"),
            }),
            turnBacklogSteps: int("APP.MODERN.TURN_BACKLOG_STEPS"),
            pad: Object.freeze({
                forward: name("APP.MODERN.PAD.FORWARD"), back: name("APP.MODERN.PAD.BACK"),
                strafeLeft: name("APP.MODERN.PAD.STRAFE_LEFT"), strafeRight: name("APP.MODERN.PAD.STRAFE_RIGHT"),
                turnLeft: name("APP.MODERN.PAD.TURN_LEFT"), turnRight: name("APP.MODERN.PAD.TURN_RIGHT"),
                jump: name("APP.MODERN.PAD.JUMP"), crouch: name("APP.MODERN.PAD.CROUCH"), fire: name("APP.MODERN.PAD.FIRE"),
                nextItem: name("APP.MODERN.PAD.NEXT"), prevItem: name("APP.MODERN.PAD.PREV"),
                slot1: name("APP.MODERN.PAD.SLOT1"), slot2: name("APP.MODERN.PAD.SLOT2"), slot3: name("APP.MODERN.PAD.SLOT3"),
                slot4: name("APP.MODERN.PAD.SLOT4"), slot5: name("APP.MODERN.PAD.SLOT5"), pause: name("APP.MODERN.PAD.PAUSE"),
            }),
            padTurnDeadZone: num("APP.MODERN.PAD.TURN_DEADZONE"),
            stickSpeed: Object.freeze({ def: int("APP.MODERN.STICK_SPEED.DEFAULT"), min: int("APP.MODERN.STICK_SPEED.MIN"), max: int("APP.MODERN.STICK_SPEED.MAX"), step: int("APP.MODERN.STICK_SPEED.STEP") }),
        }),
        motionLogBobUnits: int("APP.MOTIONLOG.BOB_UNITS"),
        touch: Object.freeze({
            default: touchMode(name("APP.TOUCH.DEFAULT")),
            dpadSize: num("APP.TOUCH.DPAD_SIZE"), dpadDeadzone: num("APP.TOUCH.DPAD_DEADZONE"), buttonSize: num("APP.TOUCH.BUTTON_SIZE"),
            margin: num("APP.TOUCH.MARGIN"), opacity: num("APP.TOUCH.OPACITY"),
            landscapeRatio: num("APP.TOUCH.LANDSCAPE_RATIO"), dpadSizeLandscape: num("APP.TOUCH.DPAD_SIZE_LANDSCAPE"), buttonSizeLandscape: num("APP.TOUCH.BUTTON_SIZE_LANDSCAPE"),
            diamondSpread: num("APP.TOUCH.DIAMOND_SPREAD"), turnCountsPerWidth: num("APP.TOUCH.TURN_COUNTS_PER_WIDTH"), areaDeadzone: num("APP.TOUCH.AREA_DEADZONE"),
        }),
        slides: slidesFrom(list("APP.SLIDES.TITLES"), list("APP.SLIDES.TEXTS"), int("APP.SLIDES.MS")),
        extract: Object.freeze({ startWaitMs: int("APP.EXTRACT.START_WAIT_MS"), estimateAfter: int("APP.EXTRACT.ESTIMATE_AFTER"), slowMs: int("APP.EXTRACT.SLOW_MS") }),
        audio: Object.freeze({ volumeDefault: int("APP.AUDIO.VOLUME_DEFAULT"), volumeMax: int("APP.AUDIO.VOLUME_MAX"), volumeStep: int("APP.AUDIO.VOLUME_STEP") }),
    });
}
function slidesFrom(titles: readonly string[], texts: readonly string[], ms: number): AppConstants["slides"] {
    if (titles.length !== texts.length)
        throw new Error(`app_release.json: APP.SLIDES.TITLES has ${titles.length} titles, APP.SLIDES.TEXTS ${texts.length} texts`);
    if (ms <= 0)
        throw new Error("app_release.json: APP.SLIDES.MS is not positive");
    return Object.freeze({ titles, texts, ms });
}
