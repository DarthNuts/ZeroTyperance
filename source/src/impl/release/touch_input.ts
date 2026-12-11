import type { AppConstants } from "./constants.js";
import type { Action } from "./input.js";
import type { ModernAction } from "./modern_input.js";
import { controlAt, dpadDirections, layout } from "./touch.js";
import type { Control, ControlId, StageRect, TouchPoint } from "./touch.js";
export type HudRegionHit = {
    kind: "slot";
    slot: 1 | 2 | 3 | 4 | 5;
} | {
    kind: "map";
} | {
    kind: "idcard";
};
export interface TouchPrefs {
    layout: "actions" | "abc";
    stick: "turn" | "strafe";
    area: "off" | "strafe" | "turn";
}
export const TOUCH_PREFS_DEFAULT: TouchPrefs = { layout: "actions", stick: "turn", area: "off" };
export interface TouchStage {
    w: number;
    h: number;
    prefs: TouchPrefs;
    level: boolean;
    modern: boolean;
    fullscreen: boolean;
    cards: StageRect | null;
    hudAt: ((x: number, y: number) => HudRegionHit | null) | null;
    rule037?: boolean;
}
export interface TouchSink {
    held(actions: Set<Action>): void;
    modern(action: ModernAction, down: boolean): void;
    modernTap(action: ModernAction): void;
    turn(counts: number): void;
    originalTurn(dx: number): void;
    menu(): void;
    fullscreen(pointerId: number): void;
    began(pointerId: number): void;
}
type Dir = "up" | "down" | "left" | "right";
const SLOT_ROW: readonly ModernAction[] = ["slot1", "slot2", "slot3", "slot4", "slot5"];
const DIAMOND: Readonly<Partial<Record<ControlId, {
    row: ModernAction;
    original: Action;
}>>> = {
    fire: { row: "fire", original: "b" }, jump: { row: "jump", original: "a_up" }, crouch: { row: "crouch", original: "a_down" },
};
const PAD_PLAIN: Readonly<Record<Dir, ModernAction>> = { up: "forward", down: "back", left: "turnLeft", right: "turnRight" };
const PAD_WITH_A: Readonly<Record<Dir, ModernAction>> = { up: "jump", down: "crouch", left: "strafeLeft", right: "strafeRight" };
type Role = {
    kind: "control";
} | {
    kind: "start";
} | {
    kind: "strafe";
    x0: number;
} | {
    kind: "turn";
    x: number;
} | {
    kind: "done";
};
export class TouchInput {
    private stage: TouchStage = { w: 0, h: 0, prefs: TOUCH_PREFS_DEFAULT, level: false, modern: false, fullscreen: false, cards: null, hudAt: null };
    private controlsNow: Control[] = [];
    private actionsNow = true;
    private readonly points = new Map<number, {
        p: TouchPoint;
        role: Role;
    }>();
    private heldModern = new Set<ModernAction>();
    private pressedNow = new Set<ControlId>();
    private cleared = 0;
    constructor(private readonly c: AppConstants, private readonly out: TouchSink) { }
    get controls(): readonly Control[] { return this.controlsNow; }
    get pressed(): ReadonlySet<ControlId> { return this.pressedNow; }
    setStage(s: TouchStage): void {
        const actions = s.rule037 ? s.modern : s.prefs.layout === "actions";
        const flipped = actions !== this.actionsNow;
        this.stage = s;
        this.actionsNow = actions;
        this.controlsNow = layout(s.w, s.h, this.c, { actions, startMenu: actions && !s.level && !s.rule037, fullscreen: s.fullscreen, cards: s.cards });
        if (flipped)
            for (const v of this.points.values())
                v.role = { kind: "done" };
        this.update();
    }
    down(id: number, x: number, y: number): void {
        const cleared = this.cleared;
        this.out.began(id);
        const p = { x, y };
        const st = this.stage;
        const k = controlAt(p, this.controlsNow);
        let role: Role;
        if (k?.id === "fullscreen") {
            this.out.fullscreen(id);
            role = { kind: "done" };
        }
        else if (k !== null) {
            if (st.modern && (k.id === "next" || k.id === "c"))
                this.out.modernTap("nextItem");
            else if (st.modern && k.id === "start")
                this.out.modernTap("pause");
            role = { kind: "control" };
        }
        else {
            const hud = this.actionsNow && st.level ? st.hudAt?.(x, y) ?? null : null;
            if (hud !== null && hud.kind === "idcard") {
                this.out.menu();
                role = { kind: "done" };
            }
            else if (hud !== null && hud.kind === "map") {
                if (st.modern) {
                    this.out.modernTap("pause");
                    role = { kind: "done" };
                }
                else
                    role = { kind: "start" };
            }
            else if (hud !== null && st.modern) {
                this.out.modernTap(SLOT_ROW[hud.slot - 1]!);
                role = { kind: "done" };
            }
            else if (st.level && st.prefs.area === "strafe")
                role = { kind: "strafe", x0: x };
            else if (st.level && st.prefs.area === "turn")
                role = { kind: "turn", x };
            else
                role = this.actionsNow ? { kind: "done" } : { kind: "control" };
        }
        if (cleared !== this.cleared)
            return;
        this.points.set(id, { p, role });
        this.update();
    }
    move(id: number, x: number, y: number): void {
        const v = this.points.get(id);
        if (!v)
            return;
        v.p = { x, y };
        if (v.role.kind === "turn") {
            const dx = x - v.role.x;
            v.role.x = x;
            if (dx === 0 || this.stage.w <= 0 || !this.stage.level)
                return;
            if (this.stage.modern)
                this.out.turn((dx / this.stage.w) * this.c.touch.turnCountsPerWidth);
            else
                this.out.originalTurn(dx);
            return;
        }
        this.update();
    }
    up(id: number): void {
        if (this.points.delete(id))
            this.update();
    }
    clear(): void {
        this.cleared++;
        this.points.clear();
        this.update();
    }
    private update(): void {
        const st = this.stage;
        const pressed = new Set<ControlId>();
        const dirs = new Set<Dir>();
        for (const v of this.points.values()) {
            if (v.role.kind !== "control")
                continue;
            const k = controlAt(v.p, this.controlsNow);
            if (k === null || k.id === "fullscreen")
                continue;
            if (k.id === "stick" || k.id === "dpad") {
                const d = dpadDirections(v.p.x - k.cx, v.p.y - k.cy, k.r, this.c.touch.dpadDeadzone);
                if (d.length === 0)
                    continue;
                for (const a of d)
                    dirs.add(a as Dir);
            }
            pressed.add(k.id);
        }
        let areaLeft = false, areaRight = false;
        const dead = this.c.touch.areaDeadzone * Math.min(st.w, st.h);
        let startHeld = false;
        for (const v of this.points.values()) {
            if (v.role.kind === "start")
                startHeld = true;
            if (v.role.kind !== "strafe" || !st.level)
                continue;
            const dx = v.p.x - v.role.x0;
            if (dx < -dead)
                areaLeft = true;
            else if (dx > dead)
                areaRight = true;
        }
        const modern = new Set<ModernAction>();
        const orig = new Set<Action>();
        const has = (id: ControlId): boolean => pressed.has(id);
        if (st.modern) {
            if (has("stick")) {
                if (dirs.has("up"))
                    modern.add("forward");
                if (dirs.has("down"))
                    modern.add("back");
                const turn = st.prefs.stick === "turn";
                if (dirs.has("left"))
                    modern.add(turn ? "turnLeft" : "strafeLeft");
                if (dirs.has("right"))
                    modern.add(turn ? "turnRight" : "strafeRight");
            }
            for (const id of ["fire", "jump", "crouch"] as const)
                if (has(id))
                    modern.add(DIAMOND[id]!.row);
            if (has("dpad"))
                for (const d of dirs)
                    modern.add((has("a") ? PAD_WITH_A : PAD_PLAIN)[d]);
            if (has("b"))
                modern.add("fire");
            if (has("menu"))
                orig.add("menu");
            if (areaLeft)
                modern.add("strafeLeft");
            if (areaRight)
                modern.add("strafeRight");
        }
        else {
            if (has("dpad"))
                for (const d of dirs)
                    orig.add(d);
            for (const id of ["a", "b", "c", "start", "menu"] as const)
                if (has(id))
                    orig.add(id);
            for (const id of ["fire", "jump", "crouch"] as const)
                if (has(id))
                    orig.add(DIAMOND[id]!.original);
            if (has("next"))
                orig.add("c");
            if (has("stick")) {
                const side: Dir | null = dirs.has("left") ? "left" : dirs.has("right") ? "right" : null;
                if (st.prefs.stick === "strafe" && st.level && side !== null) {
                    orig.add(side === "left" ? "a_left" : "a_right");
                }
                else {
                    if (dirs.has("up"))
                        orig.add("up");
                    if (dirs.has("down"))
                        orig.add("down");
                    if (side !== null)
                        orig.add(side);
                }
            }
            if (startHeld)
                orig.add("start");
            if (areaLeft)
                orig.add("a_left");
            if (areaRight)
                orig.add("a_right");
        }
        this.pressedNow = pressed;
        for (const a of this.heldModern)
            if (!modern.has(a))
                this.out.modern(a, false);
        for (const a of modern)
            if (!this.heldModern.has(a))
                this.out.modern(a, true);
        this.heldModern = modern;
        this.out.held(orig);
    }
}
