/// <reference lib="dom" />
import { NO_LEVEL_NOTICE, buildMoment, momentFileName, savedNotice } from "./moment.js";
import { downloadText, momentPictures } from "./moment_page.js";
import type { AppConstants } from "./constants.js";
import type { AssetStore } from "./store.js";
import { GameHost } from "./game.js";
import { pagePackDoc } from "./page_pack.js";
import type { BundleSource } from "./game.js";
import { clearBinding, clearModernBinding, clearModernPad, pageRowLayout, isClearKey, type ClearPart, type InputPage, type InputRowDesc } from "./input_rows.js";
import { deviceRowText, listDevices, stepDevice } from "./pad_device.js";
import { numberCells, numberClick, numberKey } from "./number_row.js";
import type { NumberRow } from "./number_row.js";
import { ACTIONS, HOTKEYS, InputState, defaultKeyBindings, defaultPadBindings, rebindKey, rebindPad } from "./input.js";
import type { Action } from "./input.js";
import { TouchVisibility } from "./touch.js";
import { TouchOverlay } from "./touch_dom.js";
import { hudAt, hudRegions } from "./touch_hud.js";
import { ADD_TO_HOME_LINE, ADD_TO_HOME_NOTE, LandscapeTurn, fullscreenControlDrawn, fullscreenEnvOf, fullscreenOffer } from "./fullscreen.js";
import type { FullscreenOffer } from "./fullscreen.js";
import { OriginalMouse } from "./mouse.js";
import { PointerFilter } from "./pointer_filter.js";
import { turnBacklogText, stepChoice, touchValueText, TOUCH_AREA_VALUES, TOUCH_LAYOUT_VALUES, TOUCH_SHOW_VALUES, TOUCH_STICK_VALUES } from "./input_rows.js";
import type { TouchPrefs } from "./touch_input.js";
import type { CaptureMode } from "./mouse_dom.js";
import { attachMouse } from "./mouse_dom.js";
import { installMotionLogInBrowser, motionLogKey } from "./motion_log.js";
import type { InstalledMotionLog } from "./motion_log.js";
import { MODERN_ACTIONS, ModernInputState, defaultModernBindings, modernCapsFrom, mouseCode, rebindModern, wheelCode } from "./modern_input.js";
import type { ModernAction, ModernConfig } from "./modern_input.js";
import { ownPauseOpen, screenByte } from "./play_presses.js";
import { OwnStepsSinceSnapshot, coopSeatPlays, predictedTurn, storedTurnsAfter } from "./own_turn.js";
import type { CoopLive } from "./coop_live.js";
import type { ModernDescriptor } from "../modern/seat.js";
import { MODERN_IDLE } from "../modern/canonical.js";
import { CHARACTER_NAMES, createCoopPage, onlineConnector } from "./coop_dom.js";
import { askHealth } from "../net/server_client.js";
import type { CoopPageController, WaitingScreen } from "./coop_dom.js";
import { REASON_OWN_ERROR } from "../net/rollback.js";
import { padPoll, type GamepadLike } from "./pad_poll.js";
import { defaultModernPad, heldPadInputs, padInputName, rebindModernPad, type PadFrame } from "./modern_pad.js";
import { paintScreen, realGameOver, realOwnPause, realPartnerInfo, realSeatScreen, seatHearsEffect } from "./coop_live.js";
import { STEP_CLOCK_TICK_MS, STEP_CLOCK_WORKER_SOURCE, workerStepClock } from "./step_clock.js";
import type { ClockWorker } from "./step_clock.js";
import { netConstantsFrom } from "../net/constants.js";
import { ORIGINAL_SCHEME, packModernPad } from "../net/scheme.js";
import type { SeatScheme } from "../net/scheme.js";
import type { NetConstants } from "../net/constants.js";
import { HOWTO_ROW, INPUT_SUB_PAGES, MenuModel, ROWS, SETTINGS_ROW, SETTINGS_ROWS, menuKeyOf } from "./menu.js";
import { iconOf, isWide, tileCss } from "./tiles.js";
import { howToAtStart, howToCards, howToLayout, keyName as keyNameOf } from "./howto.js";
import { ANSWERS, Question, TEST_ONLY_QUESTION, type Answer } from "./question.js";
import { familyCss } from "./fonts.js";
import { SetupWizard, VOICE_INTERVAL_LABEL, closeWizard, finishWizard, withWizardValues } from "./wizard.js";
import type { MenuEffect, MenuKey, PageId } from "./menu.js";
import { CHEAT_ROWS, FIX990_ROW, cheatValue, stepCheat } from "./cheats_page.js";
import { freeEntryProblem, loadAlphabet, loadPasswords } from "./quickstart.js";
import type { PasswordRow } from "./quickstart.js";
import { checkPassword, clearSlot, loadExtraCodes, normalizeEntry, readSlots as readPasswordSlots, storeInSlot } from "./passwords.js";
import type { ExtraCode, PasswordTarget } from "./passwords.js";
import { passwordCodecFrom } from "../password/codec.js";
import type { PasswordCodecTables } from "../password/codec.js";
import { slotLabel, slotNumbers, slotStatus, stateStorage } from "./states.js";
import type { StateRecord } from "./states.js";
import { defaultSettings, loadSettings, saveSettings } from "./settings.js";
import type { IntroMode, KeyValueStorage, Settings } from "./settings.js";
import { RENDERER_LABELS, rendererChoice } from "./settings.js";
import { GAMEPLAY_ROW_IDS, HAND_SIZE_MAX_TENTHS, HAND_SIZE_MIN_TENTHS, INTRO_MODES, VOICE_INTERVAL_MAX, VOICE_INTERVAL_MIN, VOICE_MODES, MAP_OPACITY_MAX, MAP_OPACITY_STEP, cycle, adjustHdRow, drawnRenderer, hdDrawSettings, hudPageShown, hudRowIds, rendererNote, videoRowIds } from "./settings.js";
import type { FovRange, GameplayRowId, HudRowId, VideoRowId } from "./settings.js";
import { mountPing, pingRefresher } from "./ping.js";
import { hasWebgl2 } from "./webgl2_check.js";
import { withAddressChoices } from "./address_settings.js";
import type { AddressChoices } from "./address_settings.js";
import { hdConstantsFrom } from "../rend/hd/constants.js";
import { placeConstantsFrom, setPlaceConstants } from "../coop/place.js";
import type { GameViewGuard } from "./leaving.js";
import { ABOUT_ROWS, storageQuestion } from "./storage_actions.js";
import { QUIT_QUESTION, quitRowShown, type QuitWindow } from "./quit.js";
export interface ReleaseDeps {
    consts: AppConstants;
    store: AssetStore;
    md5: string;
    version: string;
    storage: KeyValueStorage | undefined;
    onReextract(): void;
    onForget(): Promise<void>;
    onResetSettings?(): Promise<void>;
    onClearAssets?(): Promise<void>;
    bundleSource?: BundleSource;
    passwordsJson?: unknown;
    alphabetJson?: unknown;
    guard?: GameViewGuard;
    hdJson?: unknown;
    webgl2?: boolean;
    addressChoices?: AddressChoices;
    search?: string;
    quitWindow?: QuitWindow;
}
export const PASSWORD_URLS: readonly string[] = ["password_floors"];
export const ALPHABET_URLS: readonly string[] = ["password_codec"];
export const MODERN_URLS: readonly string[] = ["player_modern"];
export const NET_URLS: readonly string[] = ["net_rollback"];
export const COOP_URLS: readonly string[] = ["coop"];
export const HD_URLS: readonly string[] = ["rend_hd"];
const SEED_RANGE = 2 ** 32;
const STEP_CLOCK_WORKER_FILE = "dist/impl/release/step_clock_worker.js";
const FREE_ENTRY_LENGTH = 9;
const fetchFirst = (names: readonly string[]): Promise<unknown> => pagePackDoc(names);
const PAGE_KEY_ROWS: readonly Action[] = ["renderer", "layout", "moment", "motion_log"];
const PAD_MENU_CHOOSE = 0;
const PAD_MENU_BACK = 1;
const PAD_GAME_BUTTONS: readonly Action[] = ["a", "b", "c"];
export const TEST_ONLY_APP: {
    padMenu338: boolean;
    fixedKeys336: boolean;
    trace: ((a: string) => void) | null;
} = { padMenu338: false, fixedKeys336: false, trace: null };
const ACTION_LABELS: Readonly<Record<Action, string>> = {
    up: "Up", down: "Down", left: "Left", right: "Right", a: "A", b: "B", c: "C", start: "Start",
    a_up: "A + Up", a_down: "A + Down", a_left: "A + Left", a_right: "A + Right",
    menu: "Menu", fullscreen: "Full screen", mute: "Mute", state_save: "Save state (slot 1)", state_load: "Load state (slot 1)",
    pw_save: "Save password",
    renderer: "Renderer", layout: "HUD layout", moment: "Moment file", motion_log: "Motion log",
};
const MODERN_LABELS: Readonly<Record<ModernAction, string>> = {
    forward: "Forward", back: "Back", strafeLeft: "Strafe left", strafeRight: "Strafe right", turnLeft: "Turn left", turnRight: "Turn right",
    jump: "Jump", crouch: "Crouch", fire: "Fire", nextItem: "Next item", prevItem: "Previous item",
    slot1: "Slot 1", slot2: "Slot 2", slot3: "Slot 3", slot4: "Slot 4", slot5: "Slot 5", pause: "Pause (Start)",
};
const PERCENT_MAX = 100;
const INTRO_LABELS: Readonly<Record<IntroMode, string>> = { none: "None", start: "By Start button", skip: "Skip" };
export const TEST_ONLY_TILES: {
    rowMenu39: boolean;
    alwaysWide: boolean;
    fieldsUnder352: boolean;
} = { rowMenu39: false, alwaysWide: false, fieldsUnder352: false };
const DIALOG_MARGIN = 16;
export async function mountRelease(container: HTMLElement, deps: ReleaseDeps): Promise<() => void> {
    const c = deps.consts;
    const hdDoc = deps.hdJson ?? (await fetchFirst(HD_URLS).catch(() => undefined));
    const hdC = hdDoc === undefined ? null : hdConstantsFrom(hdDoc);
    const fovRange: FovRange | undefined = hdC ? { min: hdC.FOV.MIN, max: hdC.FOV.MAX } : undefined;
    const webgl2 = deps.webgl2 ?? hasWebgl2(() => document.createElement("canvas"));
    let settings: Settings = loadSettings(deps.storage, c, fovRange);
    if (deps.addressChoices !== undefined)
        settings = withAddressChoices(settings, deps.addressChoices);
    const input = new InputState(settings.input.keys, settings.input.pad, c.pad.stickDeadZone);
    const menu = new MenuModel(false);
    let menuOpen = true;
    let latch = 0;
    let capture: {
        action: Action;
    } | null = null;
    let note = "";
    const touchVis = new TouchVisibility(settings.input.touch);
    const style = document.createElement("style");
    style.textContent = tileCss(c.style);
    document.head.appendChild(style);
    container.classList.add("zt-root");
    const gameDiv = document.createElement("div");
    gameDiv.className = "zt-game";
    const menuDiv = document.createElement("div");
    menuDiv.className = "zt-menu";
    const panel = document.createElement("div");
    panel.className = "zt-panel";
    menuDiv.appendChild(panel);
    container.append(gameDiv, menuDiv);
    const fsOffer = (): FullscreenOffer => fullscreenOffer(fullscreenEnvOf(document, window, navigator as {
        standalone?: boolean;
        maxTouchPoints?: number;
    }));
    const landscapeTurn = new LandscapeTurn();
    const touchLevel = (): boolean => stepsRunNow() && !game.pauseOpen;
    const touchModern = (): boolean => modernLive() !== null && touchLevel();
    const touchPrefs = (): TouchPrefs => ({ layout: settings.input.touch_layout, stick: settings.input.touch_stick, area: settings.input.touch_area });
    const touchHud = (): ReturnType<typeof hudRegions> | null => (hdC === null || gameDiv.clientWidth <= 0 || gameDiv.clientHeight <= 0 ? null : hudRegions({
        stageW: gameDiv.clientWidth, stageH: gameDiv.clientHeight, renderer: drawnRenderer(settings, webgl2), layout: settings.video.hd.layout,
        mapSize: settings.video.hd.map_size, keepAspect: settings.video.keep_aspect, scale: settings.video.scale, dpr: window.devicePixelRatio || 1,
    }, hdC));
    const touch = new TouchOverlay(gameDiv, c, {
        held: (actions) => {
            const before = input.controllerByte();
            input.setTouch(actions);
            latch |= input.controllerByte() & ~before;
            for (const e of input.takeEdges())
                onAction(e);
        },
        modern: (a, down) => { modernLive()?.touch(a, down, stepsRunNow()); },
        modernTap: (a) => { modernLive()?.tap(a, stepsRunNow()); },
        turn: (counts) => { modernLive()?.motion(counts); },
        originalTurn: (dx) => { if (!modernOn())
            mouse.touchMove(dx); },
        menu: () => { onAction("menu"); },
        began: (id) => { if (landscapeTurn.touch(fsOffer(), document.fullscreenElement !== null))
            touch.ask(id); },
    }, () => {
        const hud = touchHud();
        const inLevel = stepsRunNow();
        return {
            prefs: touchPrefs(), level: touchLevel(), modern: touchModern(), fullscreen: fullscreenControlDrawn(fsOffer(), document.fullscreenElement !== null),
            cards: inLevel && hud !== null ? hud.cards : null, hudAt: hud === null ? null : (x, y) => hudAt(x, y, hud),
        };
    }, () => { if (fsOffer() === "offered" && !document.fullscreenElement)
        toggleFullscreen(); }, (id) => mouseAtt.touchCaptured(id));
    let touchKey = "";
    const touchFrame = (): void => {
        const shown = game.running && !menuOpen && touchVis.visible;
        landscapeTurn.stage(gameDiv.clientWidth, gameDiv.clientHeight, shown, document.fullscreenElement !== null);
        if (!shown)
            return;
        const key = [gameDiv.clientWidth, gameDiv.clientHeight, touchModern(), touchLevel(), stepsRunNow(), settings.input.touch_layout, settings.input.touch_stick, settings.input.touch_area, fsOffer(), document.fullscreenElement !== null, drawnRenderer(settings, webgl2), settings.video.hd.layout, settings.video.hd.map_size, settings.video.keep_aspect, settings.video.scale].join("|");
        if (key !== touchKey) {
            touchKey = key;
            touch.draw();
        }
    };
    const noticeDiv = document.createElement("div");
    noticeDiv.style.cssText = "position:absolute;left:0;right:0;top:0;padding:4px 12px;background:rgba(0,0,0,.7);font-size:15px;z-index:3;text-align:center";
    noticeDiv.hidden = true;
    container.appendChild(noticeDiv);
    let noticeTimer: ReturnType<typeof setTimeout> | null = null;
    const showNotice = (text: string): void => {
        noticeDiv.textContent = text;
        noticeDiv.hidden = false;
        if (noticeTimer)
            clearTimeout(noticeTimer);
        noticeTimer = setTimeout(() => { noticeDiv.hidden = true; }, c.pw.noticeMs);
    };
    const mouse = new OriginalMouse(c.mouse, settings.input.mouse.sensitivity);
    const pointer = new PointerFilter(c.mouse);
    let captureMode: CaptureMode = "plain";
    const modernOn = (): boolean => settings.input.scheme === "modern";
    mouse.enabled = settings.input.mouse.enabled || modernOn();
    const modernCfg = (): ModernConfig => ({
        bindings: settings.input.modern.keys, mouse: settings.input.modern.mouse,
        turnCap: settings.input.modern.turn_cap, crouchToggle: settings.input.modern.crouch_toggle,
        turnBacklogSteps: settings.input.modern.turn_backlog === "steps6" ? c.modern.turnBacklogSteps : null,
        pad: { bindings: settings.input.modern.pad, stickSpeed: settings.input.modern.stick_speed, stickDeadZone: c.pad.stickDeadZone, trigger: c.pad.trigger, turnDeadZone: c.modern.padTurnDeadZone },
    });
    let modernIn: ModernInputState | null = null;
    let modernCapture: ModernAction | null = null;
    void fetchFirst(MODERN_URLS).then((doc) => { modernIn = new ModernInputState(modernCfg(), modernCapsFrom(doc), () => performance.now()); }, () => { note = "The Modern scheme's data could not be loaded: the Original scheme is used."; if (menuOpen)
        render(); });
    const modernLive = (): ModernInputState | null => (modernOn() ? modernIn : null);
    const syncModern = (): void => {
        modernIn?.configure(modernCfg());
        mouse.enabled = settings.input.mouse.enabled || modernOn();
        if (!mouse.enabled)
            mouseAtt.release();
        menu.setItemCount("input", items("input").length);
    };
    let motion: InstalledMotionLog | null = null;
    let mouseBits = 0;
    const mouseAtt = attachMouse(gameDiv, mouse, () => game.running && !menuOpen, () => {
        if (!menuOpen) {
            menu.open(gameOn(), canSavePassword());
            setMenuOpen(true);
            render();
        }
    }, {
        move: (dx) => pointer.add(dx, performance.now()),
        raw: () => settings.input.mouse.raw,
        onMode: (m) => { captureMode = m; },
        onRelease: () => { pointer.reset(); },
    });
    const syncTouch = (): void => touch.setVisible(game.running && !menuOpen && touchVis.visible);
    const save = (): void => { saveSettings(deps.storage, c, settings, fovRange); };
    const game: GameHost = new GameHost({
        container: gameDiv, consts: c, store: deps.store, md5: deps.md5, version: deps.version,
        getSettings: () => settings,
        pad: (): number => {
            const v: number = menuOpen ? 0 : screenByte(latch | input.controllerByte() | (modernOn() ? 0 : mouseBits), modernLive(), game.pauseOpen);
            latch = 0;
            motion?.log.noteControllerByte(v);
            return v;
        },
        modern: (): ModernDescriptor | null => {
            const m = modernLive();
            if (m === null)
                return null;
            const stepInput = m.stepInput();
            ownSteps.ran(stepInput.mouse_turn);
            motion?.log.noteModernMouseTurn(stepInput.mouse_turn);
            return { scheme: "modern", turnCap: settings.input.modern.turn_cap, selection: settings.input.modern.selection, input: stepInput };
        },
        modernTurn: (newestStep, onePlayerPlays) => {
            const m = modernLive();
            if (m === null || (coopSession && sessionScheme.scheme !== "modern"))
                return null;
            newestKeptStep = newestStep;
            if (coopSession) {
                const pg = coopLiveNow?.coop.page;
                if (!pg)
                    return 0;
                return predictedTurn({ played: coopSeatPlays(pg, pg.seat, menuOpen), stored: storedTurnsAfter(pg, newestStep).sum, pending: m.pendingMouseTurn(), delay: pg.delay, mouseTurnMax: m.mouseTurnMax });
            }
            const played = onePlayerPlays && !menuOpen;
            if (!played)
                ownSteps.clear();
            return predictedTurn({ played, stored: ownSteps.sum, pending: m.pendingMouseTurn(), delay: 0, mouseTurnMax: m.mouseTurnMax });
        },
        webgl2,
        ...(deps.bundleSource ? { bundleSource: deps.bundleSource } : {}),
    });
    (globalThis as {
        __ztTurnCarry?: (step: number | null) => void;
    }).__ztTurnCarry = (step) => { if (step === null)
        ownSteps.snapshot(); };
    motion = installMotionLogInBrowser({
        settings: () => ({
            renderer: settings.video.renderer, layout: settings.video.hd.layout, smoothMotion: settings.video.hd.smooth_motion, resolution: settings.video.hd.resolution,
            speedMode: settings.speed.mode, customStepsPerSecond: settings.speed.custom_steps, inputScheme: settings.input.scheme,
            originalMouseEnabled: settings.input.mouse.enabled, originalMouseSensitivity: settings.input.mouse.sensitivity,
            modernMouseSensitivity: settings.input.modern.mouse.sensitivity, modernMouseAcceleration: settings.input.modern.mouse.accel,
            modernMouseDeceleration: settings.input.modern.mouse.decel, modernMouseSmoothingSteps: settings.input.modern.mouse.smoothing, modernTurnCap: settings.input.modern.turn_cap,
            modernTurnBacklog: settings.input.modern.turn_backlog, rawMouse: settings.input.mouse.raw, captureMode,
            devicePixelRatio: window.devicePixelRatio, innerWidthPx: window.innerWidth, innerHeightPx: window.innerHeight,
        }),
        renderer: () => settings.video.renderer,
        mouseLocked: () => mouseAtt.locked,
        levelPlayed: () => levelPlayedNow(),
        bobUnits: c.motionLogBobUnits,
        notice: (text) => showNotice(text),
    });
    interface Item {
        named?: boolean;
        label: string;
        value: string;
        cells?: {
            id: "saved" | "default" | "save" | "load";
            text: string;
        }[];
        group?: string;
        num?: NumberRow;
        clear?: () => void;
    }
    let passwords: PasswordRow[] | null = null;
    let alphabet = "";
    let freeEntry: string | null = null;
    let extras: ExtraCode[] = [];
    let codec: PasswordCodecTables | null = null;
    const pwCell: ("saved" | "default")[] = [];
    const check = (code: string): PasswordTarget | null => (codec ? checkPassword(codec, code) : null);
    const savedSlots = (): string[] => readPasswordSlots(settings.passwords.saved, c.pw.slots, codec ? check : null);
    const levelName = (t: {
        episode: number;
        floor: number;
    }): string => passwords?.find((r) => r.episode === t.episode && r.floor === t.floor)?.name ?? `episode ${t.episode + 1} floor ${t.floor}`;
    let coopSession = false;
    let coopLiveNow: CoopLive | null = null;
    let newestKeptStep: number | null = null;
    const ownSteps = new OwnStepsSinceSnapshot();
    const gameOn = (): boolean => game.running || coopSession || (coopCtl?.inSession ?? false);
    let sessionScheme: SeatScheme = ORIGINAL_SCHEME;
    const characterPair = (v: unknown): readonly [
        number,
        number
    ] => (Array.isArray(v) && typeof v[0] === "number" && typeof v[1] === "number" ? [v[0], v[1]] : [0, 0]);
    let coopCtl: CoopPageController | null = null;
    function leaveGameView(): void {
        coopCtl?.quit();
        stopPing();
        game.coopHdHide();
        coopSession = false;
        partnerDiv.hidden = true;
    }
    function dropSessionView(): void {
        stopPing();
        game.coopHdHide();
        coopSession = false;
        partnerDiv.hidden = true;
    }
    function endCoopGame(): void {
        if (coopCtl === null || !(coopSession || coopCtl.inSession))
            return;
        leaveGameView();
    }
    let coopError = "";
    const pingPlate = mountPing(gameDiv);
    let pingStop: {
        stop(): void;
    } | null = null;
    const stopPing = (): void => { pingStop?.stop(); pingStop = null; pingPlate.set(null); };
    const partnerDiv = document.createElement("div");
    partnerDiv.style.cssText = "position:absolute;left:0;right:0;bottom:0;padding:4px 12px;background:rgba(0,0,0,.7);font:14px sans-serif;z-index:3;text-align:center";
    partnerDiv.hidden = true;
    container.appendChild(partnerDiv);
    const unguard = deps.guard?.add(() => leaveGameView()) ?? ((): void => undefined);
    async function prepareCoop(): Promise<void> {
        if (coopCtl)
            return;
        try {
            const [netDoc, coopDoc, pwDoc] = await Promise.all([fetchFirst(NET_URLS), fetchFirst(COOP_URLS), deps.passwordsJson ?? fetchFirst(PASSWORD_URLS)]);
            const net: NetConstants = netConstantsFrom(netDoc as Parameters<typeof netConstantsFrom>[0]);
            setPlaceConstants(placeConstantsFrom(coopDoc));
            const offsetX = (coopDoc as {
                constants: {
                    id: string;
                    value: unknown;
                }[];
            }).constants.find((x) => x.id === "COOP.START_OFFSET_X")?.value;
            if (typeof offsetX !== "number")
                throw new Error("coop.json: no COOP.START_OFFSET_X");
            const coopValue = (id: string): number => { const v = (coopDoc as {
                constants: {
                    id: string;
                    value: unknown;
                }[];
            }).constants.find((x) => x.id === id)?.value; if (typeof v !== "number")
                throw new Error(`coop.json: no ${id}`); return v; };
            const voices = coopValue("COOP.SOUND.VOICES");
            const seatRules = { bodyRadius: coopValue("COOP.BODY_RADIUS"), exitCountdown: coopValue("COOP.EXIT_COUNTDOWN") };
            loadPasswords(pwDoc);
            if (!(await game.coopReady()))
                throw new Error("the game core did not come up");
            const screens = game.coopScreens(() => coopCtl?.hostStart?.code ?? null);
            if (screens === null)
                throw new Error("the title menu or the character select is not loaded");
            coopCtl = createCoopPage({
                passwordChoice: { rows: () => passwords, extras: () => extras, saved: () => savedSlots(), check, levelName, store: storePassword, load: loadPasswordList },
                net, app: c, getSettings: () => settings, hello: { version: c.appVersion, md5: deps.md5 },
                connector: (server, reach) => onlineConnector(server, settings, net, undefined, reach),
                page: { protocol: location.protocol, host: location.host },
                health: () => askHealth({ protocol: location.protocol, host: location.host }, net.serverReachMs, (u, i) => fetch(u, { ...i, cache: "no-store" })),
                saveServer: (server) => { settings = { ...settings, net: { ...settings.net, server } }; save(); },
                makeCore: (start) => {
                    const point = start.options["start"] as Parameters<GameHost["coopCore"]>[0];
                    const core = game.coopCore(point, start.seed, offsetX, characterPair(start.options["characters"]), seatRules);
                    if (core === null)
                        throw new Error("this start point could not be built");
                    return core;
                },
                scheme: (): SeatScheme => {
                    sessionScheme = modernLive() !== null ? { scheme: "modern", turnCap: settings.input.modern.turn_cap, selection: settings.input.modern.selection } : ORIGINAL_SCHEME;
                    return sessionScheme;
                },
                screens, onScreenEvents: (evs) => { game.coopScreenEvents(evs); },
                sessionAudio: (seat) => { game.coopAudio(seat === null ? null : { seat, voices }); },
                characterNames: CHARACTER_NAMES,
                live: {
                    now: () => performance.now(),
                    pad: () => {
                        readGamepad();
                        const v = latch | input.controllerByte();
                        latch = 0;
                        if (sessionScheme.scheme === "modern") {
                            const m = modernLive();
                            const pg = coopLiveNow?.coop.page;
                            const byte = screenByte(v, m, pg ? ownPauseOpen(pg, pg.seat) : false);
                            return packModernPad(m === null ? MODERN_IDLE : m.stepInput(), byte);
                        }
                        return v;
                    },
                    menuOpen: () => menuOpen,
                    turnsSent: () => { const pg = coopLiveNow?.coop.page; return pg && sessionScheme.scheme === "modern" ? storedTurnsAfter(pg, newestKeptStep).turns : []; },
                    drawScreen: (pic) => {
                        game.coopHdHide();
                        const ctx = game.canvasElement?.getContext("2d");
                        if (!ctx)
                            return;
                        if (ctx.canvas.width !== pic.width || ctx.canvas.height !== pic.height) {
                            ctx.canvas.width = pic.width;
                            ctx.canvas.height = pic.height;
                        }
                        ctx.putImageData(new ImageData(new Uint8ClampedArray(pic.rgba), pic.width, pic.height), 0, 0);
                    },
                    draw: (seat, _step, core) => {
                        const scr = realSeatScreen(core, seat);
                        const ctx = game.canvasElement?.getContext("2d");
                        if (scr)
                            game.coopHdFrame(core, seat, scr, {
                                original: () => { if (ctx)
                                    paintScreen(ctx, scr); },
                                black: () => { if (ctx) {
                                    ctx.fillStyle = "#000";
                                    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
                                } },
                            });
                        else
                            game.coopHdHide();
                    },
                    ownPause: realOwnPause,
                    onStepError: (text, err) => { console.error(`${REASON_OWN_ERROR}: ${text}`, err); },
                    drawOwn: (scr) => { game.coopHdHide(); const ctx = game.canvasElement?.getContext("2d"); if (ctx)
                        paintScreen(ctx, scr); },
                    drawComposed: (seat, scr) => {
                        const core = coopLiveNow?.coop.page.core;
                        const ctx = game.canvasElement?.getContext("2d");
                        if (!core) {
                            game.coopHdHide();
                            if (ctx)
                                paintScreen(ctx, scr);
                            return;
                        }
                        game.coopHdFrame(core, seat, scr, {
                            original: () => { if (ctx)
                                paintScreen(ctx, scr); },
                            black: () => { if (ctx) {
                                ctx.fillStyle = "#000";
                                ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
                            } },
                        });
                    },
                    sound: (seat, e) => { if (seatHearsEffect(seat, e))
                        game.coopSounds([e.id as string]); },
                    audio: (seat, list) => { game.coopSounds(list.filter((e) => seatHearsEffect(seat, e)).map((e) => e.id as string)); },
                    partnerInfo: realPartnerInfo,
                    gameBlanks: (n) => game.coopGameBlanks(n),
                    gameOver: realGameOver,
                    stepClock: workerStepClock(() => new Worker(new URL(STEP_CLOCK_WORKER_FILE, document.baseURI), { type: "module" }) as unknown as ClockWorker, () => performance.now(), { setInterval: (f, ms) => setInterval(f, ms), clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>) }, STEP_CLOCK_TICK_MS, [() => new Worker(URL.createObjectURL(new Blob([STEP_CLOCK_WORKER_SOURCE], { type: "text/javascript" }))) as unknown as ClockWorker]),
                    raf: (cb) => requestAnimationFrame(cb),
                    cancelRaf: (h) => cancelAnimationFrame(h as number),
                },
                requestRender: () => { if (menuOpen) {
                    menu.setItemCount("coop", items("coop").length);
                    render();
                } },
                onSessionStart: (live) => {
                    coopSession = true;
                    coopLiveNow = live;
                    ownSteps.clear();
                    newestKeptStep = null;
                    pingStop?.stop();
                    pingStop = pingRefresher(() => (settings.video.show_ping ? live.pingText() : null), pingPlate, { setInterval: (f, ms) => setInterval(f, ms), clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>) }, net.echoEveryMs);
                    partnerDiv.hidden = false;
                    menuOpen = false;
                    menuDiv.hidden = true;
                    gameDiv.hidden = false;
                    input.releaseAll();
                    latch = 0;
                },
                onSessionEnd: (reason, lost) => { note = reason.startsWith(REASON_OWN_ERROR) ? `${reason}.` : lost ? `PLAYER CONNECTION LOST: ${reason}. You play on alone.` : `The session ended: ${reason}. You play on alone.`; },
                onSessionDropped: () => { dropSessionView(); },
                onGameOver: () => {
                    coopSession = false;
                    stopPing();
                    partnerDiv.hidden = true;
                    coopCtl?.quit();
                    note = "";
                    menu.open(false);
                    setMenuOpen(true);
                    render();
                },
                onLine: (l) => { partnerDiv.textContent = l; },
                rand: Math.random,
                seed: () => Math.floor(Math.random() * SEED_RANGE) >>> 0,
            });
        }
        catch (err) {
            coopError = `Co-op is not available: ${err instanceof Error ? err.message : String(err)}`;
        }
        if (menuOpen && menu.page === "coop") {
            menu.setItemCount("coop", items("coop").length);
            render();
        }
    }
    let loadingPasswords = false;
    let ask: {
        q: Question;
        from: "quit" | {
            row: number;
        };
    } | null = null;
    menu.cols = { root: c.style.rootCols, wide: c.style.colsWide, narrow: c.style.colsNarrow };
    const wideNow = (): boolean => TEST_ONLY_TILES.alwaysWide || isWide(window.innerWidth, window.innerHeight, c.style.narrowW);
    menu.wide = wideNow();
    menu.kindOf = (page, index) => { const r = items(page)[index]; return r?.num ? "number" : r?.cells ? "cells" : "plain"; };
    window.addEventListener("resize", () => { const w = wideNow(); if (w !== menu.wide) {
        menu.wide = w;
        if (menuOpen)
            render();
    } });
    let quitRefused = false;
    menu.quitRow = quitRowShown(deps.search ?? "");
    function quitNow(): void {
        const win: QuitWindow = deps.quitWindow ?? window;
        leaveGameView();
        game.pause();
        win.close();
        setTimeout(() => { if (!win.closed) {
            quitRefused = true;
            if (menuOpen)
                render();
        } }, c.quit.waitMs);
    }
    function rootItems(): Item[] {
        const q = menu.quitIndex;
        return menu.rootLabels().map((label, i): Item => ({ label, value: i === q && quitRefused ? c.quit.refused : "" }));
    }
    const states = stateStorage(c);
    let slots: (StateRecord | undefined)[] = [];
    const slotAction: ("save" | "load")[] = slotNumbers(c).map(() => "load");
    async function readSlots(): Promise<void> {
        slots = await Promise.all(slotNumbers(c).map((n) => states.get(n).catch(() => undefined)));
    }
    const keyName = (code: string | null): string => (code === null ? "(unbound)" : keyNameOf(code, c.howto.keyNames));
    const padName = (b: number | null): string => (b === null ? "(unbound)" : `button ${b}`);
    interface InputRow {
        label: string;
        value: string;
        act(delta: -1 | 1, chosen: boolean): void;
        num?: NumberRow;
        clear?: () => void;
    }
    const isInputPage = (p: PageId): p is InputPage => p === "input" || p === "keyboard" || p === "gamepad" || p === "touch";
    const bindHalf = (): ClearPart => (menu.page === "gamepad" ? "pad" : "key");
    const padList = () => listDevices<GamepadLike>(typeof navigator.getGamepads === "function" ? navigator.getGamepads() : []);
    const deviceText = (): string => deviceRowText(padList(), settings.input.pad_device);
    function inputRows(page: InputPage): InputRow[] {
        const half: ClearPart = page === "gamepad" ? "pad" : "key";
        const step = (delta: -1 | 1, chosen: boolean): number => (chosen ? 1 : delta);
        const numRow = (label: string, value: number, min: number, max: number, set: (v: number) => void): InputRow => {
            const num: NumberRow = { value, min, max, step: 1 };
            return { label, value: String(value), num, act: (d, ch) => { const v = numberKey(num, d, ch); if (v !== null)
                    set(v); } };
        };
        const setModern = (m: Partial<Settings["input"]["modern"]>): void => {
            change(() => { settings = { ...settings, input: { ...settings.input, modern: { ...settings.input.modern, ...m } } }; });
            syncModern();
        };
        const setModernMouse = (m: Partial<Settings["input"]["modern"]["mouse"]>): void => setModern({ mouse: { ...settings.input.modern.mouse, ...m } });
        const touchChoice = <T extends string>(label: string, values: readonly T[], now: T, set: (v: T) => void): InputRow => ({
            label, value: touchValueText(now),
            act: (delta, chosen) => { const next = stepChoice(values, now, step(delta, chosen)); set(next); touchKey = ""; touch.draw(); },
        });
        const setInput = (m: Partial<Settings["input"]>): void => { change(() => { settings = { ...settings, input: { ...settings.input, ...m } }; }); };
        const codes = (a: ModernAction): string => (settings.input.modern.keys[a].length === 0 ? "(unbound)" : settings.input.modern.keys[a].map((k) => keyNameOf(k, c.howto.keyNames)).join(", "));
        const mm = settings.input.modern.mouse;
        const layout = pageRowLayout(page, {
            scheme: modernOn() ? "modern" : "original", actions: ACTIONS, hotkeys: HOTKEYS, modernActions: MODERN_ACTIONS,
            labels: ACTION_LABELS, modernLabels: MODERN_LABELS, motionLog: motion !== null,
        });
        const build = (d: InputRowDesc): InputRow => {
            const label = d.label;
            switch (d.kind) {
                case "controls":
                    return {
                        label, value: modernOn() ? "Modern" : "Original",
                        act: () => {
                            const scheme = modernOn() ? "original" : "modern";
                            change(() => { settings = { ...settings, input: { ...settings.input, scheme } }; });
                            input.releaseAll();
                            modernIn?.reset();
                            syncModern();
                            render();
                        },
                    };
                case "keyboard_page":
                case "gamepad_page":
                case "touch_page": {
                    const to = d.kind === "keyboard_page" ? "keyboard" : d.kind === "gamepad_page" ? "gamepad" : "touch";
                    return { label, value: "", act: (_d, chosen) => { if (chosen) {
                            menu.openSub(to);
                            menu.setItemCount(to, items(to).length);
                            deviceShown = deviceText();
                            render();
                        } } };
                }
                case "device":
                    return {
                        label, value: deviceText(),
                        act: (delta, chosen) => {
                            const next = stepDevice(padList(), settings.input.pad_device, step(delta, chosen) < 0 ? -1 : 1);
                            change(() => { settings = { ...settings, input: { ...settings.input, pad_device: next } }; });
                        },
                    };
                case "binding": {
                    const a = d.action as Action;
                    const waiting = capture?.action === a;
                    return {
                        label,
                        value: waiting ? (half === "pad" ? "press a pad button..." : "press a key...") : half === "pad" ? padName(settings.input.pad[a]) : keyName(settings.input.keys[a]),
                        act: (_d, chosen) => { if (chosen) {
                            capture = { action: a };
                            render();
                        } },
                        clear: () => clearOriginal(a, half),
                    };
                }
                case "defaults":
                    return { label, value: "", act: (_d, chosen) => { if (chosen) {
                            if (half === "pad")
                                changeBindings(settings.input.keys, defaultPadBindings(c));
                            else
                                changeBindings(defaultKeyBindings(c), settings.input.pad);
                        } } };
                case "modern_binding": {
                    const a = d.action as ModernAction;
                    return {
                        label,
                        value: modernCapture === a ? (half === "pad" ? "press a pad button or push a stick..." : "press a key, a mouse button or turn the wheel...")
                            : half === "pad" ? padInputName(settings.input.modern.pad[a]) : codes(a),
                        act: (_d, chosen) => { if (chosen) {
                            modernCapture = a;
                            render();
                        } },
                        clear: () => clearModernRow(a, half),
                    };
                }
                case "modern_defaults":
                    return { label, value: "", act: (_d, chosen) => { if (chosen)
                            setModern(half === "pad" ? { pad: defaultModernPad(c) } : { keys: defaultModernBindings(c) }); } };
                case "touch_show":
                    return touchChoice(label, TOUCH_SHOW_VALUES, settings.input.touch, (v) => { setInput({ touch: v }); touchVis.setMode(v); syncTouch(); });
                case "touch_layout":
                    return touchChoice(label, TOUCH_LAYOUT_VALUES, settings.input.touch_layout, (v) => setInput({ touch_layout: v }));
                case "touch_stick":
                    return touchChoice(label, TOUCH_STICK_VALUES, settings.input.touch_stick, (v) => setInput({ touch_stick: v }));
                case "touch_area":
                    return touchChoice(label, TOUCH_AREA_VALUES, settings.input.touch_area, (v) => setInput({ touch_area: v }));
                case "mouse":
                    return {
                        label, value: settings.input.mouse.enabled ? "on" : "off",
                        act: () => {
                            const on = !settings.input.mouse.enabled;
                            change(() => { settings = { ...settings, input: { ...settings.input, mouse: { ...settings.input.mouse, enabled: on } } }; });
                            syncModern();
                        },
                    };
                case "mouse_sensitivity":
                    return numRow(label, settings.input.mouse.sensitivity, c.mouse.sensMin, c.mouse.sensMax, (v) => {
                        change(() => { settings = { ...settings, input: { ...settings.input, mouse: { ...settings.input.mouse, sensitivity: v } } }; });
                        mouse.sensitivity = v;
                    });
                case "modern_sensitivity":
                    return numRow(label, mm.sensitivity, c.modern.mouse.sensMin, c.modern.mouse.sensMax, (v) => setModernMouse({ sensitivity: v }));
                case "modern_accel":
                    return numRow(label, mm.accel, 0, PERCENT_MAX, (v) => setModernMouse({ accel: v }));
                case "modern_decel":
                    return numRow(label, mm.decel, 0, PERCENT_MAX, (v) => setModernMouse({ decel: v }));
                case "modern_smoothing":
                    return numRow(label, mm.smoothing, 1, c.modern.mouse.smoothMax, (v) => setModernMouse({ smoothing: v }));
                case "stick_speed": {
                    const s = c.modern.stickSpeed;
                    const num: NumberRow = { value: settings.input.modern.stick_speed, min: s.min, max: s.max, step: s.step, show: (v) => `${v} %` };
                    return { label, value: `${num.value} %`, num, act: (d, ch) => { const v = numberKey(num, d, ch); if (v !== null)
                            setModern({ stick_speed: v }); } };
                }
                case "turn_cap":
                    return { label, value: settings.input.modern.turn_cap,
                        act: () => setModern({ turn_cap: settings.input.modern.turn_cap === "fast" ? "original" : "fast" }) };
                case "selection":
                    return { label, value: settings.input.modern.selection === "slots" ? "Slots" : "Carousel",
                        act: () => setModern({ selection: settings.input.modern.selection === "slots" ? "carousel" : "slots" }) };
                case "crouch_toggle":
                    return { label, value: settings.input.modern.crouch_toggle ? "on" : "off",
                        act: () => setModern({ crouch_toggle: !settings.input.modern.crouch_toggle }) };
                case "turn_backlog":
                    return { label, value: turnBacklogText(settings.input.modern.turn_backlog),
                        act: () => setModern({ turn_backlog: settings.input.modern.turn_backlog === "steps6" ? "unlimited" : "steps6" }) };
                case "raw_mouse":
                    return { label, value: settings.input.mouse.raw ? "on" : "off",
                        act: () => { const raw = !settings.input.mouse.raw; change(() => { settings = { ...settings, input: { ...settings.input, mouse: { ...settings.input.mouse, raw } } }; }); } };
            }
        };
        return layout.map(build);
    }
    function takeModernCapture(code: string): void {
        const a = modernCapture!;
        modernCapture = null;
        if (code === "Escape") {
            render();
            return;
        }
        const r = rebindModern(settings.input.modern.keys, a, code);
        note = r.unbound.length > 0 ? `${r.unbound.map((u) => MODERN_LABELS[u]).join(", ")} now unbound.` : "";
        change(() => { settings = { ...settings, input: { ...settings.input, modern: { ...settings.input.modern, keys: r.bindings } } }; });
        syncModern();
    }
    function takeModernPadCapture(code: string): void {
        const a = modernCapture!;
        modernCapture = null;
        const r = rebindModernPad(settings.input.modern.pad, a, code);
        note = r.unbound.length > 0 ? `${r.unbound.map((u) => MODERN_LABELS[u]).join(", ")}: pad input now unbound.` : "";
        change(() => { settings = { ...settings, input: { ...settings.input, modern: { ...settings.input.modern, pad: r.bindings } } }; });
        syncModern();
    }
    const customStepsRow = (): NumberRow => ({ value: settings.speed.custom_steps, min: c.speed.customMin, max: c.speed.customMax, step: 1 });
    const handSizeRow = (): NumberRow => ({ value: Math.round(settings.video.hd.hand_size * 10), min: HAND_SIZE_MIN_TENTHS, max: HAND_SIZE_MAX_TENTHS, step: 1, show: (v) => `${(v / 10).toFixed(1)}x` });
    const VOICE_MODE_LABELS: Readonly<Record<string, string>> = { classic: "Classic", once: "Once per X seconds", once_per_phrase: "Once per X seconds per phrase" };
    const voiceIntervalRow = (): NumberRow => ({ value: settings.audio.voice_interval, min: VOICE_INTERVAL_MIN, max: VOICE_INTERVAL_MAX, step: 1 });
    const volumeRow = (): NumberRow => ({ value: settings.audio.volume, min: 0, max: c.audio.volumeMax, step: c.audio.volumeStep });
    function clearOriginal(a: Action, part: ClearPart): void {
        const r = clearBinding(settings.input.keys, settings.input.pad, a, part);
        if (r.note !== null) {
            note = r.note;
            render();
            return;
        }
        if (r.changed) {
            note = "";
            changeBindings(r.keys, r.pad);
        }
    }
    function clearModernRow(a: ModernAction, part: ClearPart = "key"): void {
        if (part === "pad") {
            const p = clearModernPad(settings.input.modern.pad, a);
            if (!p.changed)
                return;
            note = "";
            change(() => { settings = { ...settings, input: { ...settings.input, modern: { ...settings.input.modern, pad: p.bindings } } }; });
            syncModern();
            return;
        }
        const r = clearModernBinding(settings.input.modern.keys, a);
        if (!r.changed)
            return;
        note = "";
        change(() => { settings = { ...settings, input: { ...settings.input, modern: { ...settings.input.modern, keys: r.bindings } } }; });
        syncModern();
    }
    const ONOFF = (b: boolean): string => (b ? "On" : "Off");
    const CAP = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
    function videoItem(id: VideoRowId): Item {
        const h = settings.video.hd;
        switch (id) {
            case "scale": return { label: "Scale", value: settings.video.scale === "fit" ? "fit" : `${settings.video.scale}x` };
            case "filter": return { label: "Filter", value: settings.video.filter };
            case "keep_aspect": return { label: "Keep aspect", value: settings.video.keep_aspect ? "on" : "off" };
            case "renderer": {
                const n = rendererNote(settings, webgl2, game.customFailed);
                return { label: "Renderer", value: RENDERER_LABELS[rendererChoice(settings)] + (n ? ` (${n})` : "") };
            }
            case "hd_frame_limit": return { label: "Frame limit", value: h.frame_limit === "display" ? "Display" : String(h.frame_limit) };
            case "hd_fov": return { label: "Field of view", value: h.fov === "auto" ? "Auto" : String(h.fov) };
            case "hd_resolution": return { label: "Resolution", value: CAP(h.resolution) };
            case "hd_smooth_motion": return { label: "Smooth motion", value: ONOFF(h.smooth_motion) };
            case "hd_smooth_shading": return { label: "Smooth shading", value: ONOFF(h.smooth_shading) };
            case "hd_texture_filter": return { label: "Textures", value: CAP(h.texture_filter) };
            case "hd_loot": return { label: "Loot", value: ONOFF(h.loot) };
            case "hd_markers": return { label: "Sleeping enemies", value: CAP(h.markers) };
            case "fullscreen": return { label: "Full screen", value: document.fullscreenElement ? "on" : "off" };
            case "add_to_home": return { label: ADD_TO_HOME_LINE, value: "" };
            case "add_to_home_note": return { label: ADD_TO_HOME_NOTE, value: "" };
            case "show_ping": return { label: "Show ping", value: ONOFF(settings.video.show_ping) };
        }
    }
    function hudItem(id: HudRowId): Item {
        const h = settings.video.hd;
        switch (id) {
            case "hd_layout": return { label: "Type", value: CAP(h.layout) };
            case "hd_hand_size": {
                const num = handSizeRow();
                return { label: "Weapon size", value: num.show!(num.value), num };
            }
            case "hd_map_size": {
                const num: NumberRow = { value: Math.round(h.map_size * 10), min: HAND_SIZE_MIN_TENTHS, max: HAND_SIZE_MAX_TENTHS, step: 1, show: (v) => `${(v / 10).toFixed(1)}x` };
                return { label: "Map size", value: num.show!(num.value), num };
            }
            case "hd_map_opacity": {
                const num: NumberRow = { value: h.map_opacity, min: 0, max: MAP_OPACITY_MAX, step: MAP_OPACITY_STEP };
                return { label: "Map opacity", value: String(h.map_opacity), num };
            }
        }
    }
    function gameplayItem(id: GameplayRowId): Item {
        switch (id) {
            case "speed": return { label: "Speed", value: settings.speed.mode === "original" ? "Original" : "Custom" };
            case "custom_steps": return { label: "Custom steps a second", value: String(settings.speed.custom_steps), num: customStepsRow() };
            case "intro": return { label: "Skip intro", value: INTRO_LABELS[settings.game.intro] };
            case "fix990": return { label: FIX990_ROW.label, value: cheatValue(settings, FIX990_ROW.key) };
            case "setup": return { label: "Setup again", value: "" };
        }
    }
    function items(page: PageId): Item[] {
        switch (page) {
            case "input":
            case "keyboard":
            case "gamepad":
            case "touch":
                return inputRows(page).map((r) => ({ label: r.label, value: r.value, num: r.num, clear: r.clear }));
            case "settings":
                return menu.settingsRows().map((r) => ({ label: r.label, value: "" }));
            case "hd_hud":
                return hudRowIds(settings).map(hudItem);
            case "gameplay":
                return GAMEPLAY_ROW_IDS.map(gameplayItem);
            case "video":
                return videoRowIds(settings, webgl2, fsOffer()).map(videoItem);
            case "sound":
                return [
                    { label: "Volume", value: String(settings.audio.volume), num: volumeRow() },
                    { label: "Mute", value: settings.audio.mute ? "on" : "off" },
                    { label: "Voice mode", value: VOICE_MODE_LABELS[settings.audio.voice_mode] },
                    ...(settings.audio.voice_mode !== "classic" ? [{ label: VOICE_INTERVAL_LABEL, value: String(settings.audio.voice_interval), num: voiceIntervalRow() }] : []),
                ];
            case "password": {
                const slots = savedSlots();
                return [
                    ...(pwTop() ? [{ label: "Save password", value: "the password the pause screen shows, in its level's slot" }] : []),
                    ...(passwords ?? []).map((r, i) => {
                        const saved = `Saved ${slots[i] || "-"}`, def = `Default ${r.code}`;
                        const sv = (pwCell[i] ?? "default") === "saved";
                        return { label: r.name, value: sv ? `[${saved}]  ${def}` : `${saved}  [${def}]`, group: `Episode ${r.episode + 1}`, cells: [{ id: "saved" as const, text: sv ? `[${saved}]` : saved }, { id: "default" as const, text: sv ? def : `[${def}]` }] };
                    }),
                    ...extras.map((x) => ({ label: `${x.code} (${levelName(x)})`, value: x.code, group: "Extra codes" })),
                    { label: "Free entry...", value: freeEntry ?? "" },
                ];
            }
            case "states": {
                const canSave = saveable();
                return slotNumbers(c).map((n, i) => {
                    const usable = slotStatus(slots[i], c, deps.md5) === "usable";
                    const save = canSave ? "Save" : "(Save)";
                    const load = usable ? "Load" : "(Load)";
                    const sv = slotAction[i] === "save";
                    return { label: slotLabel(n, slots[i], c, deps.md5), value: sv ? `[${save}]  ${load}` : `${save}  [${load}]`, cells: [{ id: "save" as const, text: sv ? `[${save}]` : save }, { id: "load" as const, text: sv ? load : `[${load}]` }] };
                });
            }
            case "coop":
                return coopCtl ? coopCtl.items() : [{ label: coopError || "Loading the co-op data...", value: "" }];
            case "cheats":
                return CHEAT_ROWS.map((r) => ({ label: r.label, value: cheatValue(settings, r.key) }));
            case "about":
                return ABOUT_ROWS.map((r) => ({ label: r.label, value: "" }));
            default:
                return [];
        }
    }
    let waitShown: {
        spin: HTMLElement;
        line: string;
    } | null = null;
    function renderWaiting(ws: WaitingScreen): void {
        panel.className = "zt-panel zt-wait";
        const spin = document.createElement("div");
        spin.className = "zt-spin";
        spin.style.transform = `rotate(${ws.angle}deg)`;
        const h = document.createElement("h1");
        h.textContent = ws.heading;
        const line = document.createElement("div");
        line.textContent = ws.line;
        const row = document.createElement("div");
        row.className = "zt-row sel";
        row.textContent = ws.row;
        armHold(row);
        row.addEventListener("click", () => { setCursor("coop", 0); apply(menu.press("choose")); });
        const hint = document.createElement("div");
        hint.className = "zt-note";
        hint.textContent = "Enter / A / Esc / B cancel";
        panel.append(spin, h, line, row, hint);
        waitShown = { spin, line: ws.line };
    }
    let wiz: {
        model: SetupWizard;
    } | null = null;
    let wizAuto = false;
    function openWizard(auto = false): void {
        wizAuto = auto;
        wiz = { model: new SetupWizard(settings, webgl2) };
        note = "";
        render();
    }
    function wizardEffect(e: ReturnType<SetupWizard["press"]>): void {
        if (wiz === null)
            return;
        const model = wiz.model;
        switch (e.type) {
            case "none":
            case "step": break;
            case "change":
                settings = model.apply(settings);
                game.applySettings();
                break;
            case "close":
                wiz = null;
                change(() => { settings = closeWizard(settings, model.initial, model.initialHd); });
                syncModern();
                afterWizard();
                return;
            case "finish":
                wiz = null;
                change(() => { settings = finishWizard(model.apply(settings), model.values); });
                syncModern();
                afterWizard();
                return;
        }
        render();
    }
    const icon = (name: string): HTMLElement => {
        const i = document.createElement("span");
        i.className = "zt-ico";
        i.dataset.icon = name;
        return i;
    };
    function panelGrid(cls: string, columns: string): void {
        panel.className = `zt-panel${menu.wide ? "" : " zt-narrow"}${cls}`;
        panel.style.gridTemplateColumns = columns;
    }
    function header(title: string | null): void {
        const h = document.createElement("h1");
        h.textContent = c.title;
        h.style.fontFamily = familyCss(c.style.fonts.title);
        panel.appendChild(h);
        if (title === null)
            return;
        const t = document.createElement("div");
        t.className = "zt-title";
        t.textContent = title;
        t.style.fontFamily = familyCss(c.style.fonts.title);
        panel.appendChild(t);
    }
    function tileTexts(d: HTMLElement, label: string): {
        l: HTMLElement;
        v: HTMLElement;
    } {
        const l = document.createElement("span");
        l.className = "zt-label";
        l.textContent = label;
        const v = document.createElement("span");
        v.className = "zt-value";
        d.append(l, v);
        d.style.minHeight = `${c.style.minTouch}px`;
        d.style.fontFamily = familyCss(c.style.fonts.text);
        return { l, v };
    }
    function markEl(text: string, dim: boolean, part: "lower" | "raise", act: () => void): HTMLSpanElement {
        const m = document.createElement("span");
        m.textContent = text;
        m.className = `zt-mark${dim ? " dim" : ""}`;
        m.dataset.part = part;
        m.style.minWidth = `${c.style.minTouch}px`;
        m.addEventListener("click", (ev) => { ev.stopPropagation(); act(); });
        return m;
    }
    function openHowToOnce(): void {
        menu.openHowTo();
        change(() => { settings = { ...settings, setup: { ...settings.setup, howto: true } }; });
    }
    function afterWizard(): void {
        const auto = wizAuto;
        wizAuto = false;
        if (auto && howToAtStart(settings.setup, deps.search ?? "", true))
            openHowToOnce();
    }
    function renderWizard(model: SetupWizard): void {
        const choices = model.choices();
        panelGrid(" zt-sub", menu.wide ? `repeat(${Math.max(1, choices.length)},minmax(0,1fr))` : "minmax(0,1fr)");
        header(`Setup ${model.stepNumber} / ${model.steps().length}: ${model.title}`);
        choices.forEach((ch, i) => {
            const d = document.createElement("div");
            d.className = `zt-row zt-wide zt-action${i === model.cursor ? " sel" : ""}`;
            if (ch.dim)
                d.style.opacity = "0.4";
            const { v } = tileTexts(d, ch.label);
            v.textContent = ch.text;
            armHold(d);
            d.addEventListener("click", () => {
                if (ch.dim)
                    return;
                wizardEffect(model.select(i));
                if (wiz !== null)
                    wizardEffect(model.press("choose"));
            });
            panel.appendChild(d);
        });
        const iv = model.intervalRow;
        if (iv !== null) {
            const d = document.createElement("div");
            d.className = "zt-row";
            d.style.gridColumnStart = "1";
            const { v } = tileTexts(d, VOICE_INTERVAL_LABEL);
            const num: NumberRow = { value: iv, min: VOICE_INTERVAL_MIN, max: VOICE_INTERVAL_MAX, step: 1 };
            const cells = numberCells(num);
            const val = document.createElement("span");
            val.textContent = cells.value;
            v.append(markEl(cells.lower, cells.lowerDim, "lower", () => wizardEffect(model.interval(-1))), " ", val, " ", markEl(cells.raise, cells.raiseDim, "raise", () => wizardEffect(model.interval(1))));
            panel.appendChild(d);
        }
        if (model.note) {
            const p = document.createElement("div");
            p.className = "zt-note";
            p.textContent = model.note;
            panel.appendChild(p);
        }
        const hint = document.createElement("div");
        hint.className = "zt-note";
        hint.textContent = iv !== null ? "Up / Down choose, Left / Right the interval, Enter / A / Start next, Esc / B back" : "Arrows choose, Enter / A / Start next, Esc / B back";
        panel.appendChild(hint);
        panel.appendChild(backControl(() => wizardEffect(model.press("back"))));
        const ver = document.createElement("div");
        ver.className = "zt-version";
        ver.textContent = `version ${c.appVersion}`;
        panel.appendChild(ver);
    }
    let pointerHeld = false;
    let renderDeferred = false;
    const releaseHold = (): void => { setTimeout(() => { pointerHeld = false; if (renderDeferred) {
        renderDeferred = false;
        render();
    } }, 0); };
    window.addEventListener("pointerup", releaseHold);
    window.addEventListener("pointercancel", releaseHold);
    const armHold = (el: HTMLElement): void => { el.addEventListener("pointerdown", () => { pointerHeld = true; }); };
    function backControl(act: () => void): HTMLElement {
        const b = document.createElement("div");
        b.className = `zt-back${wiz === null && menu.onBack ? " sel" : ""}`;
        b.textContent = "Back";
        b.appendChild(icon("back"));
        b.style.minHeight = `${c.style.minTouch}px`;
        armHold(b);
        b.addEventListener("click", () => { if (capture || modernCapture)
            return; act(); });
        return b;
    }
    function pickCell(page: PageId, i: number, id: string): void {
        if (page === "states")
            slotAction[i] = id === "save" ? "save" : "load";
        else if (page === "password")
            pwCell[i - pwTop()] = id === "saved" ? "saved" : "default";
        else if (page === "coop" && (id === "saved" || id === "default"))
            coopCtl?.pickCell(i, id);
    }
    const NAMED_PAGES: readonly PageId[] = ["gameplay", "input", "keyboard", "gamepad", "touch", "video", "sound", "hd_hud", "cheats"];
    const pageTitle = (page: PageId): string => [HOWTO_ROW, SETTINGS_ROW, ...SETTINGS_ROWS, ...ROWS, ...INPUT_SUB_PAGES].find((r) => r.page === page)?.label ?? "";
    function renderHowTo(): void {
        const cards = howToCards(c, settings.input.keys, settings.input.pad);
        panel.style.gridTemplateColumns = menu.wide ? "repeat(2,minmax(0,1fr))" : "minmax(0,1fr)";
        const layout = howToLayout(menu.wide);
        const right = layout.filter((x) => x.column > 0);
        layout.forEach((at) => {
            const card = cards.find((x) => x.id === at.id)!;
            const d = document.createElement("div");
            d.className = "zt-card";
            d.dataset.card = card.id;
            d.dataset.column = String(at.column);
            d.style.gridColumn = String(at.column + 1);
            if (menu.wide)
                d.style.gridRow = at.column === 0 ? `2 / span ${Math.max(1, right.length)}` : String(2 + right.indexOf(at));
            const h = document.createElement("h2");
            h.textContent = card.title;
            d.appendChild(h);
            for (const ln of card.lines) {
                const row = document.createElement("div");
                row.className = "zt-keyline";
                for (const text of ln.caps) {
                    const cap = document.createElement("span");
                    cap.className = "zt-keycap";
                    cap.textContent = text;
                    row.appendChild(cap);
                }
                const name = document.createElement("span");
                name.textContent = ln.name;
                row.appendChild(name);
                d.appendChild(row);
            }
            for (const text of card.text) {
                const p = document.createElement("p");
                p.textContent = text;
                d.appendChild(p);
            }
            panel.appendChild(d);
        });
    }
    function render(): void {
        if (pointerHeld) {
            renderDeferred = true;
            return;
        }
        panel.textContent = "";
        waitShown = null;
        menu.wide = wideNow();
        if (wiz !== null) {
            renderWizard(wiz.model);
            return;
        }
        const ws = menu.page === "coop" && coopCtl ? coopCtl.waitingScreen(performance.now()) : null;
        if (ws !== null) {
            panel.style.gridTemplateColumns = "";
            renderWaiting(ws);
            return;
        }
        const page = menu.page;
        const root = page === "root";
        const hub = page === "settings";
        const rowMenu = TEST_ONLY_TILES.rowMenu39;
        const cols = rowMenu ? 1 : root ? c.style.rootCols : menu.wide ? c.style.colsWide : c.style.colsNarrow;
        const heroBeside = root && menu.wide && !rowMenu;
        panelGrid(root ? "" : " zt-sub", heroBeside ? `${cols}fr repeat(${cols},minmax(0,2fr))` : `repeat(${cols},minmax(0,1fr))`);
        header(root ? null : pageTitle(page));
        const rows: Item[] = root ? rootItems() : items(page);
        const sel = root ? menu.cursor : menu.item;
        if (!root)
            menu.setBreaks(page, rows.map((r, i) => (i > 0 && r.group !== rows[i - 1]!.group ? i : -1)).filter((i) => i >= 0));
        const places = menu.places();
        const rootLabels = root ? menu.rootLabels() : [];
        if (page === "howto")
            renderHowTo();
        const tiles: HTMLElement[] = [];
        rows.forEach((r, i) => {
            if (r.group !== undefined && (i === 0 || rows[i - 1]!.group !== r.group)) {
                const gh = document.createElement("div");
                gh.className = "zt-note zt-group";
                gh.textContent = r.group;
                panel.appendChild(gh);
            }
            const pl = places[i];
            const hero = root && i === 0 && !rowMenu;
            const named = !root && !hub && !r.num && !r.cells && !r.clear && r.value !== "" && (r.named ?? NAMED_PAGES.includes(page));
            const isSel = i === sel;
            const d = document.createElement("div");
            d.className = ["zt-row", isSel ? "sel" : "", hero ? "zt-sq zt-hero" : root || hub ? "zt-sq" : named ? "zt-valued" : r.num || r.cells ? "" : "zt-action",
                isSel && r.num && menu.editing ? "zt-editing" : "", isSel && r.cells && menu.inCells ? "zt-incells" : ""].filter((x) => x !== "").join(" ");
            if (pl && !rowMenu) {
                d.dataset.col = String(pl.col);
                d.dataset.line = String(pl.line);
                if (root) {
                    d.style.gridColumn = `${pl.col + 1} / span ${pl.colSpan}`;
                    d.style.gridRow = `${pl.line + 2} / span ${pl.lineSpan}`;
                }
                else if (pl.col === 0)
                    d.style.gridColumnStart = "1";
            }
            const { v } = tileTexts(d, r.label);
            const act = (delta: -1 | 1): void => {
                if (capture || modernCapture)
                    return;
                setCursor(page, i);
                adjust(page, i, delta, false);
            };
            if (r.num) {
                const cells = numberCells(r.num);
                const mark = (text: string, dim: boolean, part: "lower" | "raise"): HTMLSpanElement => markEl(text, dim, part, () => {
                    if (capture || modernCapture)
                        return;
                    setCursor(page, i);
                    const nv = numberClick(r.num!, part);
                    if (nv === null) {
                        render();
                        return;
                    }
                    adjust(page, i, part === "raise" ? 1 : -1, false);
                });
                const val = document.createElement("span");
                val.textContent = cells.value;
                v.append(mark(cells.lower, cells.lowerDim, "lower"), " ", val, " ", mark(cells.raise, cells.raiseDim, "raise"));
            }
            else if (r.cells) {
                r.cells.forEach((cell, k) => {
                    const s = document.createElement("span");
                    s.textContent = cell.text;
                    s.className = "zt-cell";
                    s.dataset.part = cell.id;
                    s.addEventListener("click", (ev) => {
                        ev.stopPropagation();
                        if (capture || modernCapture)
                            return;
                        setCursor(page, i);
                        pickCell(page, i, cell.id);
                        menu.leaveMode();
                        adjust(page, i, 1, true);
                        render();
                    });
                    if (k > 0)
                        v.append("  ");
                    v.appendChild(s);
                });
            }
            else
                v.textContent = named ? CAP(r.value) : r.value;
            if (named) {
                d.append(markEl("‹", false, "lower", () => act(-1)), markEl("›", false, "raise", () => act(1)));
            }
            if (hub) {
                const line = document.createElement("span");
                line.className = "zt-line";
                line.textContent = c.style.hubLines[r.label] ?? "";
                d.appendChild(line);
            }
            if (hero)
                d.appendChild(icon("reticle"));
            else if (root && !rowMenu)
                d.appendChild(icon(iconOf("root", rootLabels[i] ?? r.label)));
            else if (hub)
                d.appendChild(icon(iconOf("hub", r.label)));
            else if ((named || r.num) && menu.wide && !rowMenu)
                d.appendChild(icon(iconOf("value", r.label)));
            armHold(d);
            d.addEventListener("click", () => {
                if (capture || modernCapture)
                    return;
                setCursor(page, i);
                if (r.num) {
                    render();
                    return;
                }
                apply(menu.press("choose"));
            });
            d.addEventListener("contextmenu", (ev) => {
                if (!r.clear)
                    return;
                ev.preventDefault();
                if (capture || modernCapture)
                    return;
                setCursor(page, i);
                note = "";
                r.clear();
            });
            panel.appendChild(d);
            tiles.push(d);
        });
        if (page === "password") {
            const p = document.createElement("div");
            p.className = "zt-note";
            p.textContent = passwords === null ? (loadingPasswords ? "Loading the list..." : "The password list could not be loaded.")
                : "Choose a password: the game starts with it as its kept password; Start Game on the title begins the password game. B on a Saved cell clears it.";
            panel.appendChild(p);
            if (freeEntry !== null) {
                const input = document.createElement("input");
                input.type = "text";
                input.maxLength = FREE_ENTRY_LENGTH;
                input.value = freeEntry;
                input.size = 14;
                input.spellcheck = false;
                input.autocomplete = "off";
                const verdict = document.createElement("div");
                verdict.className = "zt-note";
                const play = document.createElement("button");
                play.textContent = "Play";
                const saveBtn = document.createElement("button");
                saveBtn.textContent = "Save";
                const judge = (): PasswordTarget | null => {
                    const text = freeEntry ?? "";
                    const problem = freeEntryProblem(text, FREE_ENTRY_LENGTH, alphabet);
                    const t = problem === null ? check(text) : null;
                    verdict.textContent = problem ?? (t ? `Accepted: ${levelName(t)}` : "The game refuses this password.");
                    play.disabled = saveBtn.disabled = t === null;
                    return t;
                };
                input.addEventListener("input", () => {
                    const n = normalizeEntry(input.value);
                    if (n !== input.value)
                        input.value = n;
                    freeEntry = n;
                    judge();
                });
                input.addEventListener("keydown", (ev) => {
                    if (ev.key === "Enter") {
                        if (judge())
                            startFromPassword(freeEntry ?? "");
                    }
                    else if (ev.key === "Escape") {
                        freeEntry = null;
                        note = "";
                        render();
                    }
                });
                const host = fieldTile(tiles[rows.length - 1], true);
                for (const el of [input, play, saveBtn])
                    el.addEventListener("click", (ev) => ev.stopPropagation());
                play.addEventListener("click", () => { if (judge())
                    startFromPassword(freeEntry ?? ""); });
                saveBtn.addEventListener("click", () => {
                    const t = judge();
                    if (t) {
                        note = storePassword(freeEntry ?? "", t) ? `Saved for ${levelName(t)}.` : "No level row for this password.";
                        render();
                    }
                });
                host.append(input, play, saveBtn, verdict);
                judge();
                setTimeout(() => input.focus(), 0);
            }
        }
        if (page === "coop" && coopCtl)
            coopCtl.renderExtra(panel, tiles);
        if (page === "about") {
            const p = document.createElement("div");
            p.className = "zt-note";
            p.textContent = `${c.title} - assets of extractor ${deps.version}, ROM md5 ${deps.md5}`;
            panel.appendChild(p);
        }
        if (note) {
            const p = document.createElement("div");
            p.className = "zt-note";
            p.textContent = note;
            panel.appendChild(p);
        }
        const hint = document.createElement("div");
        hint.className = "zt-note";
        hint.textContent = page === "howto" ? "Up / Down scroll, Esc / B back" : "Arrows move, Enter / A / Start choose or edit (Left / Right change, A or B end), Esc / B back";
        panel.appendChild(hint);
        if (page !== "root" || menu.gameRunning)
            panel.appendChild(backControl(() => menuPress("back")));
        panel.querySelector(".sel")?.scrollIntoView({ block: "nearest" });
        const ver = document.createElement("div");
        ver.className = root && !menu.gameRunning ? "zt-version zt-head" : "zt-version";
        ver.textContent = `version ${c.appVersion}`;
        panel.appendChild(ver);
        renderQuestion(ask === null ? undefined : tiles[ask.from === "quit" ? menu.quitIndex : ask.from.row]);
    }
    function fieldTile(tile: HTMLElement | undefined, only: boolean): HTMLElement {
        if (!tile || TEST_ONLY_TILES.fieldsUnder352)
            return panel;
        tile.className += only ? " zt-field zt-fieldonly" : " zt-field";
        return tile;
    }
    let dialogEl: HTMLElement | null = null;
    function renderQuestion(askTile: HTMLElement | undefined): void {
        if (dialogEl !== null) {
            dialogEl.remove();
            dialogEl = null;
        }
        if (ask === null)
            return;
        const q = ask.q;
        const dlg = document.createElement("div");
        dlg.className = "zt-dialog";
        dlg.style.maxWidth = `${c.style.dialogW}px`;
        dlg.style.width = `${Math.max(0, Math.min(c.style.dialogW, (window.innerWidth || c.style.dialogW + 2 * DIALOG_MARGIN) - 2 * DIALOG_MARGIN))}px`;
        const t = document.createElement("div");
        t.className = "zt-dialog-q";
        t.textContent = q.title;
        t.style.fontFamily = familyCss(c.style.fonts.title);
        dlg.appendChild(t);
        if (q.line !== "") {
            const ln = document.createElement("div");
            ln.className = "zt-dialog-line";
            ln.textContent = q.line;
            ln.style.fontFamily = familyCss(c.style.fonts.text);
            dlg.appendChild(ln);
        }
        ANSWERS.forEach((a, k) => {
            const b = document.createElement("div");
            b.className = `zt-answer${q.choice === a.id ? " sel" : ""}`;
            b.dataset.part = a.id;
            b.textContent = a.text;
            b.style.gridColumn = String(k + 1);
            b.style.minHeight = `${c.style.minTouch}px`;
            b.addEventListener("click", (ev) => { ev.stopPropagation(); if (ask !== null) {
                ask.q.choice = a.id;
                answered(a.id);
            } });
            dlg.appendChild(b);
        });
        if (TEST_ONLY_QUESTION.onTile352 && askTile) {
            askTile.appendChild(dlg);
            dialogEl = dlg;
            return;
        }
        const back = document.createElement("div");
        back.className = "zt-dialog-back";
        back.style.background = c.style.colours.overlay;
        back.addEventListener("click", (ev) => ev.stopPropagation());
        back.appendChild(dlg);
        menuDiv.appendChild(back);
        dialogEl = back;
    }
    function answered(a: Answer | null): void {
        if (ask === null)
            return;
        if (a === null) {
            render();
            return;
        }
        const from = ask.from;
        ask = null;
        if (a === "no") {
            render();
            return;
        }
        if (from === "quit") {
            quitNow();
            render();
            return;
        }
        const row = ABOUT_ROWS[from.row];
        leaveGameView();
        if (row?.id === "reset")
            void deps.onResetSettings?.();
        else if (row?.id === "clear")
            void deps.onClearAssets?.();
        else if (row?.id === "forget")
            void deps.onForget();
        render();
    }
    function setCursor(page: PageId, index: number): void {
        if (page !== menu.page)
            return;
        menu.moveTo(index);
    }
    function setMenuOpen(open: boolean): void {
        menuOpen = open;
        menuDiv.hidden = !open;
        ask = null;
        gameDiv.hidden = !game.running;
        syncTouch();
        modernIn?.releaseAll();
        if (open) {
            pointer.reset();
            input.releaseAll();
            mouseAtt.release();
            mouseBits = 0;
            if (!coopSession)
                game.pause();
        }
        else {
            input.releaseAll();
            latch = 0;
            if (!coopSession)
                game.resume();
        }
    }
    function change(mutate: () => void): void {
        mutate();
        syncHudRows();
        save();
        game.applySettings();
        render();
    }
    function syncHudRows(): void {
        menu.setHudRow(hudPageShown(settings, webgl2));
        menu.setItemCount("hd_hud", hudRowIds(settings).length);
    }
    function changeBindings(keys: Settings["input"]["keys"], pad: Settings["input"]["pad"]): void {
        change(() => { settings = { ...settings, input: { ...settings.input, keys, pad } }; });
        input.setBindings(settings.input.keys, settings.input.pad);
    }
    const cycleScale = (delta: number): void => {
        const max = game.maxIntegerScale();
        const choices: ("fit" | number)[] = ["fit"];
        for (let i = 1; i <= max; i++)
            choices.push(i);
        const at = Math.max(0, choices.indexOf(settings.video.scale));
        const next = choices[(at + delta + choices.length) % choices.length]!;
        change(() => { settings = { ...settings, video: { ...settings.video, scale: next } }; });
    };
    function toggleFullscreen(): void {
        if (fsOffer() !== "offered")
            return;
        if (document.fullscreenElement)
            void document.exitFullscreen().then(render);
        else
            void container.requestFullscreen().then(render, () => { note = "Full screen was refused by the browser."; render(); });
    }
    function adjust(page: PageId, index: number, delta: -1 | 1, chosen: boolean): void {
        note = "";
        if (isInputPage(page)) {
            inputRows(page)[index]?.act(delta, chosen);
            return;
        }
        if (page === "coop") {
            const viewBefore = coopCtl?.view;
            coopCtl?.adjust(index, delta, chosen);
            if (coopCtl && coopCtl.view !== viewBefore)
                menu.reenter("coop");
            menu.setItemCount("coop", items("coop").length);
            render();
            return;
        }
        if (page === "video") {
            const id = videoRowIds(settings, webgl2, fsOffer())[index];
            switch (id) {
                case "scale":
                    cycleScale(delta);
                    break;
                case "filter":
                    change(() => { settings = { ...settings, video: { ...settings.video, filter: settings.video.filter === "nearest" ? "smooth" : "nearest" } }; });
                    break;
                case "keep_aspect":
                    change(() => { settings = { ...settings, video: { ...settings.video, keep_aspect: !settings.video.keep_aspect } }; });
                    break;
                case "renderer":
                case "hd_frame_limit":
                case "hd_fov":
                case "hd_resolution":
                case "hd_smooth_motion":
                case "hd_smooth_shading":
                case "hd_texture_filter":
                case "hd_loot":
                case "hd_markers":
                    change(() => { settings = adjustHdRow(settings, id, chosen ? 1 : delta, fovRange); });
                    menu.setItemCount("video", items("video").length);
                    render();
                    break;
                case "fullscreen":
                    if (chosen)
                        toggleFullscreen();
                    break;
                case "show_ping":
                    change(() => { settings = { ...settings, video: { ...settings.video, show_ping: !settings.video.show_ping } }; });
                    break;
            }
            return;
        }
        if (page === "hd_hud") {
            const id = hudRowIds(settings)[index];
            if (id === undefined)
                return;
            change(() => { settings = adjustHdRow(settings, id, chosen ? 1 : delta, fovRange); });
            return;
        }
        if (page === "gameplay") {
            switch (GAMEPLAY_ROW_IDS[index]) {
                case "speed":
                    change(() => { settings = { ...settings, speed: { ...settings.speed, mode: settings.speed.mode === "original" ? "custom" : "original" } }; });
                    break;
                case "custom_steps": {
                    const v = numberKey(customStepsRow(), delta, chosen);
                    if (v !== null)
                        change(() => { settings = { ...settings, speed: { ...settings.speed, custom_steps: v } }; });
                    break;
                }
                case "intro": {
                    const at = INTRO_MODES.indexOf(settings.game.intro);
                    const next = INTRO_MODES[(at + (chosen ? 1 : delta) + INTRO_MODES.length) % INTRO_MODES.length]!;
                    change(() => { settings = { ...settings, game: { ...settings.game, intro: next } }; });
                    break;
                }
                case "fix990":
                    change(() => { settings = stepCheat(settings, FIX990_ROW.key, chosen ? 1 : delta); });
                    break;
                case "setup":
                    if (chosen)
                        openWizard();
                    break;
            }
            return;
        }
        if (page === "sound") {
            if (index === 0) {
                const v = numberKey(volumeRow(), delta, chosen);
                if (v !== null)
                    change(() => { settings = { ...settings, audio: { ...settings.audio, volume: v } }; });
            }
            else if (index === 1) {
                change(() => { settings = { ...settings, audio: { ...settings.audio, mute: !settings.audio.mute } }; });
            }
            else if (index === 2) {
                change(() => { settings = { ...settings, audio: { ...settings.audio, voice_mode: cycle(VOICE_MODES, settings.audio.voice_mode, chosen ? 1 : delta) } }; });
                menu.setItemCount("sound", items("sound").length);
                render();
            }
            else {
                const v = numberKey(voiceIntervalRow(), delta, chosen);
                if (v !== null)
                    change(() => { settings = { ...settings, audio: { ...settings.audio, voice_interval: v } }; });
            }
            return;
        }
        if (page === "states") {
            if (!chosen) {
                slotAction[index] = slotAction[index] === "save" ? "load" : "save";
                render();
                return;
            }
            const n = slotNumbers(c)[index]!;
            if (slotAction[index] === "save")
                void saveSlot(n);
            else
                void loadSlot(n);
            return;
        }
        if (page === "cheats") {
            const row = CHEAT_ROWS[index];
            if (row)
                change(() => { settings = stepCheat(settings, row.key, chosen ? 1 : delta); });
            return;
        }
        if (page === "password") {
            if (pwTop()) {
                if (index === 0) {
                    if (chosen)
                        void savePasswordNow().then(render);
                    return;
                }
                index--;
            }
            const list = passwords ?? [];
            if (index < list.length) {
                if (!chosen) {
                    pwCell[index] = (pwCell[index] ?? "default") === "saved" ? "default" : "saved";
                    render();
                    return;
                }
                const code = (pwCell[index] ?? "default") === "saved" ? savedSlots()[index] ?? "" : list[index]!.code;
                if (code !== "")
                    startFromPassword(code);
            }
            else if (index < list.length + extras.length) {
                if (chosen)
                    startFromPassword(extras[index - list.length]!.code);
            }
            else if (chosen) {
                freeEntry = freeEntry === null ? "" : null;
                render();
            }
            return;
        }
        if (page === "about") {
            const row = ABOUT_ROWS[index];
            if (!row)
                return;
            if (!chosen)
                return;
            if (row.id === "reextract") {
                leaveGameView();
                deps.onReextract();
                return;
            }
            ask = { q: storageQuestion(row.id), from: { row: index } };
            render();
        }
    }
    async function loadPasswordList(): Promise<void> {
        loadingPasswords = true;
        render();
        try {
            const floorsJson = deps.passwordsJson ?? (await fetchFirst(PASSWORD_URLS));
            passwords = loadPasswords(floorsJson);
            extras = loadExtraCodes(floorsJson, passwords);
            try {
                const codecJson = deps.alphabetJson ?? (await fetchFirst(ALPHABET_URLS));
                alphabet = loadAlphabet(codecJson);
                codec = passwordCodecFrom(codecJson);
            }
            catch {
                alphabet = "";
                codec = null;
            }
        }
        catch (err) {
            note = `The password list could not be loaded: ${err instanceof Error ? err.message : String(err)}`;
        }
        loadingPasswords = false;
        if (passwords)
            menu.setItemCount("password", items("password").length);
        render();
    }
    function startFromPassword(code: string): void {
        note = "";
        if (codec && check(code) === null) {
            note = "The game refuses this password.";
            render();
            return;
        }
        freeEntry = null;
        endCoopGame();
        const run = game.startFromPassword(code);
        setMenuOpen(false);
        run.then((ok) => {
            if (!ok) {
                note = "The game refuses this password.";
                menu.open(gameOn());
                setMenuOpen(true);
                render();
            }
        }, (err: unknown) => {
            note = `The game could not start: ${err instanceof Error ? err.message : String(err)}`;
            setMenuOpen(true);
            render();
        });
    }
    function storePassword(code: string, t: PasswordTarget): boolean {
        if (!passwords)
            return false;
        const r = storeInSlot(savedSlots(), passwords, code, t);
        if (!r)
            return false;
        change(() => { settings = { ...settings, passwords: { saved: r.slots } }; });
        return true;
    }
    function canSavePassword(): boolean {
        return !coopSession && game.passwordNow() !== null;
    }
    function pwTop(): number {
        return canSavePassword() ? 1 : 0;
    }
    async function savePasswordNow(): Promise<void> {
        if (coopSession)
            return;
        const now = game.passwordNow();
        if (!now)
            return;
        if (now.code === null) {
            showNotice(c.pw.none);
            return;
        }
        if (passwords === null || codec === null)
            await loadPasswordList();
        const t = check(now.code);
        if (!t) {
            showNotice("The pause screen's password was refused by the game's check: nothing stored.");
            return;
        }
        if (storePassword(now.code, t))
            showNotice(`password saved: ${levelName(t)}`);
    }
    function apply(e: MenuEffect): void {
        switch (e.type) {
            case "none":
                render();
                return;
            case "play":
                if (coopSession) {
                    setMenuOpen(false);
                    return;
                }
                {
                    const started = game.start();
                    setMenuOpen(false);
                    started.catch((err: unknown) => {
                        note = `The game could not start: ${err instanceof Error ? err.message : String(err)}`;
                        setMenuOpen(true);
                        render();
                    });
                }
                return;
            case "resume":
                setMenuOpen(false);
                return;
            case "quit": {
                ask = { q: new Question(QUIT_QUESTION), from: "quit" };
                quitRefused = false;
                render();
                return;
            }
            case "save_password":
                void savePasswordNow().then(render);
                return;
            case "enter":
                menu.setItemCount(e.page, items(e.page).length);
                render();
                if (e.page === "states")
                    void readSlots().then(render);
                if (e.page === "coop")
                    void prepareCoop();
                if (e.page === "password" && passwords === null && !loadingPasswords)
                    void loadPasswordList();
                return;
            case "leave":
                if (e.page === "coop" && coopCtl?.back()) {
                    menu.reenter("coop");
                    menu.setItemCount("coop", items("coop").length);
                }
                if (isInputPage(e.page))
                    menu.setItemCount("input", items("input").length);
                capture = null;
                modernCapture = null;
                note = "";
                render();
                return;
            case "item":
                adjust(e.page, e.index, 1, true);
                return;
            case "adjust":
                adjust(e.page, e.index, e.delta, false);
                return;
        }
    }
    function clearSavedCell(): boolean {
        if (menu.page !== "password" || !passwords)
            return false;
        const i = menu.item - pwTop();
        if (!menu.inCells)
            return false;
        if (i < 0 || i >= passwords.length || (pwCell[i] ?? "default") !== "saved" || (savedSlots()[i] ?? "") === "")
            return false;
        const next = clearSlot(savedSlots(), i);
        change(() => { settings = { ...settings, passwords: { saved: next } }; });
        return true;
    }
    function menuAction(a: Action): void {
        const k = menuKeyOf(a);
        if (k && wiz !== null) {
            const wk = menu.wide && wiz.model.intervalRow === null ? (k === "left" ? "up" : k === "right" ? "down" : k) : k;
            wizardEffect(wiz.model.press(wk));
            return;
        }
        if (k)
            menuPress(k);
    }
    function menuPress(k: MenuKey): void {
        if (ask !== null) {
            answered(ask.q.press(k));
            return;
        }
        if (menu.page === "howto" && (k === "down" || (k === "up" && panel.scrollTop > 0))) {
            panel.scrollTop = Math.max(0, panel.scrollTop + (k === "down" ? 1 : -1) * Math.max(c.style.minTouch, panel.clientHeight >> 1));
            return;
        }
        apply(menu.press(k));
    }
    function saveable(): boolean {
        return game.running && game.saveState() !== null;
    }
    async function saveSlot(n: number): Promise<void> {
        if (coopSession) {
            note = "not in a co-op session";
            showNotice(note);
            if (menuOpen)
                render();
            return;
        }
        const st = game.saveState();
        if (!st)
            return;
        if (passwords === null) {
            try {
                passwords = loadPasswords(deps.passwordsJson ?? (await fetchFirst(PASSWORD_URLS)));
            }
            catch { }
        }
        const name = passwords?.find((r) => r.episode === st.episode && r.floor === st.floor)?.name ?? `episode ${st.episode + 1} floor ${st.floor}`;
        const rec: StateRecord = { format: c.state.format, md5: deps.md5, level: { episode: st.episode, floor: st.floor, name }, savedAt: Date.now(), state: st.state };
        try {
            await states.put(n, rec);
            note = `Saved to slot ${n}.`;
        }
        catch (err) {
            note = `The state could not be stored: ${err instanceof Error ? err.message : String(err)}`;
        }
        await readSlots();
        if (menuOpen)
            render();
    }
    async function loadSlot(n: number): Promise<void> {
        if (coopSession) {
            note = "not in a co-op session";
            showNotice(note);
            if (menuOpen)
                render();
            return;
        }
        const rec = await states.get(n).catch(() => undefined);
        if (slotStatus(rec, c, deps.md5) !== "usable")
            return;
        const ok = await game.loadState(rec!.state);
        if (!ok) {
            note = `Slot ${n} could not be loaded by this version of the game.`;
            if (menuOpen)
                render();
            return;
        }
        note = "";
        setMenuOpen(false);
    }
    function hotkey(a: Action): void {
        TEST_ONLY_APP.trace?.(a);
        if (a === "state_save") {
            void saveSlot(1);
            return;
        }
        if (a === "state_load") {
            void loadSlot(1);
            return;
        }
        if (a === "pw_save") {
            void savePasswordNow();
            return;
        }
        if (PAGE_KEY_ROWS.includes(a) && TEST_ONLY_APP.fixedKeys336)
            return;
        if (a === "renderer") {
            switchRenderer();
            return;
        }
        if (a === "layout") {
            switchLayout();
            return;
        }
        if (a === "moment") {
            saveMoment();
            return;
        }
        if (a === "motion_log") {
            if (motion !== null)
                showNotice(motion.save());
            return;
        }
        if (a === "menu" && gameOn() && !menuOpen) {
            menu.open(true, canSavePassword());
            setMenuOpen(true);
            render();
        }
        else if (a === "fullscreen")
            toggleFullscreen();
        else if (a === "mute")
            change(() => { settings = { ...settings, audio: { ...settings.audio, mute: !settings.audio.mute } }; });
    }
    function switchRenderer(): void {
        change(() => { settings = { ...settings, video: { ...settings.video, renderer: settings.video.renderer === "original" ? "custom" : "original" } }; });
        menu.setItemCount("video", items("video").length);
        const note1 = rendererNote(settings, webgl2, game.customFailed);
        showNotice(note1 || `Renderer: ${RENDERER_LABELS[rendererChoice(settings)]}`);
    }
    function saveMoment(): void {
        const m = menuOpen ? null : game.momentNow();
        if (m === null) {
            showNotice(NO_LEVEL_NOTICE);
            return;
        }
        const pageTimeMs = performance.now();
        const dpr = window.devicePixelRatio || 1;
        const shown: "custom" | "original" = m.hdCanvases.length > 0 && m.view !== null ? "custom" : "original";
        const pics = momentPictures(m.frame, shown === "custom" ? m.hdCanvases : [], dpr);
        const file = buildMoment({
            page: { version: c.appVersion, pageTimeMs, areaCss: pics.css, areaDevice: pics.device, devicePixelRatio: dpr, webgl2 },
            settings: { video: settings.video, speed: settings.speed, scheme: settings.input.scheme, hd: hdDrawSettings(settings) },
            place: { ...m.place, camera: m.view?.camera ?? null },
            view: shown === "custom" ? m.view : null,
            pictures: { shown, custom: pics.custom, original: pics.original },
        });
        const name = momentFileName(m.place, pageTimeMs);
        downloadText(name, JSON.stringify(file));
        motion?.log.noteMoment();
        showNotice(savedNotice(name));
    }
    function switchLayout(): void {
        change(() => { settings = adjustHdRow(settings, "hd_layout", 1, fovRange); });
        menu.setItemCount("video", items("video").length);
        showNotice(`Layout: ${CAP(settings.video.hd.layout)}${drawnRenderer(settings, webgl2) === "custom" ? "" : " (Custom)"}`);
    }
    const shownRow = (a: Action): boolean => a !== "motion_log" || motion !== null;
    function onAction(a: Action): void {
        if (menuOpen) {
            if (a === "fullscreen" || a === "mute" || a === "state_save" || a === "state_load" || PAGE_KEY_ROWS.includes(a))
                hotkey(a);
            else if (a === "b" && clearSavedCell())
                render();
            else
                menuAction(a);
        }
        else if (a === "menu" || a === "fullscreen" || a === "mute" || a === "state_save" || a === "state_load" || a === "pw_save" || PAGE_KEY_ROWS.includes(a))
            hotkey(a);
    }
    window.addEventListener("keydown", (ev: KeyboardEvent) => {
        if (ev.ctrlKey || ev.metaKey || ev.altKey)
            return;
        if (ev.target instanceof HTMLInputElement)
            return;
        if (modernCapture) {
            ev.preventDefault();
            if (!ev.repeat) {
                if (bindHalf() === "pad") {
                    modernCapture = null;
                    render();
                }
                else
                    takeModernCapture(ev.code);
            }
            return;
        }
        const mi = menuOpen ? null : modernLive();
        if (mi && !ev.repeat && MODERN_ACTIONS.some((x) => settings.input.modern.keys[x].includes(ev.code))) {
            mi.press(ev.code, stepsRunNow());
            ev.preventDefault();
        }
        if (menuOpen && !capture && isClearKey(ev.code) && (menu.page === "keyboard" || menu.page === "gamepad")) {
            const row = items(menu.page)[menu.item];
            if (row?.clear) {
                ev.preventDefault();
                if (!ev.repeat) {
                    note = "";
                    row.clear();
                }
                return;
            }
        }
        if (capture) {
            ev.preventDefault();
            if (ev.repeat)
                return;
            const action = capture.action;
            capture = null;
            if (bindHalf() === "pad") {
                render();
                return;
            }
            if (ev.code === "Escape" && action !== "menu") {
                render();
                return;
            }
            const r = rebindKey(settings.input.keys, action, ev.code);
            note = r.unbound && shownRow(r.unbound) ? `${ACTION_LABELS[r.unbound]} is now unbound.` : "";
            changeBindings(r.bindings, settings.input.pad);
            return;
        }
        if (TEST_ONLY_APP.fixedKeys336) {
            if (ev.code === c.keys.renderer) {
                ev.preventDefault();
                if (!ev.repeat)
                    switchRenderer();
                return;
            }
            if (ev.code === c.keys.layout) {
                ev.preventDefault();
                if (!ev.repeat)
                    switchLayout();
                return;
            }
            if (ev.code === c.keys.moment) {
                ev.preventDefault();
                if (!ev.repeat)
                    saveMoment();
                return;
            }
            if (motionLogKey(motion, c.keys.motionLog, ev, showNotice))
                return;
        }
        const before = input.controllerByte();
        const a = input.keyDown(ev.code);
        if (a === null)
            return;
        touchVis.keyOrPad();
        syncTouch();
        ev.preventDefault();
        latch |= input.controllerByte() & ~before;
        if (ev.repeat) {
            input.takeEdges();
            if (menuOpen && (a === "up" || a === "down" || a === "left" || a === "right"))
                menuAction(a);
            return;
        }
        for (const e of input.takeEdges())
            onAction(e);
    });
    window.addEventListener("keyup", (ev: KeyboardEvent) => { input.keyUp(ev.code); modernIn?.release(ev.code); });
    window.addEventListener("mousedown", (ev: MouseEvent) => {
        if (modernCapture) {
            if (bindHalf() === "pad")
                return;
            ev.preventDefault();
            ev.stopPropagation();
            takeModernCapture(mouseCode(ev.button));
            return;
        }
        const mi = modernLive();
        if (mi && mouseAtt.locked && !menuOpen) {
            mi.press(mouseCode(ev.button), stepsRunNow());
            ev.preventDefault();
        }
    }, true);
    window.addEventListener("mouseup", (ev: MouseEvent) => { modernIn?.release(mouseCode(ev.button)); });
    window.addEventListener("wheel", (ev: WheelEvent) => {
        if (modernCapture) {
            const w = bindHalf() === "pad" ? null : wheelCode(ev.deltaY);
            if (w) {
                ev.preventDefault();
                takeModernCapture(w);
            }
            return;
        }
        const mi = modernLive();
        if (mi && mouseAtt.locked && !menuOpen) {
            mi.wheel(ev.deltaY, stepsRunNow());
            ev.preventDefault();
        }
    }, { passive: false });
    window.addEventListener("pointerdown", (ev: PointerEvent) => { if (ev.pointerType === "touch") {
        touchVis.touched();
        syncTouch();
    } }, true);
    window.addEventListener("blur", () => { input.releaseAll(); modernIn?.releaseAll(); });
    document.addEventListener("fullscreenchange", () => { game.layout(); if (menuOpen)
        render(); });
    let prevPad: boolean[] = [];
    let prevPadInputs = new Set<string>();
    const pads = padPoll({ getGamepads: () => (typeof navigator.getGamepads === "function" ? navigator.getGamepads() : []), hasFocus: () => document.hasFocus(), device: () => settings.input.pad_device }, input);
    let padSlot = -1;
    let deviceShown = "";
    function readGamepad(): void {
        const gp = pads.read();
        if (menuOpen && menu.page === "gamepad" && !pointerHeld) {
            const t = deviceText();
            if (t !== deviceShown) {
                deviceShown = t;
                render();
            }
        }
        if (!gp) {
            modernIn?.setPad(null);
            if (pads.focused && padSlot >= 0) {
                padSlot = -1;
                prevPad = [];
                prevPadInputs = new Set();
                input.setPad([], []);
                input.takeEdges();
            }
        }
        if (gp) {
            const buttons = gp.buttons;
            const frame: PadFrame = { buttons: buttons.map((pressed, k) => ({ pressed, value: gp.values[k] ?? 0 })), axes: gp.axes };
            const padInputs = heldPadInputs(frame, c.pad.stickDeadZone, c.pad.trigger);
            if (gp.slot !== padSlot) {
                if (padSlot >= 0) {
                    prevPad = buttons;
                    prevPadInputs = padInputs;
                }
                padSlot = gp.slot;
            }
            if (modernCapture) {
                if (bindHalf() === "pad") {
                    const fresh = [...padInputs].find((x) => !prevPadInputs.has(x));
                    if (fresh !== undefined)
                        takeModernPadCapture(fresh);
                }
                else if (buttons.some((b, k) => b && !prevPad[k])) {
                    modernCapture = null;
                    render();
                }
            }
            else if (capture) {
                const i = buttons.findIndex((b, k) => b && !prevPad[k]);
                if (i >= 0 && bindHalf() !== "pad") {
                    capture = null;
                    render();
                }
                else if (i >= 0) {
                    const action = capture.action;
                    capture = null;
                    const r = rebindPad(settings.input.pad, action, i);
                    note = r.unbound && shownRow(r.unbound) ? `${ACTION_LABELS[r.unbound]} is now unbound.` : "";
                    changeBindings(settings.input.keys, r.bindings);
                }
            }
            else {
                const before = input.controllerByte();
                if (buttons.some((b, k) => b && !prevPad[k])) {
                    touchVis.keyOrPad();
                    syncTouch();
                }
                input.setPad(buttons, gp.axes);
                latch |= input.controllerByte() & ~before;
                const edges = input.takeEdges();
                if (menuOpen && !TEST_ONLY_APP.padMenu338) {
                    for (const e of edges)
                        if (!PAD_GAME_BUTTONS.includes(e))
                            onAction(e);
                    if (buttons[PAD_MENU_CHOOSE] === true && prevPad[PAD_MENU_CHOOSE] !== true)
                        onAction("a");
                    else if (buttons[PAD_MENU_BACK] === true && prevPad[PAD_MENU_BACK] !== true)
                        onAction("b");
                }
                else
                    for (const e of edges)
                        onAction(e);
            }
            const mi = menuOpen || capture || modernCapture ? null : modernLive();
            if (mi)
                mi.setPad(frame, stepsRunNow());
            else
                modernIn?.setPad(null);
            prevPadInputs = padInputs;
            prevPad = buttons;
        }
    }
    const levelPlayedNow = (): boolean => {
        if (menuOpen || !game.running)
            return false;
        const pg = coopSession ? coopLiveNow?.coop.page : null;
        return pg ? coopSeatPlays(pg, pg.seat, menuOpen) : game.levelPlays;
    };
    function stepsRunNow(): boolean {
        if (menuOpen || !game.running)
            return false;
        const pg = coopSession ? coopLiveNow?.coop.page : null;
        return pg ? coopSeatPlays(pg, pg.seat, menuOpen) : game.levelSteps;
    }
    let wasPlayed = false;
    const poll = (stamp: number): void => {
        touchFrame();
        const begun = performance.now();
        const played = levelPlayedNow();
        if (played && !wasPlayed)
            pointer.reset();
        wasPlayed = played;
        const w = pointer.close(begun);
        if (w.accepted !== 0 && game.running && !menuOpen) {
            mouse.move(w.accepted);
            modernLive()?.motion(w.accepted);
        }
        motion?.log.noteFilterWindow(w, { latenessMs: begun - stamp, captureMode, backlogDiscardedUnits: modernIn?.backlogDiscarded ?? 0 });
        mouseBits = mouseAtt.poll(performance.now());
        if (!mouseAtt.locked && game.running && !menuOpen && !modernOn()) {
            mouse.advance(performance.now());
            mouseBits = mouse.bits();
        }
        readGamepad();
        if (menuOpen && menu.page === "coop" && coopCtl) {
            const ws = coopCtl.waitingScreen(performance.now());
            if (ws === null ? waitShown !== null : waitShown === null || ws.line !== waitShown.line)
                render();
            else if (waitShown !== null && ws !== null)
                waitShown.spin.style.transform = `rotate(${ws.angle}deg)`;
        }
        requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
    syncHudRows();
    void defaultSettings;
    menu.open(false);
    setMenuOpen(true);
    if (!settings.setup.done)
        openWizard(true);
    else if (howToAtStart(settings.setup, deps.search ?? ""))
        openHowToOnce();
    render();
    return () => { leaveGameView(); unguard(); motion?.uninstall(); };
}
