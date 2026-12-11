import { FLAG_LIFT, FLAG_RAMP, FLAG_STAIR } from "./mesh.js";
export const GL_DRAW_STATE = Object.freeze({
    passes: Object.freeze([
        Object.freeze({ extent: "all", depthFunc: "LEQUAL", depthWrite: true, colour: false }),
        Object.freeze({ extent: "all", depthFunc: "EQUAL", depthWrite: false, colour: true }),
    ]),
    stairFill: "word",
    stripDepthFunc: "LEQUAL",
});
export const GL_DRAW_STATE_D27 = Object.freeze({
    passes: Object.freeze([Object.freeze({ extent: "fill", depthFunc: "LEQUAL", depthWrite: true, colour: true })]),
    stairFill: "always",
    stripDepthFunc: "LEQUAL",
});
export function glDrawState(params) {
    return params.stairOwner === false ? GL_DRAW_STATE_D27 : GL_DRAW_STATE;
}
export function quadFullHeight(pass, flags) {
    return pass.extent === "all" || (flags & (FLAG_RAMP | FLAG_STAIR)) !== 0;
}
export function outsideRows(state, flags) {
    const lift = (flags & FLAG_LIFT) !== 0;
    const ramp = (flags & FLAG_RAMP) !== 0;
    const stair = (flags & FLAG_STAIR) !== 0;
    if (stair && !lift && (state.stairFill === "always" || ramp))
        return "fill";
    if (ramp && !lift)
        return "rampRule";
    return "discard";
}
export function outsideRowsGlsl() {
    return `    if (stair && !lift && (uStairWord < 0.5 || ramp)) { outColor = vec4(uFill, 1.0); return; } // 4.4a draft 28: a stair face's fill (with a ramp word; gl_state.ts outsideRows)
    if (ramp && !lift) { outColor = vec4(ownRows(0) ? uFill : bg(), 1.0); return; } // 4.4a: the ramp rule (a negative case's stairs); 4.4b: no fill on a lift-class face
    discard;`;
}
export function quadExtentGlsl(fullHeight) {
    return `float z = (uStrip == 1 || uFull > 0.5 || ramp || stairF) ? (aEZ.y > 0.5 ? ${fullHeight}.0 : -${fullHeight}.0) : (aEZ.y > 0.5 ? uCell : 0.0);`;
}
