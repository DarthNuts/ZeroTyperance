export const HD_SWITCH_KEYS = ["zt.hd", "zt.hdres"];
export const ABOUT_ROWS = [
    { id: "reextract", label: "Re-extract", deletes: "" },
    { id: "reset", label: "Reset settings", deletes: "deletes every stored setting (the co-op server address included); the assets and the save states stay" },
    { id: "clear", label: "Clear extracted data", deletes: "deletes the extracted assets; the settings and the save states stay" },
    { id: "forget", label: "Forget", deletes: "deletes everything this page stores: the assets, every setting and the save states" },
];
export function pageStorageKeys(c) {
    return [c.settingsKey, ...HD_SWITCH_KEYS];
}
export function removeSettings(s, c) {
    if (!s || typeof s.removeItem !== "function")
        return;
    for (const k of pageStorageKeys(c)) {
        try {
            s.removeItem(k);
        }
        catch { }
    }
}
export async function runStorageAction(a, t) {
    if (a === "reset" || a === "forget")
        removeSettings(t.settings, t.consts);
    if (a === "clear" || a === "forget")
        await t.assets.forget();
    if (a === "forget")
        await t.states.clear();
}
export class StorageQuestion {
    action;
    choice = "no";
    constructor(action) {
        this.action = action;
    }
    press(key) {
        if (key === "left" || key === "right") {
            this.choice = this.choice === "no" ? "yes" : "no";
            return null;
        }
        if (key === "back")
            return "no";
        return this.choice;
    }
}
