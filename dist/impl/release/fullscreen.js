export const TEST_ONLY_FULLSCREEN = { rule342: false };
export function fullscreenOffer(env) {
    if (env.fullscreenEnabled === true)
        return "offered";
    if (env.standalone === true || env.displayMode?.("standalone") === true || env.displayMode?.("fullscreen") === true)
        return "home_app";
    if (TEST_ONLY_FULLSCREEN.rule342)
        return "none";
    return typeof env.maxTouchPoints === "number" && env.maxTouchPoints > 0 ? "none" : "bare";
}
export function fullscreenEnvOf(doc, win, nav) {
    const mm = win?.matchMedia;
    return {
        fullscreenEnabled: doc?.fullscreenEnabled === true,
        standalone: nav?.standalone === true,
        maxTouchPoints: typeof nav?.maxTouchPoints === "number" ? nav.maxTouchPoints : 0,
        displayMode: typeof mm === "function"
            ? (mode) => {
                try {
                    return win.matchMedia(`(display-mode: ${mode})`).matches === true;
                }
                catch {
                    return false;
                }
            }
            : undefined,
    };
}
export function fullscreenControlDrawn(offer, inFullscreen) {
    return offer === "offered" && !inFullscreen;
}
export const ADD_TO_HOME_LINE = "Full screen: Share > Add to Home Screen";
export const ADD_TO_HOME_NOTE = "The icon opens the game without the browser's bars and keeps its own storage, so the ROM is asked for or extracted once more there.";
export class LandscapeTurn {
    wide;
    armed = false;
    stage(w, h, controlsShown, inFullscreen) {
        const wide = w > h;
        if (this.wide === false && wide && controlsShown && !inFullscreen)
            this.armed = true;
        if (!wide)
            this.armed = false;
        this.wide = wide;
    }
    touch(offer, inFullscreen) {
        if (!this.armed)
            return false;
        this.armed = false;
        return offer === "offered" && !inFullscreen;
    }
}
