export function kindOfClass(cls, C) {
    if (C.COLLISION.SOLID_CLASSES.includes(cls))
        return "solid";
    const d = C.COLLISION.DIAGONALS.find((e) => e.class === cls);
    return d ? d.blocked : "open";
}
export function floorKindsOf(classes, C) {
    const width = C.MAP.WIDTH;
    if (classes.length !== width * width)
        throw new Error(`floor: ${classes.length} cells, the step needs a ${width} x ${width} floor`);
    const kinds = classes.map((cls) => kindOfClass(cls, C));
    const n = kinds.length;
    return Object.freeze({
        width,
        kinds: Object.freeze(kinds),
        kindAt(index) {
            return index < 0 || index >= n ? "open" : kinds[index];
        },
        classes: Object.freeze([...classes]),
        classAt(index) {
            return index < 0 || index >= n ? -1 : classes[index];
        },
    });
}
