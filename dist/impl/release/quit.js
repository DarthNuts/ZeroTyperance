export const WINDOW_PARAM = "window";
export const WINDOW_APP = "app";
const DEBUG_QUERY = "debug";
export function quitRowShown(search) {
    const q = new URLSearchParams(search);
    return !q.has(DEBUG_QUERY) && q.getAll(WINDOW_PARAM).includes(WINDOW_APP);
}
export const QUIT_QUESTION = "Quit the game?";
