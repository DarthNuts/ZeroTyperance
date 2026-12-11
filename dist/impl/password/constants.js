const INT_IDS = [
    "GRID.ROWS", "GRID.COLS", "CURSOR.START_COL", "CURSOR.START_ROW", "BUFFER.LEN", "BUFFER.BLANK",
    "REPEAT.FIRST_HELD", "REPEAT.NEXT_HELD", "SOUND.MOVE", "SOUND.EDIT", "ERROR.FRAMES",
    "PAD.UP", "PAD.DOWN", "PAD.LEFT", "PAD.RIGHT", "PAD.SELECT_MASK",
    "SPRITE.X0", "SPRITE.Y0", "SPRITE.COUNT", "SPRITE.LAG_FRAMES",
    "FONT.TILE_SLOT", "FONT.FLAGS", "CORNER.TILE_SLOT", "PALETTE.LINE",
    "TEXT.HEADER_ADDR", "TEXT.GRID_ADDR", "TEXT.BUFFER_ADDR", "TEXT.CENTRE_CELLS", "OPTIONS.CURSOR_ITEM",
    "LAYOUT.PLANE_A", "LAYOUT.PLANE_B", "LAYOUT.ROW_BYTES", "LAYOUT.SPRITE_TABLE",
    "REBUILD.ENTRY_FRAMES", "REBUILD.RETURN_FRAMES",
];
const INT_LIST_IDS = { "ROW8.LEFT_REMAP": 8, "ROW8.RIGHT_REMAP": 8, "SPRITE.BOX": 2, "SPRITE.ATTRS": 4 };
const PAIR_LIST_IDS = { "SPRITE.BUTTON_X": 8 };
const STR_IDS = ["PALETTE.NAME"];
export const PASSWORD_DATA_FORMAT = "zt-spec-data/1";
export const PASSWORD_SPEC = "ZT-UI-PASSWORD";
export const PASSWORD_PREFIX = "PASSWORD.";
export const PASSWORD_ID_COUNT = 41;
function isInt(v) {
    return typeof v === "number" && Number.isInteger(v);
}
function isPair(v) {
    return Array.isArray(v) && v.length === 2 && v.every(isInt);
}
export function passwordConstantsFrom(doc) {
    const d = doc;
    if (!d || typeof d !== "object")
        throw new Error("password.json: not an object");
    if (d.format !== PASSWORD_DATA_FORMAT)
        throw new Error(`password.json: format ${String(d.format)}, expected ${PASSWORD_DATA_FORMAT}`);
    if (d.spec !== PASSWORD_SPEC)
        throw new Error(`password.json: spec ${String(d.spec)}, expected ${PASSWORD_SPEC}`);
    if (!Array.isArray(d.constants))
        throw new Error("password.json: no constants array");
    const values = new Map();
    for (const c of d.constants) {
        if (typeof c.id !== "string" || !c.id.startsWith(PASSWORD_PREFIX))
            throw new Error(`password.json: a constant without a PASSWORD.* id: ${JSON.stringify(c.id)}`);
        if (values.has(c.id))
            throw new Error(`password.json: ${c.id} appears twice`);
        values.set(c.id, c.value);
    }
    const out = {};
    const take = (id, check, what) => {
        const v = values.get(PASSWORD_PREFIX + id);
        if (v === undefined)
            throw new Error(`password.json: ${PASSWORD_PREFIX}${id} (used by the spec) is missing`);
        if (!check(v))
            throw new Error(`password.json: ${PASSWORD_PREFIX}${id} is not ${what}`);
        out[id] = Object.freeze(v);
    };
    for (const id of INT_IDS)
        take(id, isInt, "an integer");
    for (const [id, n] of Object.entries(INT_LIST_IDS))
        take(id, (v) => Array.isArray(v) && v.length === n && v.every(isInt), `a list of ${n} integers`);
    for (const [id, n] of Object.entries(PAIR_LIST_IDS))
        take(id, (v) => Array.isArray(v) && v.length === n && v.every(isPair), `a list of ${n} integer pairs`);
    for (const id of STR_IDS)
        take(id, (v) => typeof v === "string", "a string");
    const known = [...INT_IDS, ...Object.keys(INT_LIST_IDS), ...Object.keys(PAIR_LIST_IDS), ...STR_IDS];
    for (const id of values.keys()) {
        if (!known.includes(id.slice(PASSWORD_PREFIX.length)))
            throw new Error(`password.json: ${id} is not an id this implementation knows; spec and data file disagree`);
    }
    if (known.length !== PASSWORD_ID_COUNT)
        throw new Error(`password.json: this implementation knows ${known.length} ids, the spec says ${PASSWORD_ID_COUNT}`);
    return Object.freeze(out);
}
