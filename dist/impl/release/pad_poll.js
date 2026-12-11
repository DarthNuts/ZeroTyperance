import { listDevices, pickDevice } from "./pad_device.js";
export const TEST_ONLY_PAD = { firstEntry334: false };
export function padPoll(src, sink) {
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
