function readFields(state) {
    const s = state;
    return {
        player: s.world.player,
        inventory: s.world.inventory,
        team: s.world.team,
        move: s.player,
        weapon: s.weapon,
        hit: s.hit,
        message: s.message,
        sky: s.sky,
        animWalls: s.animWalls,
        floorNumber: s.floorNumber,
        deathCounter: s.hidden.deathCounter,
        deathFlash: s.hidden.deathFlash,
        cameraCell: s.hidden.cameraCell,
        pickupStanding: s.hidden.pickupStanding,
        laneEyePrev: s.hidden.laneEyePrev,
        lift: s.hidden.lift,
        viewDistance: s.hidden.viewDistance,
        beamFirst: s.hidden.beamFirst,
        sniper: s.hidden.sniper,
        lastPicture: s.lastPicture,
        lastPictureAngle: s.lastPictureAngle,
        lastPictureEye: s.lastPictureEye,
        ...(s.partnerAnim !== undefined ? { partnerAnim: s.partnerAnim } : {}),
        sniperSprites: s.sniperSprites,
        scannerBlocks: s.scannerBlocks,
        display: s.display,
        ...(s.modern !== undefined ? { modern: s.modern } : {}),
    };
}
function writeFields(state, f, resident) {
    const s = state;
    s.world.player = f.player;
    s.world.inventory = f.inventory;
    s.world.team = f.team;
    s.player = f.move;
    s.weapon = f.weapon;
    s.hit = f.hit;
    s.message = f.message;
    s.sky = f.sky;
    s.animWalls = f.animWalls;
    s.hidden.deathCounter = f.deathCounter;
    s.hidden.deathFlash = f.deathFlash;
    s.hidden.cameraCell = f.cameraCell;
    s.hidden.pickupStanding = f.pickupStanding;
    s.hidden.laneEyePrev = f.laneEyePrev;
    s.hidden.lift = f.lift;
    s.hidden.viewDistance = f.viewDistance;
    s.hidden.beamFirst = f.beamFirst;
    s.hidden.sniper = f.sniper;
    s.lastPicture = f.lastPicture;
    if (f.lastPictureAngle === undefined)
        delete s.lastPictureAngle;
    else
        s.lastPictureAngle = f.lastPictureAngle;
    if (f.lastPictureEye === undefined)
        delete s.lastPictureEye;
    else
        s.lastPictureEye = f.lastPictureEye;
    if (f.partnerAnim === undefined)
        delete s.partnerAnim;
    else
        s.partnerAnim = f.partnerAnim;
    s.sniperSprites = f.sniperSprites;
    if (f.scannerBlocks === undefined)
        delete s.scannerBlocks;
    else
        s.scannerBlocks = f.scannerBlocks;
    s.display = f.display;
    if (f.modern === undefined)
        delete s.modern;
    else
        s.modern = f.modern;
    resident(f.floorNumber);
    s.floorNumber = f.floorNumber;
    s.world.level.sub_id = f.floorNumber;
    s.world.map.floor = f.floorNumber;
}
export function swapSeat(state, seats, resident) {
    const mine = readFields(state);
    writeFields(state, seats.data, resident);
    seats.data = mine;
    seats.live = seats.live === 0 ? 1 : 0;
}
export function addSecondSeat(state, offsetX, character, rules) {
    const copy = structuredClone(readFields(state));
    if (character !== undefined) {
        const c = readFields(character);
        copy.inventory = structuredClone(c.inventory);
        copy.player.character = structuredClone(c.player.character);
        copy.player.passive = structuredClone(c.player.passive);
        copy.player.weapon = structuredClone(c.player.weapon);
        copy.move = structuredClone(c.move);
        copy.weapon = structuredClone(c.weapon);
        copy.display = structuredClone(c.display);
        copy.team = structuredClone(c.team);
        copy.player.hp = c.player.hp;
    }
    copy.lastPicture = state.lastPicture;
    if (character === undefined)
        copy.display = structuredClone(state.display);
    copy.player.pos.x -= offsetX;
    copy.move.x -= offsetX;
    const p0 = state.world.player;
    p0.pos.x += offsetX;
    state.player.x += offsetX;
    return { live: 0, data: copy, out: [false, false], pause: [false, false], pad1: 0, prev1: 0, sound1: structuredClone(state.sound), offsetX, ...(rules !== undefined ? { rules: { bodyRadius: rules.bodyRadius, ...(rules.exitCountdown !== undefined ? { exitCountdown: rules.exitCountdown } : {}) } } : {}) };
}
