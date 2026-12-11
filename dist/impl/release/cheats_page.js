export function cheatRulesOf(s) {
    return { c1: s.cheats.c1, c2: s.cheats.c2, c3: s.cheats.c3, c4: s.cheats.c4, c5: s.cheats.c5, c6: s.cheats.c6, fix990: s.game.fix_990 };
}
export const SELECTOR_CHOICES = ["off", "none", "half", "double"];
export const CHEAT_ROWS = [
    { key: "c1", label: "C1 Unlimited ammunition", kind: "switch" },
    { key: "c2", label: "C2 Full refill", kind: "switch" },
    { key: "c3", label: "C3 Floors secured", kind: "switch" },
    { key: "c4", label: "C4 No damage", kind: "switch" },
    { key: "c5", label: "C5 Vest drain", kind: "selector" },
    { key: "c6", label: "C6 Scanner drain", kind: "selector" },
];
export const FIX990_ROW = { key: "fix990", label: "Fix 990", kind: "switch" };
export function cheatValue(s, key) {
    const r = cheatRulesOf(s);
    const v = r[key];
    return typeof v === "boolean" ? (v ? "on" : "off") : v;
}
export function stepCheat(s, key, delta) {
    switch (key) {
        case "c1":
        case "c2":
        case "c3":
        case "c4":
            return { ...s, cheats: { ...s.cheats, [key]: !s.cheats[key] } };
        case "c5":
        case "c6": {
            const at = SELECTOR_CHOICES.indexOf(s.cheats[key]);
            const next = SELECTOR_CHOICES[(at + delta + SELECTOR_CHOICES.length) % SELECTOR_CHOICES.length];
            return { ...s, cheats: { ...s.cheats, [key]: next } };
        }
        case "fix990":
            return { ...s, game: { ...s.game, fix_990: !s.game.fix_990 } };
    }
}
