import { TEST_ONLY_PW, passwordToSave } from "./password_now.js";
import { Externals, freezeGraph, readGraph, thawGraph, writeGraph } from "../../release/savestate.js";
import { STATE_CLASSES } from "./state_classes.js";
const REBUILT = new Set(["driver", "classAt"]);
const EXTERNALS = new WeakMap();
export function externalsOf(k) {
    const key = k.tickKit;
    const hit = typeof key === "object" && key !== null ? EXTERNALS.get(key) : undefined;
    if (hit !== undefined && hit.a === k.charselAssets && hit.c === k.charselC)
        return hit.e;
    const e = new Externals({ tickKit: k.tickKit, charselAssets: k.charselAssets, charselC: k.charselC }, STATE_CLASSES, REBUILT);
    if (typeof key === "object" && key !== null)
        EXTERNALS.set(key, { a: k.charselAssets, c: k.charselC, e });
    return e;
}
export function canSave(session) {
    return session !== null && session.stage === "play" && session.tas === null && session.run !== null;
}
export function inLevelForPassword(session, pauseOutside = false) {
    return session !== null && (session.stage === "play" || (session.stage === "pause" && !pauseOutside)) && session.tas === null && session.run !== null;
}
export function passwordNowOf(session) {
    if (!inLevelForPassword(session, TEST_ONLY_PW.pauseOutside39))
        return null;
    return { code: passwordToSave(session.run.state, session.floorEntries, session.carriedEntry), episode: session.episode, floor: session.floor };
}
export function saveCore(state, k) {
    return JSON.stringify(writeGraph(state, externalsOf(k)));
}
export function loadCore(text, k) {
    const data = JSON.parse(text);
    const out = readGraph(data, externalsOf(k));
    if (!out || typeof out !== "object" || !out.session || !out.rng || typeof out.blank !== "number")
        throw new Error("not a state of a running level");
    out.session.rebuildAfterLoad();
    return out;
}
export function loadSound(session, engine, play, rule037 = false, later = null) {
    engine.stopAll();
    const music = rule037 ? (session.run?.startMusic ?? []) : session.stateMusic();
    if (music.length > 0)
        play(music, "state load");
    else
        engine.endTick();
    if (music.length > 0 && engine.loaded === false && later !== null && !rule037) {
        void later.ready.then(() => {
            if (engine.loaded !== false && later.still())
                play(music, "state load (the sounds have loaded)");
        }, () => undefined);
    }
}
export function freezeCore(state, k, memo) {
    return freezeGraph(state, externalsOf(k), memo);
}
export function thawCore(g, k, memo) {
    const out = thawGraph(g, externalsOf(k), memo);
    if (!out || typeof out !== "object" || !out.session || !out.rng || typeof out.blank !== "number")
        throw new Error("not a state of a running level");
    out.session.rebuildAfterLoad();
    return out;
}
