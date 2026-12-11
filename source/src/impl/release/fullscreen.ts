export type FullscreenOffer = "offered" | "none" | "home_app" | "bare";
export interface FullscreenEnv {
    fullscreenEnabled?: boolean;
    standalone?: boolean;
    displayMode?(mode: "standalone" | "fullscreen"): boolean;
    maxTouchPoints?: number;
}
export const TEST_ONLY_FULLSCREEN = { rule342: false };
export function fullscreenOffer(env: FullscreenEnv): FullscreenOffer {
    if (env.fullscreenEnabled === true)
        return "offered";
    if (env.standalone === true || env.displayMode?.("standalone") === true || env.displayMode?.("fullscreen") === true)
        return "home_app";
    if (TEST_ONLY_FULLSCREEN.rule342)
        return "none";
    return typeof env.maxTouchPoints === "number" && env.maxTouchPoints > 0 ? "none" : "bare";
}
export interface FsDocLike {
    fullscreenEnabled?: boolean;
}
export interface FsWinLike {
    matchMedia?(q: string): {
        matches: boolean;
    };
}
export interface FsNavLike {
    standalone?: boolean;
    maxTouchPoints?: number;
}
export function fullscreenEnvOf(doc: FsDocLike | undefined, win: FsWinLike | undefined, nav: FsNavLike | undefined): FullscreenEnv {
    const mm = win?.matchMedia;
    return {
        fullscreenEnabled: doc?.fullscreenEnabled === true,
        standalone: nav?.standalone === true,
        maxTouchPoints: typeof nav?.maxTouchPoints === "number" ? nav.maxTouchPoints : 0,
        displayMode: typeof mm === "function"
            ? (mode) => { try {
                return win!.matchMedia!(`(display-mode: ${mode})`).matches === true;
            }
            catch {
                return false;
            } }
            : undefined,
    };
}
export function fullscreenControlDrawn(offer: FullscreenOffer, inFullscreen: boolean): boolean {
    return offer === "offered" && !inFullscreen;
}
export const ADD_TO_HOME_LINE = "Full screen: Share > Add to Home Screen";
export const ADD_TO_HOME_NOTE = "The icon opens the game without the browser's bars and keeps its own storage, so the ROM is asked for or extracted once more there.";
export class LandscapeTurn {
    private wide: boolean | undefined;
    private armed = false;
    stage(w: number, h: number, controlsShown: boolean, inFullscreen: boolean): void {
        const wide = w > h;
        if (this.wide === false && wide && controlsShown && !inFullscreen)
            this.armed = true;
        if (!wide)
            this.armed = false;
        this.wide = wide;
    }
    touch(offer: FullscreenOffer, inFullscreen: boolean): boolean {
        if (!this.armed)
            return false;
        this.armed = false;
        return offer === "offered" && !inFullscreen;
    }
}
