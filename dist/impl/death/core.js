export function carriedOf(inventory, round, C) {
    if (C["HANDOVER.CARRY"] === 0)
        return [];
    const out = [];
    for (const s of inventory) {
        if (s.item === 0)
            continue;
        out.push({ item: s.item, rounds: Math.floor(s.amount / round) });
    }
    return out;
}
export function markerCell(blocks, side, cell, C) {
    for (const [dx, dy] of C["MARKER.ORDER"]) {
        const x = cell.x + dx;
        const y = cell.y + dy;
        if (x < 0 || y < 0 || x >= side || y >= side)
            continue;
        const i = y * side + x;
        if (blocks[i] === 0)
            return i;
    }
    return null;
}
export function restartCell(blocks, classOf, C) {
    const i = blocks.findIndex((b) => classOf(b) === C["RESTART.START_CLASS"]);
    return i < 0 ? C["RESTART.NO_START_CELL"] : i;
}
export function restartItems(input, C) {
    const items = new Array(input.slotCount).fill(0);
    const amounts = new Array(input.slotCount).fill(0);
    const passiveSlot = new Map();
    const add = (item, amount) => {
        const rec = input.itemOf(item);
        if (!rec)
            throw new Error(`restart: item ${item} is not in items.json`);
        const capAmount = rec.cap * input.round;
        let slot = items.indexOf(item);
        if (slot >= 0) {
            amounts[slot] = Math.min(amounts[slot] + amount, capAmount);
        }
        else {
            slot = items.indexOf(0);
            if (slot < 0)
                return;
            items[slot] = item;
            amounts[slot] = amount;
            if (input.isPassive(item) && !passiveSlot.has(item))
                passiveSlot.set(item, slot);
        }
    };
    for (const c of input.carried) {
        const rec = input.itemOf(c.item);
        if (!rec)
            throw new Error(`restart: carried item ${c.item} is not in items.json`);
        add(c.item, c.rounds === 0 ? rec.defaultGrant * input.round : c.rounds * input.round);
    }
    if (!(input.episode === C["RESTART.SKIP_LOADOUT_EPISODE"] && input.floor === C["RESTART.SKIP_LOADOUT_FLOOR"])) {
        for (const l of input.loadout)
            add(l.item, l.amount);
    }
    return { items, amounts, passiveSlot };
}
