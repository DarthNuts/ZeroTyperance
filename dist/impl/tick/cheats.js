export const NO_CHEATS = Object.freeze({ c1: false, c2: false, c3: false, c4: false, c5: "off", c6: "off", fix990: false });
let current = NO_CHEATS;
export function cheatRules() {
    return current;
}
export function setCheatRules(r) {
    current = r ?? NO_CHEATS;
}
export function drainAmount(base, sel) {
    switch (sel) {
        case "none": return 0;
        case "half": return base / 2;
        case "double": return base * 2;
        default: return base;
    }
}
