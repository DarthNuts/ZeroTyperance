import { LcgRng } from "../../../rng.js";
import { PAD_BIT } from "../../tick/constants.js";
import { RealCore } from "../../net/real_core.js";
import { NewGameSession } from "./newgame.js";
import { saveCore } from "./state.js";
export const COOP_START_TICKS = 20000;
export function standingMusic(sounds) {
    let music = [];
    let pendingVar = null;
    for (const s of sounds) {
        const e = s;
        if (e.type === "Audio.PlayMusic" && e.opcode === 5)
            pendingVar = s;
        else if (e.type === "Audio.PlayMusic" && e.opcode === 16) {
            if (pendingVar !== null)
                music = [pendingVar, s];
            pendingVar = null;
        }
        else if (e.type === "Audio.StopTrack" || e.type === "Audio.Stop") {
            music = [s];
            pendingVar = null;
        }
    }
    return music;
}
export function startSessionFor(k, start, seed, character) {
    const rng = new LcgRng(seed >>> 0, k.tickKit.lcg);
    const session = new NewGameSession(k.tickKit, k.charselAssets, k.charselC, rng, start);
    const sounds = [];
    const sink = { emit: (e) => { sounds.push(e); } };
    let blank = 0;
    for (let i = 0; i < COOP_START_TICKS && session.stage !== "play"; i++) {
        let pad = 0;
        if (session.stage === "select") {
            const press = (i & 1) === 1;
            if (session.charsel.cursor !== character)
                pad = press ? 1 << PAD_BIT.UP : 0;
            else
                pad = press ? 1 << PAD_BIT.START : 0;
        }
        sounds.push(...session.tick(pad, sink, blank++).sounds);
    }
    if (session.stage !== "play")
        return null;
    return { session, rng, blank, music: standingMusic(sounds) };
}
export function coopStartCore(k, start, seed, characters, offsetX, rules) {
    const sk = { tickKit: k.tickKit, charselAssets: k.charselAssets, charselC: k.charselC };
    const a = startSessionFor(k, start, seed, characters[0]);
    if (a === null)
        return null;
    let seat1Start;
    if (characters[1] !== characters[0]) {
        const b = startSessionFor(k, start, seed, characters[1]);
        if (b === null)
            return null;
        seat1Start = saveCore(b, sk);
    }
    return new RealCore(sk, saveCore(a, sk), { offsetX, ...(seat1Start !== undefined ? { seat1Start } : {}), ...(rules !== undefined ? { rules } : {}), startMusic: a.music });
}
