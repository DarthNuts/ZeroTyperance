export type PageId = "root" | "howto" | "settings" | "gameplay" | "password" | "coop" | "states" | "input" | "keyboard" | "gamepad" | "touch" | "video" | "sound" | "hd_hud" | "cheats" | "about";
import { nearest, pagePlaces, rootPlaces } from "./tiles.js";
import type { Dir, TilePlace } from "./tiles.js";
export type TileKind = "plain" | "number" | "cells";
export type MenuKey = "up" | "down" | "left" | "right" | "choose" | "back";
export interface RowDef {
    readonly page: Exclude<PageId, "root">;
    readonly label: string;
}
export const GAMEPLAY_ROW: RowDef = { page: "gameplay", label: "Gameplay" };
export const HOWTO_ROW: RowDef = { page: "howto", label: "How To" };
export const SETTINGS_ROW: RowDef = { page: "settings", label: "Settings" };
export const HD_HUD_ROW: RowDef = { page: "hd_hud", label: "HD Mode HUD" };
export const SETTINGS_ROWS: readonly RowDef[] = [
    GAMEPLAY_ROW,
    { page: "input", label: "Input" },
    { page: "video", label: "Video" },
    { page: "sound", label: "Sound" },
    HD_HUD_ROW,
];
export type InputSubPage = "keyboard" | "gamepad" | "touch";
export const INPUT_SUB_PAGES: readonly {
    readonly page: InputSubPage;
    readonly label: string;
}[] = [
    { page: "keyboard", label: "Keyboard" },
    { page: "gamepad", label: "Gamepad" },
    { page: "touch", label: "Touch controls" },
];
export const ROWS: readonly RowDef[] = [
    { page: "password", label: "Password" },
    { page: "coop", label: "Co-op" },
    { page: "states", label: "States" },
    { page: "cheats", label: "Cheats" },
    { page: "about", label: "About" },
];
export type MenuEffect = {
    type: "none";
} | {
    type: "play";
} | {
    type: "resume";
} | {
    type: "quit";
} | {
    type: "save_password";
} | {
    type: "enter";
    page: PageId;
} | {
    type: "leave";
    page: PageId;
} | {
    type: "item";
    page: PageId;
    index: number;
} | {
    type: "adjust";
    page: PageId;
    index: number;
    delta: -1 | 1;
};
export const TEST_ONLY_MENU: {
    backPointerOnly39: boolean;
    arrowsChange351: boolean;
    editBackLeaves: boolean;
} = {
    backPointerOnly39: false,
    arrowsChange351: false,
    editBackLeaves: false,
};
export const QUIT_LABEL = "Quit";
export class MenuModel {
    private pageId: PageId = "root";
    private rootCursor = 0;
    private itemCursor = 0;
    private counts: Partial<Record<PageId, number>> = {};
    gameRunning: boolean;
    levelRunning = false;
    private hudRow = true;
    quitRow = false;
    private atBack = false;
    private mode: "none" | "edit" | "cells" = "none";
    wide = true;
    cols: {
        root: number;
        wide: number;
        narrow: number;
    } = { root: 3, wide: 3, narrow: 2 };
    kindOf: (page: PageId, index: number) => TileKind = () => "plain";
    private breaks: Partial<Record<PageId, readonly number[]>> = {};
    setBreaks(page: PageId, starts: readonly number[]): void { this.breaks[page] = starts; }
    get editing(): boolean { return this.mode === "edit"; }
    get inCells(): boolean { return this.mode === "cells"; }
    leaveMode(): void { this.mode = "none"; }
    places(): TilePlace[] {
        if (this.pageId === "root")
            return rootPlaces(this.rootEntries().length, this.wide, this.cols.root);
        const n = this.pageId === "settings" ? this.settingsRows().length : this.counts[this.pageId] ?? 0;
        return pagePlaces(n, this.wide ? this.cols.wide : this.cols.narrow, this.breaks[this.pageId] ?? []);
    }
    private walk(dir: Dir): void {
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
    private rootEntries(): ("play" | "save_password" | "quit" | RowDef)[] {
        return ["play", HOWTO_ROW, SETTINGS_ROW, ...(this.levelRunning ? ["save_password" as const] : []), ...ROWS, ...(this.quitRow ? ["quit" as const] : [])];
    }
    get backRow(): boolean { return !TEST_ONLY_MENU.backPointerOnly39 && (this.pageId !== "root" || this.gameRunning); }
    get onBack(): boolean { return this.atBack && this.backRow; }
    get quitIndex(): number { return this.rootEntries().indexOf("quit"); }
    moveTo(index: number): void {
        this.atBack = false;
        if (index !== (this.pageId === "root" ? this.rootCursor : this.itemCursor))
            this.mode = "none";
        if (this.pageId === "root")
            this.rootCursor = Math.min(Math.max(0, index), this.rootEntries().length - 1);
        else
            this.itemCursor = Math.max(0, Math.min(index, (this.pageId === "settings" ? this.settingsRows().length : this.counts[this.pageId] ?? 0) - 1));
    }
    settingsRows(): readonly RowDef[] {
        return this.hudRow ? SETTINGS_ROWS : SETTINGS_ROWS.filter((r) => r !== HD_HUD_ROW);
    }
    setHudRow(shown: boolean): void {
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
    get page(): PageId { return this.pageId; }
    get cursor(): number { return this.onBack ? -1 : this.rootCursor; }
    get item(): number { return this.onBack ? -1 : this.itemCursor; }
    rootLabels(): string[] {
        return this.rootEntries().map((e) => (e === "play" ? (this.gameRunning ? "Resume" : "Play") : e === "save_password" ? "Save password" : e === "quit" ? QUIT_LABEL : e.label));
    }
    private subReturn = 0;
    openSub(page: InputSubPage): void {
        if (this.pageId !== "input")
            return;
        this.subReturn = this.itemCursor;
        this.atBack = false;
        this.mode = "none";
        this.pageId = page;
        this.itemCursor = 0;
    }
    reenter(page: PageId): void { this.pageId = page; this.itemCursor = 0; this.atBack = false; this.mode = "none"; }
    setItemCount(page: PageId, n: number): void {
        this.counts[page] = Math.max(0, n);
        if (page === this.pageId && this.itemCursor >= n)
            this.itemCursor = Math.max(0, n - 1);
    }
    open(gameRunning: boolean, levelRunning = false): void {
        this.gameRunning = gameRunning;
        this.levelRunning = levelRunning;
        this.atBack = false;
        this.mode = "none";
        this.pageId = "root";
        this.rootCursor = 0;
        this.itemCursor = 0;
    }
    openHowTo(): void {
        this.atBack = false;
        this.mode = "none";
        this.pageId = "howto";
        this.rootCursor = 0;
        this.itemCursor = 0;
    }
    press(key: MenuKey): MenuEffect {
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
    setLevelRunning(on: boolean): void {
        if (on === this.levelRunning)
            return;
        const at = this.rootEntries()[this.rootCursor];
        this.levelRunning = on;
        this.rootCursor = Math.max(0, this.rootEntries().indexOf(at!));
    }
    private pressRoot(key: MenuKey): MenuEffect {
        const entries = this.rootEntries();
        const n = entries.length;
        switch (key) {
            case "choose": {
                const e = entries[Math.min(this.rootCursor, n - 1)]!;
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
    private pressPage(key: MenuKey): MenuEffect {
        const page = this.pageId;
        if (page === "settings") {
            const rows = this.settingsRows();
            const n = rows.length;
            switch (key) {
                case "choose": {
                    const to = rows[Math.min(this.itemCursor, n - 1)]!.page;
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
export function menuKeyOf(action: string): MenuKey | null {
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
