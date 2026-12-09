import { listDevices, pickDevice, type PadDeviceChoice } from "./pad_device.js";
export const TEST_ONLY_PAD: {
    firstEntry334: boolean;
} = { firstEntry334: false };
export interface GamepadLike {
    readonly id?: string;
    readonly mapping?: string;
    readonly buttons: ReadonlyArray<{
        readonly pressed: boolean;
        readonly value?: number;
    }>;
    readonly axes: readonly number[];
}
export interface PadSink {
    setPad(buttons: readonly boolean[], axes: readonly number[]): void;
    releaseAll(): void;
}
export interface PadPoll {
    read(): {
        readonly slot: number;
        readonly buttons: boolean[];
        readonly axes: readonly number[];
        readonly values: number[];
    } | null;
    readonly focused: boolean;
}
export function padPoll(src: {
    getGamepads(): ArrayLike<GamepadLike | null | undefined>;
    hasFocus(): boolean;
    device?(): PadDeviceChoice;
}, sink: PadSink): PadPoll {
    let focused = true;
    return {
        read() {
            if (!src.hasFocus()) {
                if (focused) {
                    focused = false;
                    sink.releaseAll();
                }
                return null;
            }
            focused = true;
            const all = Array.from(src.getGamepads());
            const gp = TEST_ONLY_PAD.firstEntry334 ? all.find((p) => p !== null && p !== undefined) : pickDevice(listDevices(all), src.device?.() ?? "auto")?.dev;
            if (!gp)
                return null;
            return { slot: all.indexOf(gp), buttons: gp.buttons.map((b) => b.pressed), axes: gp.axes, values: gp.buttons.map((b) => (typeof b.value === "number" ? b.value : b.pressed ? 1 : 0)) };
        },
        get focused() { return focused; },
    };
}
