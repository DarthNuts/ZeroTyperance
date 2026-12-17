import { nearest, pagePlaces, rootPlaces } from "./tiles.js";
export const GAMEPLAY_ROW = { page: "gameplay", label: "Gameplay" };
export const HOWTO_ROW = { page: "howto", label: "How To" };
export const SETTINGS_ROW = { page: "settings", label: "Settings" };
export const HD_HUD_ROW = { page: "hd_hud", label: "HD Mode HUD" };
export const SETTINGS_ROWS = [
    GAMEPLAY_ROW,
    { page: "input", label: "Input" },
    { page: "video", label: "Video" },
    { page: "sound", label: "Sound" },
    HD_HUD_ROW,
];
export const INPUT_SUB_PAGES = [
    { page: "keyboard", label: "Keyboard" },
    { page: "gamepad", label: "Gamepad" },
    { page: "touch", label: "Touch controls" },
];
export const ROWS = [
    { page: "password", label: "Password" },
    { page: "coop", label: "Co-op" },
    { page: "states", label: "States" },
    { page: "cheats", label: "Cheats" },
    { page: "about", label: "About" },
];
export const TEST_ONLY_MENU = {
    backPointerOnly39: false,
    arrowsChange351: false,
    editBackLeaves: false,
};
export const QUIT_LABEL = "Quit";
export class MenuModel {
    pageId = "root";
    rootCursor = 0;
    itemCursor = 0;
    counts = {};
    gameRunning;
    levelRunning = false;
    hudRow = true;
    quitRow = false;
    atBack = false;
    mode = "none";
    wide = true;
    cols = { root: 3, wide: 3, narrow: 2 };
    kindOf = () => "plain";
    breaks = {};
    setBreaks(page, starts) { this.breaks[page] = starts; }
    get editing() { return this.mode === "edit"; }
    get inCells() { return this.mode === "cells"; }
    leaveMode() { this.mode = "none"; }
    places() {
        if (this.pageId === "root")
            return rootPlaces(this.rootEntries().length, this.wide, this.cols.root);
        const n = this.pageId === "settings" ? this.settingsRows().length : this.counts[this.pageId] ?? 0;
        return pagePlaces(n, this.wide ? this.cols.wide : this.cols.narrow, this.breaks[this.pageId] ?? []);
    }
    walk(dir) {
        this.mode = "none";
        const root = this.pageId === "root";
        const places = this.places();
        if (this.onBack) {
            if (dir === "down" && places.length > 0) {
                this.atBack = false;
                if (root)
                    this.rootCursor = 0;
                else
                    this.itemCursor = 0;
            }
            return;
        }
        const to = nearest(places, root ? this.rootCursor : this.itemCursor, dir);
        if (to >= 0) {
            if (root)
                this.rootCursor = to;
            else
                this.itemCursor = to;
        }
        else if (dir === "up" && this.backRow)
            this.atBack = true;
    }
    constructor(gameRunning = false) {
        this.gameRunning = gameRunning;
    }
    rootEntries() {
        return ["play", HOWTO_ROW, SETTINGS_ROW, ...(this.levelRunning ? ["save_password"] : []), ...ROWS, ...(this.quitRow ? ["quit"] : [])];
    }
    get backRow() { return !TEST_ONLY_MENU.backPointerOnly39 && (this.pageId !== "root" || this.gameRunning); }
    get onBack() { return this.atBack && this.backRow; }
    get quitIndex() { return this.rootEntries().indexOf("quit"); }
    moveTo(index) {
        this.atBack = false;
        if (index !== (this.pageId === "root" ? this.rootCursor : this.itemCursor))
            this.mode = "none";
        if (this.pageId === "root")
            this.rootCursor = Math.min(Math.max(0, index), this.rootEntries().length - 1);
        else
            this.itemCursor = Math.max(0, Math.min(index, (this.pageId === "settings" ? this.settingsRows().length : this.counts[this.pageId] ?? 0) - 1));
    }
    settingsRows() {
        return this.hudRow ? SETTINGS_ROWS : SETTINGS_ROWS.filter((r) => r !== HD_HUD_ROW);
    }
    setHudRow(shown) {
        if (shown === this.hudRow)
            return;
        const at = this.pageId === "settings" ? this.settingsRows()[this.itemCursor] : undefined;
        this.hudRow = shown;
        const rows = this.settingsRows();
        if (this.pageId === "settings")
            this.itemCursor = Math.min(rows.length - 1, Math.max(0, at ? rows.indexOf(at) : 0));
        else if (this.pageId === "hd_hud" && !shown) {
            this.pageId = "settings";
            this.itemCursor = rows.length - 1;
        }
    }
    get page() { return this.pageId; }
    get cursor() { return this.onBack ? -1 : this.rootCursor; }
    get item() { return this.onBack ? -1 : this.itemCursor; }
    rootLabels() {
        return this.rootEntries().map((e) => (e === "play" ? (this.gameRunning ? "Resume" : "Play") : e === "save_password" ? "Save password" : e === "quit" ? QUIT_LABEL : e.label));
    }
    subReturn = 0;
    openSub(page) {
        if (this.pageId !== "input")
            return;
        this.subReturn = this.itemCursor;
        this.atBack = false;
        this.mode = "none";
        this.pageId = page;
        this.itemCursor = 0;
    }
    reenter(page) { this.pageId = page; this.itemCursor = 0; this.atBack = false; this.mode = "none"; }
    setItemCount(page, n) {
        this.counts[page] = Math.max(0, n);
        if (page === this.pageId && this.itemCursor >= n)
            this.itemCursor = Math.max(0, n - 1);
    }
    open(gameRunning, levelRunning = false) {
        this.gameRunning = gameRunning;
        this.levelRunning = levelRunning;
        this.atBack = false;
        this.mode = "none";
        this.pageId = "root";
        this.rootCursor = 0;
        this.itemCursor = 0;
    }
    openHowTo() {
        this.atBack = false;
        this.mode = "none";
        this.pageId = "howto";
        this.rootCursor = 0;
        this.itemCursor = 0;
    }
    press(key) {
        if (this.onBack) {
            if (key === "left" || key === "right")
                return { type: "none" };
            if (key === "choose")
                key = "back";
        }
        const page = this.pageId;
        if (key === "up" || key === "down") {
            this.walk(key);
            return { type: "none" };
        }
        if (key === "left" || key === "right") {
            const delta = key === "left" ? -1 : 1;
            if (page !== "root" && (this.mode !== "none" || TEST_ONLY_MENU.arrowsChange351) && (this.counts[page] ?? 0) > 0)
                return { type: "adjust", page, index: this.itemCursor, delta };
            this.walk(key);
            return { type: "none" };
        }
        if (this.mode !== "none") {
            const was = this.mode;
            if (key === "back" && was === "edit" && TEST_ONLY_MENU.editBackLeaves) { }
            else {
                this.mode = "none";
                return was === "cells" && key === "choose" ? { type: "item", page, index: this.itemCursor } : { type: "none" };
            }
        }
        if (key === "choose" && page !== "root" && page !== "settings" && (this.counts[page] ?? 0) > 0) {
            const kind = this.kindOf(page, this.itemCursor);
            if (kind === "number") {
                this.mode = "edit";
                return { type: "none" };
            }
            if (kind === "cells") {
                this.mode = "cells";
                return { type: "none" };
            }
        }
        this.mode = "none";
        const e = page === "root" ? this.pressRoot(key) : this.pressPage(key);
        this.atBack = false;
        return e;
    }
    setLevelRunning(on) {
        if (on === this.levelRunning)
            return;
        const at = this.rootEntries()[this.rootCursor];
        this.levelRunning = on;
        this.rootCursor = Math.max(0, this.rootEntries().indexOf(at));
    }
    pressRoot(key) {
        const entries = this.rootEntries();
        const n = entries.length;
        switch (key) {
            case "choose": {
                const e = entries[Math.min(this.rootCursor, n - 1)];
                if (e === "quit")
                    return { type: "quit" };
                if (e === "play")
                    return this.gameRunning ? { type: "resume" } : { type: "play" };
                if (e === "save_password")
                    return { type: "save_password" };
                const page = e.page;
                this.pageId = page;
                this.itemCursor = 0;
                return { type: "enter", page };
            }
            case "back": return this.gameRunning ? { type: "resume" } : { type: "none" };
            default: return { type: "none" };
        }
    }
    pressPage(key) {
        const page = this.pageId;
        if (page === "settings") {
            const rows = this.settingsRows();
            const n = rows.length;
            switch (key) {
                case "choose": {
                    const to = rows[Math.min(this.itemCursor, n - 1)].page;
                    this.pageId = to;
                    this.itemCursor = 0;
                    return { type: "enter", page: to };
                }
                case "back":
                    this.pageId = "root";
                    this.rootCursor = Math.max(0, this.rootEntries().indexOf(SETTINGS_ROW));
                    return { type: "leave", page };
                default: return { type: "none" };
            }
        }
        const n = this.counts[page] ?? 0;
        switch (key) {
            case "choose": return n > 0 ? { type: "item", page, index: this.itemCursor } : { type: "none" };
            case "back": {
                if (INPUT_SUB_PAGES.some((r) => r.page === page)) {
                    this.pageId = "input";
                    this.itemCursor = this.subReturn;
                    return { type: "leave", page };
                }
                const at = SETTINGS_ROWS.findIndex((r) => r.page === page);
                if (at >= 0) {
                    this.pageId = "settings";
                    this.itemCursor = Math.max(0, this.settingsRows().findIndex((r) => r.page === page));
                    return { type: "leave", page };
                }
                this.pageId = "root";
                return { type: "leave", page };
            }
            default: return { type: "none" };
        }
    }
}
export function menuKeyOf(action) {
    switch (action) {
        case "up":
        case "down":
        case "left":
        case "right": return action;
        case "start":
        case "a": return "choose";
        case "b":
        case "menu": return "back";
        default: return null;
    }
}
