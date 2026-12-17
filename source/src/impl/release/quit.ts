export const WINDOW_PARAM = "window";
export const WINDOW_APP = "app";
const DEBUG_QUERY = "debug";
export interface QuitWindow {
    close(): void;
    readonly closed: boolean;
}
export function quitRowShown(search: string): boolean {
    const q = new URLSearchParams(search);
    return !q.has(DEBUG_QUERY) && q.getAll(WINDOW_PARAM).includes(WINDOW_APP);
}
export const QUIT_QUESTION = "Quit the game?";
