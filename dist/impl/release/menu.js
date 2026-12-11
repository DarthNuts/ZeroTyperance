export const GAMEPLAY_ROW = { page: "gameplay", label: "Gameplay" };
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
export class MenuModel {
    pageId = "root";
    rootCursor = 0;
    itemCursor = 0;
    counts = {};
    gameRunning;
    levelRunning = false;
    hudRow = true;
    constructor(gameRunning = false) {
        this.gameRunning = gameRunning;
    }
    rootEntries() {
        return ["play", SETTINGS_ROW, ...(this.levelRunning ? ["save_password"] : []), ...ROWS];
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
    get cursor() { return this.rootCursor; }
    get item() { return this.itemCursor; }
    rootLabels() {
        return this.rootEntries().map((e) => (e === "play" ? (this.gameRunning ? "Resume" : "Play") : e === "save_password" ? "Save password" : e.label));
    }
    subReturn = 0;
    openSub(page) {
        if (this.pageId !== "input")
            return;
        this.subReturn = this.itemCursor;
        this.pageId = page;
        this.itemCursor = 0;
    }
    reenter(page) { this.pageId = page; this.itemCursor = 0; }
    setItemCount(page, n) {
        this.counts[page] = Math.max(0, n);
        if (page === this.pageId && this.itemCursor >= n)
            this.itemCursor = Math.max(0, n - 1);
    }
    open(gameRunning, levelRunning = false) {
        this.gameRunning = gameRunning;
        this.levelRunning = levelRunning;
        this.pageId = "root";
        this.rootCursor = 0;
        this.itemCursor = 0;
    }
    press(key) {
        return this.pageId === "root" ? this.pressRoot(key) : this.pressPage(key);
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
            case "up":
                this.rootCursor = (this.rootCursor + n - 1) % n;
                return { type: "none" };
            case "down":
                this.rootCursor = (this.rootCursor + 1) % n;
                return { type: "none" };
            case "left":
            case "right": return { type: "none" };
            case "choose": {
                const e = entries[this.rootCursor];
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
        }
    }
    pressPage(key) {
        const page = this.pageId;
        if (page === "settings") {
            const rows = this.settingsRows();
            const n = rows.length;
            switch (key) {
                case "up":
                    this.itemCursor = (this.itemCursor + n - 1) % n;
                    return { type: "none" };
                case "down":
                    this.itemCursor = (this.itemCursor + 1) % n;
                    return { type: "none" };
                case "left":
                case "right": return { type: "none" };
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
            }
        }
        const n = this.counts[page] ?? 0;
        switch (key) {
            case "up":
                if (n > 0)
                    this.itemCursor = (this.itemCursor + n - 1) % n;
                return { type: "none" };
            case "down":
                if (n > 0)
                    this.itemCursor = (this.itemCursor + 1) % n;
                return { type: "none" };
            case "left": return n > 0 ? { type: "adjust", page, index: this.itemCursor, delta: -1 } : { type: "none" };
            case "right": return n > 0 ? { type: "adjust", page, index: this.itemCursor, delta: 1 } : { type: "none" };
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
