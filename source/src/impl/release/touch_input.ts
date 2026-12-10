import type { AppConstants } from "./constants.js";
import type { Action } from "./input.js";
import type { ModernAction } from "./modern_input.js";
import { controlAt, dpadDirections, hit, layout } from "./touch.js";
import type { Control, ControlId, StageRect, TouchPoint } from "./touch.js";
export type HudRegionHit = {
    kind: "slot";
    slot: 1 | 2 | 3 | 4 | 5;
} | {
    kind: "map";
} | {
    kind: "idcard";
};
export interface TouchStage {
    w: number;
    h: number;
    modern: boolean;
    fullscreen: boolean;
    cards: StageRect | null;
    hudAt: ((x: number, y: number) => HudRegionHit | null) | null;
}
export interface TouchSink {
    held(actions: Set<Action>): void;
    modern(action: ModernAction, down: boolean): void;
    modernTap(action: ModernAction): void;
    turn(counts: number): void;
    menu(): void;
    fullscreen(pointerId: number): void;
    began(pointerId: number): void;
}
const STICK_ROW: Readonly<Partial<Record<Action, ModernAction>>> = { up: "forward", down: "back", left: "strafeLeft", right: "strafeRight" };
const HELD_ROW: Readonly<Partial<Record<ControlId, ModernAction>>> = { fire: "fire", jump: "jump", crouch: "crouch" };
const SLOT_ROW: readonly ModernAction[] = ["slot1", "slot2", "slot3", "slot4", "slot5"];
type Role = {
    kind: "original";
} | {
    kind: "control";
} | {
    kind: "turn";
    x: number;
} | {
    kind: "done";
};
export class TouchInput {
    private stage: TouchStage = { w: 0, h: 0, modern: false, fullscreen: false, cards: null, hudAt: null };
    private controlsNow: Control[] = [];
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
        const flipped = s.modern !== this.stage.modern;
        this.stage = s;
        this.controlsNow = layout(s.w, s.h, this.c, { modern: s.modern, fullscreen: s.fullscreen, cards: s.cards });
        if (flipped)
            for (const v of this.points.values())
                v.role = { kind: "done" };
        this.update();
    }
    down(id: number, x: number, y: number): void {
        const cleared = this.cleared;
        this.out.began(id);
        const p = { x, y };
        const k = controlAt(p, this.controlsNow);
        let role: Role;
        if (k?.id === "fullscreen") {
            this.out.fullscreen(id);
            role = { kind: "done" };
        }
        else if (!this.stage.modern)
            role = { kind: "original" };
        else if (k !== null) {
            if (k.id === "next")
                this.out.modernTap("nextItem");
            role = { kind: "control" };
        }
        else {
            const hud = this.stage.hudAt?.(x, y) ?? null;
            if (hud === null)
                role = { kind: "turn", x };
            else {
                if (hud.kind === "slot")
                    this.out.modernTap(SLOT_ROW[hud.slot - 1]!);
                else if (hud.kind === "map")
                    this.out.modernTap("pause");
                else
                    this.out.menu();
                role = { kind: "done" };
            }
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
            if (dx !== 0 && this.stage.w > 0 && this.stage.modern)
                this.out.turn((dx / this.stage.w) * this.c.touch.turnCountsPerWidth);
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
        const pressed = new Set<ControlId>();
        const orig: TouchPoint[] = [];
        for (const v of this.points.values())
            if (v.role.kind === "original")
                orig.push(v.p);
        const h = hit(orig, this.controlsNow, this.c);
        for (const id of h.pressed)
            pressed.add(id);
        const modern = new Set<ModernAction>();
        for (const v of this.points.values()) {
            if (v.role.kind !== "control")
                continue;
            const k = controlAt(v.p, this.controlsNow);
            if (k === null)
                continue;
            if (k.id === "stick") {
                const dirs = dpadDirections(v.p.x - k.cx, v.p.y - k.cy, k.r, this.c.touch.dpadDeadzone);
                if (dirs.length === 0)
                    continue;
                for (const d of dirs) {
                    const row = STICK_ROW[d];
                    if (row)
                        modern.add(row);
                }
            }
            else {
                const row = HELD_ROW[k.id];
                if (row)
                    modern.add(row);
                else if (k.id !== "next")
                    continue;
            }
            pressed.add(k.id);
        }
        this.pressedNow = pressed;
        for (const a of this.heldModern)
            if (!modern.has(a))
                this.out.modern(a, false);
        for (const a of modern)
            if (!this.heldModern.has(a))
                this.out.modern(a, true);
        this.heldModern = modern;
        this.out.held(h.actions);
    }
}
