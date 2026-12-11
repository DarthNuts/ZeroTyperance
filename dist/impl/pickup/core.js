import { cheatRules } from "../tick/cheats.js";
export const PICKUP_TEXT = Object.freeze({
    ROUND: 256,
    CLEARED_BLOCK: 0,
    HP_MIN: 0,
});
export function messageStart() {
    return { queue: [], displayCounter: 0, announcing: null, voiceEntry: 0 };
}
export function endAnnouncement(ms) {
    ms.announcing = null;
    ms.voiceEntry = 0;
}
export function queueMessage(ms, text, P) {
    if (ms.queue.length >= P.QUEUE_SIZE)
        return;
    ms.queue.push(text);
}
export function floorMessageStep(ms, voiceTimer, voiceOn, P, emit) {
    let timer = voiceTimer;
    if (ms.announcing !== null && timer < 0) {
        const next = ms.voiceEntry + 1;
        const entry = ms.announcing.voice[next];
        if (entry === undefined) {
            ms.announcing = null;
            ms.voiceEntry = 0;
        }
        else {
            ms.voiceEntry = next;
            timer = entry[0];
            emit({ type: "Audio.Request", request: entry[1] });
        }
    }
    if (ms.displayCounter === 0 && ms.queue.length > 0) {
        const text = ms.queue.shift();
        ms.displayCounter = P.DISPLAY.RELOAD;
        if (voiceOn && ms.announcing === null) {
            const first = text.voice[0];
            if (first !== undefined) {
                ms.announcing = text;
                ms.voiceEntry = 0;
                timer = first[0];
                emit({ type: "Audio.Request", request: first[1] });
            }
        }
    }
    else {
        ms.displayCounter = Math.max(0, ms.displayCounter - (ms.queue.length + P.DISPLAY.STEP_BASE));
    }
    return timer;
}
const NO_PICKUP = Object.freeze({ cleared: false, refused: false, events: [] });
const REFUSED = Object.freeze({ cleared: false, refused: true, events: [] });
export function pickupAt(cls, p, ms, P, items, rules = null) {
    const isItemClass = items.byClass.has(cls);
    if (!isItemClass && cls !== P.MEDIPACK.CLASS)
        return NO_PICKUP;
    if (cls <= P.CLASS_LOW_LIMIT || cls > P.CLASS_HIGH_LIMIT)
        return NO_PICKUP;
    const events = [];
    if (cls === P.MEDIPACK.CLASS) {
        if (p.hp === P.HP_MAX)
            return REFUSED;
        events.push({ type: "Audio.Request", request: P.MEDIPACK.SOUND });
        queueMessage(ms, { rows: P.MSG.MEDIPACK.TEXT, voice: P.MSG.MEDIPACK.VOICE }, P);
        p.hp += p.character === P.MEDIPACK.CHAR2 ? P.MEDIPACK.HEAL_CHAR2 : P.MEDIPACK.HEAL;
        if (p.hp > P.HP_MAX)
            p.hp = P.HP_MAX;
        if (p.hp < PICKUP_TEXT.HP_MIN)
            p.hp = PICKUP_TEXT.HP_MIN;
        return { cleared: true, refused: false, events };
    }
    const item = items.byClass.get(cls);
    const expectedId = cls - P.CLASS_ITEM_BASE;
    if (item.id !== expectedId && expectedId >= 1 && expectedId <= 12)
        throw new Error(`items.json: class ${cls} names item ${item.id}, the spec's class - ${P.CLASS_ITEM_BASE} gives ${expectedId}`);
    let slot = p.inventory.findIndex((s) => s.item === item.id);
    if (slot >= 0) {
        if (p.inventory[slot].amount === item.cap * PICKUP_TEXT.ROUND)
            return REFUSED;
    }
    else {
        if (p.inventory.filter((s) => s.item !== 0).length >= P.SLOTS)
            return REFUSED;
        slot = p.inventory.findIndex((s) => s.item === 0);
        if (slot < 0)
            return REFUSED;
    }
    const isNew = p.inventory[slot].item === 0;
    p.inventory[slot].item = item.id;
    const light = rules?.light ?? null;
    const full = cheatRules().c2;
    if (light !== null && item.id === light.ITEM)
        p.inventory[slot].amount = full ? light.CAP : Math.min(p.inventory[slot].amount + light.GRANT, light.CAP);
    else {
        const sum = p.inventory[slot].amount + item.defaultGrant * PICKUP_TEXT.ROUND;
        const capAmount = item.cap * PICKUP_TEXT.ROUND;
        p.inventory[slot].amount = full ? capAmount : !isNew && P.ADD.CLAMP_TO_CAP !== 0 ? Math.min(sum, capAmount) : sum;
    }
    if (isNew && p.passive !== undefined && rules !== null) {
        const pname = rules.passiveNameOf(item.id);
        if (pname !== null && pname in p.passive)
            p.passive[pname] = slot;
    }
    events.push({ type: "Audio.Request", request: P.ITEM_SOUND });
    queueMessage(ms, itemMessage(item.id, P, items), P);
    return { cleared: true, refused: false, events };
}
export function itemMessage(itemId, P, items) {
    const item = items.byId.get(itemId);
    if (item === undefined)
        throw new Error(`items.json: no item ${itemId}`);
    const stored = items.messages?.get(itemId);
    if (stored !== undefined)
        return { rows: stored, voice: item.voice };
    if (itemId === P.LOOT_ITEM)
        return { rows: P.MSG.HANDGUN.TEXT, voice: item.voice };
    throw new Error(`item ${itemId} (${item.name}): no stored pickup message (strings/pickup_messages.json was not loaded; ZT-WORLD-PICKUP 4.2 step 5)`);
}
export function ammoLowMessage(P) {
    return { rows: P.MSG.AMMO_LOW.TEXT, voice: P.MSG.AMMO_LOW.VOICE };
}
export function healthMessage(index, P) {
    const m = index === 0 ? P.MSG.HEALTH_LOW : P.MSG.HEALTH_CRITICAL;
    return { rows: m.TEXT, voice: m.VOICE };
}
