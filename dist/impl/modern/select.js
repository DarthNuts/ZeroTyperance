import { weaponOfItem } from "../weapon/core.js";
import { soundOfRequest } from "../weapon/constants.js";
export function modernWeaponPad(i) {
    return { up: i.move > 0, down: i.move < 0, left: i.strafe < 0, right: i.strafe > 0, a: false, b: i.fire !== 0, c: false };
}
export function weaponSelect(w, select, mode, C) {
    if (select === "none")
        return null;
    if (select === "next" || select === "prev") {
        const pressTurnsShift = C.RING_RIGHT === 0;
        if ((select === "next") === pressTurnsShift)
            w.ring.push(w.ring.shift());
        else
            w.ring.unshift(w.ring.pop());
    }
    else {
        if (mode !== "slots")
            return null;
        const s = select - 1;
        const slot = w.inventory[s];
        if (s < 0 || s >= C.RING_SIZE || slot === undefined || slot.item === 0 || w.ring[0] === s)
            return null;
        for (let i = 0; i < C.RING_SIZE; i++)
            w.ring[i] = (s + i) % C.RING_SIZE;
    }
    w.pending = weaponOfItem(w.inventory[w.ring[0]].item, C);
    const sound = soundOfRequest(C.REQ_SWITCH, C);
    return { request: sound.request, event: sound.event, id: sound.id, value: sound.value };
}
