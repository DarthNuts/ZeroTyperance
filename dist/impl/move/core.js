import { bobAndFootstep, crouchCountdown, padTargets, speeds, turnAndAngle, verticalStep } from "./step.js";
import { displace } from "./collide.js";
import { furniturePush } from "./furniture.js";
import { stairHold } from "./stair.js";
import { modernTargets, modernTurnAndAngle } from "../modern/move.js";
export function moveStart(x, y, character, C) {
    if (!Number.isInteger(character) || character < 0 || character >= C.WALK.FORWARD.length)
        throw new Error(`character slot ${character} is not 0 .. ${C.WALK.FORWARD.length - 1}`);
    return {
        x, y, angle: 0,
        forward: 0, side: 0,
        eyeOffset: 0, jumpTimer: 0, zVel: 0,
        bobAcc: 0, knockbackX: 0, knockbackY: 0,
        character,
        turnVel: 0, prevA: false, prevUp: false, crouchCountdown: 0, lastFootstepPhase: null,
    };
}
export function isStepTick(tick, C) {
    return tick >= C.FIRST_STEP_TICK;
}
export function moveStep(state, pad, floor, view, C, dead = false, modern = null) {
    let targets;
    if (dead) {
        targets = { turn: 0, forward: 0, side: 0 };
        state.zVel = C.EXIT.Z_VEL;
        state.crouchCountdown = C.EXIT.CROUCH_TICKS;
        state.prevA = pad.a;
        state.prevUp = pad.up;
    }
    else if (modern !== null) {
        targets = modernTargets(state, modern, C);
    }
    else {
        targets = padTargets(state, pad, C);
    }
    crouchCountdown(state, C);
    const jumped = verticalStep(state, targets, C);
    const onGround = state.eyeOffset <= 0;
    let angleDelta = null;
    if (modern !== null && !dead)
        angleDelta = modernTurnAndAngle(state, targets, onGround, modern, C);
    else
        turnAndAngle(state, targets, onGround, C);
    speeds(state, targets, onGround, C);
    void jumped;
    displace(state, floor, view, C);
    stairHold(state, floor, C);
    furniturePush(state, floor, C);
    const result = bobAndFootstep(state, C);
    return angleDelta === null ? result : { ...result, angleDelta };
}
