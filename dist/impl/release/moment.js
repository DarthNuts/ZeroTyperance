export const MOMENT_FORMAT = "zt-moment/1";
export const NO_LEVEL_NOTICE = "No level running";
export function momentFileName(place, pageTimeMs) {
    return `zt-moment-e${place.episode}-f${place.floor}-${Math.round(pageTimeMs)}.json`;
}
export const savedNotice = (name) => `Saved ${name}`;
export function buildMoment(p) {
    return { format: MOMENT_FORMAT, page: p.page, settings: p.settings, place: p.place, view: p.view, pictures: p.pictures };
}
export function checkMoment(o) {
    const bad = [];
    const f = o;
    if (!f || typeof f !== "object")
        return ["not an object"];
    for (const k of ["page", "settings", "place", "pictures"])
        if (!f[k] || typeof f[k] !== "object")
            bad.push(`no ${k}`);
    if (!("view" in f))
        bad.push("no view");
    const pic = f.pictures;
    const png = (s) => typeof s === "string" && s.startsWith("data:image/png;base64,");
    if (pic && !png(pic.original))
        bad.push("no Original picture");
    if (pic?.shown === "custom") {
        if (!png(pic.custom))
            bad.push("no Custom picture");
        const v = f.view;
        if (!v || typeof v !== "object")
            bad.push("Custom shown without a view");
        else {
            if (!Array.isArray(v.snapshots) || v.snapshots.length !== 2 || v.snapshots.some((s) => !s || typeof s !== "object"))
                bad.push("the view does not hold two snapshots");
            if (typeof v.alpha !== "number" || !(v.alpha >= 0 && v.alpha <= 1))
                bad.push("the view's alpha is not in 0 .. 1");
        }
    }
    const pl = f.place;
    if (pl && (typeof pl.episode !== "number" || typeof pl.floor !== "number" || !Array.isArray(pl.cell)))
        bad.push("the place has no episode, floor or cell");
    return bad;
}
