import { weaponOfItem } from "../weapon/core.js";
import { levelStartWorld } from "../start/level_start.js";
import { firstPicture, request, tickStart } from "./core.js";
const PREVIOUS_PAD_AT_START = 0;
export function levelStart(env, input, previousPad = PREVIOUS_PAD_AT_START) {
    const start = levelStartWorld(input, { mapsDoc: env.mapsDoc, classOfBlock: env.classOfBlock }, env.start, (item) => weaponOfItem(item, env.W));
    const notes = [...start.notes];
    const state = tickStart(env, start.world, start.hidden, previousPad, notes, null, start.earlierFloors);
    state.player.lastFootstepPhase = null;
    for (const ev of start.events)
        if (ev.type === "Audio.Music")
            request(state, ev.id);
    let music = [];
    if (input.kind === "new_game" || input.kind === "password") {
        music = [...state.events];
        state.events.length = 0;
    }
    firstPicture(state, notes);
    let creation = [];
    if (input.kind === "new_game" || input.kind === "password") {
        creation = [...state.events];
        state.events.length = 0;
    }
    return { state, events: [...state.events], music, creation, notes };
}
export function levelStartState(env, input, previousPad = PREVIOUS_PAD_AT_START) {
    return levelStart(env, input, previousPad).state;
}
