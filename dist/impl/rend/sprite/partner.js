import { s16, s32 } from "../arith.js";
import { frameOf } from "./entity.js";
import { octagon } from "./types.js";
export const PARTNER_PREFIX = "REND.PARTNER.";
const PARTNER_INT_IDS = [
    "POSE_DYING", "POSE_PAIN", "POSE_SHOOT", "POSE_PUNCH", "POSE_STAND", "POSE_CROUCH_LOW", "POSE_KNEEL", "POSE_KNEEL_SHOOT",
    "PAIN_KNOCKBACK", "STAND_EYE_MIN", "CROUCH_EYE_MIN", "FIRE_FRAME", "WALK_MIN_FORWARD", "WALK_SCALE_SHIFT", "Z_BASE",
    "LOOK_VECTOR_MAGNITUDE", "FLAGS_STAND", "FLAGS_JUMP", "FLAGS_CROUCH", "JUMP_EYE_MIN",
];
export function partnerConstantsFrom(doc) {
    const file = "rend_sprite.json";
    const list = doc?.constants;
    if (!Array.isArray(list))
        throw new Error(`${file}: no constants array`);
    const m = new Map();
    for (const c of list)
        if (typeof c.id === "string")
            m.set(c.id, c.value);
    const get = (id) => {
        if (!m.has(id))
            throw new Error(`${file}: ${id} (used by 4.14) is missing`);
        return m.get(id);
    };
    const out = {};
    for (const id of PARTNER_INT_IDS) {
        const v = get(PARTNER_PREFIX + id);
        if (typeof v !== "number" || !Number.isInteger(v))
            throw new Error(`${file}: ${PARTNER_PREFIX}${id} is not an integer`);
        out[id] = v;
    }
    for (const id of ["BANK_STAND", "BANK_CROUCH", "POSE_HIDDEN"]) {
        const v = get(PARTNER_PREFIX + id);
        if (typeof v !== "string" || v.length === 0)
            throw new Error(`${file}: ${PARTNER_PREFIX}${id} is not a name`);
        out[id] = v;
    }
    const pf = get(PARTNER_PREFIX + "PUNCH_FRAMES");
    if (!Array.isArray(pf) || pf.length !== 2 || !pf.every((x) => Number.isInteger(x)))
        throw new Error(`${file}: ${PARTNER_PREFIX}PUNCH_FRAMES is not a pair of integers`);
    out["PUNCH_FRAMES"] = Object.freeze([pf[0], pf[1]]);
    const dm = get("REND.SPRITE.ENTITY_DISTANCE_MAX");
    if (typeof dm !== "number" || !Number.isInteger(dm))
        throw new Error(`${file}: REND.SPRITE.ENTITY_DISTANCE_MAX is not an integer`);
    out["ENTITY_DISTANCE_MAX"] = dm;
    return Object.freeze(out);
}
function s8(v) {
    return (v << 24) >> 24;
}
function walkMagnitude(forwardSpeed) {
    const f = s8(forwardSpeed & 0xff);
    return f === -128 ? 128 : Math.abs(f);
}
export function partnerPose(s, C) {
    const e = s.eyeOffset;
    const walking = walkMagnitude(s.forwardSpeed) >= C.WALK_MIN_FORWARD;
    const walkFrame = walking ? -1 : 0;
    const stand = (pose, state, frame) => ({ pose, bank: C.BANK_STAND, bankState: state, frame });
    const crouch = (pose, state) => ({ pose, bank: C.BANK_CROUCH, bankState: state, frame: -1 });
    if ((s.liftTransit === 1 || s.liftTransit === -1) && s.sameRide !== true)
        return { pose: "hidden", bank: null, bankState: null, frame: null };
    if (s.deathCounter !== 0)
        return stand("dying", C.POSE_DYING, s.counterByte & 1);
    if (octagon(s16(s.knockbackX), s16(s.knockbackY)) > C.PAIN_KNOCKBACK)
        return stand("pain", C.POSE_PAIN, walkFrame);
    if (e >= C.STAND_EYE_MIN) {
        if (!s.weaponIsFists && s.fireFrame === C.FIRE_FRAME)
            return stand("shoot", C.POSE_SHOOT, walkFrame);
        if (s.weaponIsFists && s.fireFrame >= C.PUNCH_FRAMES[0] && s.fireFrame <= C.PUNCH_FRAMES[1])
            return stand("punch", C.POSE_PUNCH, walkFrame);
        return stand("stand", C.POSE_STAND, walkFrame);
    }
    if (e >= C.CROUCH_EYE_MIN)
        return crouch("crouch_low", C.POSE_CROUCH_LOW);
    if (s.fireFrame !== C.FIRE_FRAME)
        return crouch("kneel", C.POSE_KNEEL);
    return crouch("kneel_shoot", C.POSE_KNEEL_SHOOT);
}
export function partnerHeight(eyeOffset, hp, C) {
    const e = eyeOffset;
    const t = e >= 0 ? e >> 1 : e === -1 ? -1 : e >> 3;
    return s8(t - s16(hp) - C.Z_BASE);
}
export function partnerFlags(eyeOffset, C) {
    if (eyeOffset > C.JUMP_EYE_MIN)
        return C.FLAGS_JUMP;
    return eyeOffset >= -1 ? C.FLAGS_STAND : C.FLAGS_CROUCH;
}
export function partnerRecord(s, C, trig) {
    const p = partnerPose(s, C);
    const n = trig.sin256.length;
    const a = ((s.angle % n) + n) % n;
    const lx = trig.sin256[a];
    const ly = trig.neg_cos256[a];
    const scaled = p.pose === "pain" || p.pose === "shoot" || p.pose === "punch" || p.pose === "stand";
    const m = walkMagnitude(s.forwardSpeed);
    const walking = scaled && m >= C.WALK_MIN_FORWARD;
    const vx = walking ? s32(m * lx) >> C.WALK_SCALE_SHIFT : lx;
    const vy = walking ? s32(m * ly) >> C.WALK_SCALE_SHIFT : ly;
    return {
        ...p,
        x: s16(s.x),
        y: s16(s.y),
        vx,
        vy,
        z: partnerHeight(s.eyeOffset, s.height, C),
        flags: partnerFlags(s.eyeOffset, C),
        frameOverride: p.frame,
        speed: walking ? octagon(vx, vy) : 0,
    };
}
export function partnerWalk(acc, record, K, animLut, SC) {
    if (record.frameOverride === null)
        return { frame: 0, anim: acc };
    return frameOf(K, record.frameOverride, record.speed, acc, animLut, SC);
}
export function partnerVisible(viewerFloor, partnerFloor, octDistFromCamera, C) {
    return viewerFloor === partnerFloor && octDistFromCamera <= C.ENTITY_DISTANCE_MAX;
}
