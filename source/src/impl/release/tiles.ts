import type { AppConstants } from "./constants.js";
import { familyCss, fontFaceCss } from "./fonts.js";
export type Dir = "up" | "down" | "left" | "right";
export interface TilePlace {
    readonly col: number;
    readonly line: number;
    readonly colSpan: number;
    readonly lineSpan: number;
    readonly x0: number;
    readonly x1: number;
    readonly y0: number;
    readonly y1: number;
    readonly x: number;
    readonly y: number;
    readonly hero: boolean;
}
const place = (col: number, line: number, x0: number, y0: number, w: number, h: number, colSpan = 1, lineSpan = 1, hero = false): TilePlace => ({ col, line, colSpan, lineSpan, x0, x1: x0 + w, y0, y1: y0 + h, x: x0 + w / 2, y: y0 + h / 2, hero });
export function isWide(w: number | undefined, h: number | undefined, narrowW: number): boolean {
    if (typeof w !== "number" || typeof h !== "number" || !(w > 0) || !(h > 0))
        return true;
    return w >= narrowW && w > h;
}
export function rootPlaces(n: number, wide: boolean, cols: number): TilePlace[] {
    if (n <= 0)
        return [];
    const lines = Math.max(1, Math.ceil((n - 1) / cols));
    const heroW = cols / 2;
    const out: TilePlace[] = [wide ? place(0, 0, 0, 0, heroW, lines, 1, lines, true) : place(0, 0, 0, 0, cols, 1, cols, 1, true)];
    for (let i = 1; i < n; i++) {
        const c = (i - 1) % cols, l = Math.floor((i - 1) / cols);
        out.push(wide ? place(c + 1, l, heroW + c, l, 1, 1) : place(c, l + 1, c, l + 1, 1, 1));
    }
    return out;
}
export function pagePlaces(n: number, cols: number, breaks: readonly number[] = []): TilePlace[] {
    const out: TilePlace[] = [];
    let c = 0, l = 0;
    for (let i = 0; i < n; i++) {
        if (i > 0 && (c >= cols || breaks.includes(i))) {
            c = 0;
            l++;
        }
        out.push(place(c, l, c, l, 1, 1));
        c++;
    }
    return out;
}
export const TEST_ONLY_WALK: {
    nearest352: boolean;
} = { nearest352: false };
function nearest352(places: readonly TilePlace[], from: number, dir: Dir): number {
    const a = places[from];
    if (!a)
        return -1;
    let best = -1, bestD = Infinity, bestSame = false;
    places.forEach((b, i) => {
        if (i === from)
            return;
        const beyond = dir === "up" ? b.y < a.y0 : dir === "down" ? b.y > a.y1 : dir === "left" ? b.x < a.x0 : b.x > a.x1;
        if (!beyond)
            return;
        const d = (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y);
        const same = dir === "up" || dir === "down" ? b.col === a.col : b.line === a.line;
        if (d < bestD || (d === bestD && same && !bestSame)) {
            best = i;
            bestD = d;
            bestSame = same;
        }
    });
    return best;
}
export function nearest(places: readonly TilePlace[], from: number, dir: Dir): number {
    if (TEST_ONLY_WALK.nearest352)
        return nearest352(places, from, dir);
    const a = places[from];
    if (!a)
        return -1;
    const hero = places.findIndex((p) => p.hero);
    const beside = hero >= 0 && places[hero]!.lineSpan > 1 || (hero >= 0 && places.some((p, i) => i !== hero && p.line === places[hero]!.line));
    const first = places.findIndex((p) => !p.hero);
    if (a.hero) {
        if (beside)
            return dir === "right" ? first : -1;
        return dir === "down" ? first : -1;
    }
    const grid = (i: number): boolean => i !== from && !(beside && i === hero);
    if (dir === "left" || dir === "right") {
        let best = -1;
        places.forEach((b, i) => {
            if (!grid(i) || b.line !== a.line || (dir === "left" ? b.x >= a.x : b.x <= a.x))
                return;
            if (best < 0 || Math.abs(b.x - a.x) < Math.abs(places[best]!.x - a.x))
                best = i;
        });
        if (best < 0 && dir === "left" && beside)
            return hero;
        return best;
    }
    let line: number | null = null;
    places.forEach((b, i) => {
        if (!grid(i) || (dir === "up" ? b.line >= a.line : b.line <= a.line))
            return;
        if (line === null || Math.abs(b.line - a.line) < Math.abs(line - a.line))
            line = b.line;
    });
    if (line === null)
        return -1;
    let best = -1;
    places.forEach((b, i) => {
        if (!grid(i) || b.line !== line)
            return;
        const d = Math.abs(b.x - a.x), bd = best < 0 ? Infinity : Math.abs(places[best]!.x - a.x);
        if (d < bd || (d === bd && b.x < places[best]!.x))
            best = i;
    });
    return best;
}
export function headerMetrics(s: AppConstants["style"]): {
    backH: number;
    lineTop: number;
    gap: number;
} {
    return { backH: s.minTouch, lineTop: s.minTouch + s.headerGap, gap: s.headerGap };
}
const ICON_PATHS: Readonly<Record<string, string>> = {
    play: "M7 4.5v15l12-7.5z",
    help: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM9.4 9.3a2.7 2.7 0 1 1 3.9 2.4c-.8.5-1.3 1-1.3 2.1M12 16.9v.3",
    sliders: "M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1M15 5v4M9 10v4M17 15v4",
    floppy: "M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6",
    key: "M8 16a4 4 0 1 1 0-8a4 4 0 0 1 0 8zM12 12h9M18 12v3M21 12v2",
    people: "M8 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM2.5 19c.4-3.2 2.6-5 5.5-5s5.100 1.8 5.5 5M16.500 11a2.600 2.600 0 1 0 0-5.200M17 14c2.400.2 4.100 1.900 4.500 5",
    layers: "M12 4l9 4.500l-9 4.500l-9-4.500zM3 12.500l9 4.500l9-4.500M3 16.500l9 4.500l9-4.500",
    wand: "M4 20L15 9M17 4v3M15.500 5.500h3M20 10v2M19 11h2M11 4v2M10 5h2M14.500 8l1.500 1.500",
    info: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM12 11v6M12 7.300v.300",
    power: "M12 3v9M7 6.300a8 8 0 1 0 10 0",
    back: "M10 6l-6 6l6 6M4 12h16",
    pad: "M7 8h10a5 5 0 0 1 4.900 6l-.600 3a2.200 2.200 0 0 1-3.900.800L15.500 15h-7l-1.900 2.800a2.200 2.200 0 0 1-3.900-.800l-.600-3A5 5 0 0 1 7 8zM7 11v3M5.500 12.500h3M16 11.500v.200M18 13.300v.200",
    keyboard: "M3 6h18v12H3zM6.500 9.500v.200M10 9.500v.200M13.500 9.500v.200M17 9.500v.200M6.500 12.500v.200M10 12.500v.200M13.500 12.500v.200M17 12.500v.200M8 15.500h8",
    star: "M12 3.500l2.600 5.400l5.900.800l-4.300 4.100l1.100 5.900L12 16.900l-5.300 2.800l1.100-5.900l-4.300-4.100l5.900-.800z",
    picture: "M3 5h18v14H3zM3 16l5-5l4 4l3-3l6 6M15.500 9a1 1 0 1 0 0-.100",
    statusbar: "M3 5h18v14H3zM3 15h18M6 17h4M14 17h4",
    corners: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
    eye: "M2 12c2.600-4.300 6-6.500 10-6.500s7.400 2.200 10 6.500c-2.600 4.300-6 6.500-10 6.500S4.600 16.300 2 12zM12 15a3 3 0 1 0 0-6a3 3 0 0 0 0 6z",
    wave: "M2 12c2-6 4-6 6 0s4 6 6 0s4-6 6 0M20 12l2-3",
    gauge: "M4 17a9 9 0 1 1 16 0M12 15l4-6M12 15.200v.100",
    joystick: "M12 13V6M12 6a2.200 2.200 0 1 0 0-4.400a2.200 2.200 0 0 0 0 4.400zM5 20v-4a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4zM5 20h14",
    speaker: "M4 9.500h3.500L12 5.500v13l-4.500-4H4zM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11",
    reticle: "M12 20a8 8 0 1 0 0-16a8 8 0 0 0 0 16zM12 2v7M12 15v7M2 12h7M15 12h7",
};
export const ICON_NAMES: readonly string[] = Object.keys(ICON_PATHS);
function iconUrl(name: string): string {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'><path d='${ICON_PATHS[name]!}'/></svg>`;
    return `url("data:image/svg+xml,${svg.split("<").join("%3C").split(">").join("%3E").split("#").join("%23")}")`;
}
const ROOT_ICONS: Readonly<Record<string, string>> = {
    "Play": "play", "Resume": "play", "How To": "help", "Settings": "sliders", "Save password": "floppy", "Password": "key", "Co-op": "people",
    "States": "layers", "Cheats": "wand", "About": "info", "Quit": "power",
};
const HUB_ICONS: Readonly<Record<string, string>> = {
    "Gameplay": "joystick", "Input": "pad", "Video": "picture", "Sound": "speaker", "HD Mode HUD": "statusbar",
    "Keyboard": "keyboard", "Gamepad": "pad", "Touch controls": "joystick",
};
const VALUE_ICONS: readonly (readonly [
    RegExp,
    string
])[] = [
    [/resolution|scale|size|aspect|full screen/i, "corners"], [/field of view|view|loot|marker|show|opacity/i, "eye"],
    [/speed|limit|sensitiv|steps|accel|decel|backlog|interval/i, "gauge"], [/smooth|filter|voice|echo/i, "wave"],
    [/renderer|picture|intro|type|hud|map/i, "picture"], [/volume|mute|sound/i, "speaker"], [/key/i, "keyboard"],
    [/pad|device|stick|button|touch/i, "pad"], [/mouse|turn|scheme|control|crouch/i, "joystick"],
];
export function iconOf(where: "root" | "hub" | "value", label: string): string {
    if (where === "root")
        return ROOT_ICONS[label] ?? "star";
    if (where === "hub")
        return HUB_ICONS[label] ?? "star";
    for (const [re, name] of VALUE_ICONS)
        if (re.test(label))
            return name;
    return "star";
}
const TILE_BORDER = 1.5;
const SEL_BORDER = 2;
const HEADER_LINE = 2;
export const DIALOG_GAP = 12;
export function romScreenCss(s: AppConstants["style"]): string {
    const c = s.colours;
    const tile = `font-family:${familyCss(s.fonts.text)};font-size:17px;font-weight:700;text-transform:uppercase;letter-spacing:.03em;color:${c.text};background:${c.tile};border:${TILE_BORDER}px solid ${c.line};border-radius:${s.radius}px;min-height:${s.minTouch}px;padding:6px 16px;cursor:pointer`;
    return `${fontFaceCss(s.fonts)}
body{font-family:${familyCss(s.fonts.text)};font-size:17px}
body>section h1{font-family:${familyCss(s.fonts.title)};font-weight:400;text-transform:uppercase;color:${c.accent}}
body>section button,#details .detailsbody button{${tile}}
body>section button:hover,body>section button:focus{background:${c.selected};border-color:${c.accent};color:${c.accent}}
input[type=file]{font:inherit}
input[type=file]::file-selector-button{${tile};margin-right:10px}
#drop{border-color:${c.line};border-radius:${s.radius}px}`;
}
export function tileCss(s: AppConstants["style"]): string {
    const c = s.colours;
    const text = familyCss(s.fonts.text), title = familyCss(s.fonts.title);
    const icons = ICON_NAMES.map((n) => `.zt-ico[data-icon="${n}"]{-webkit-mask-image:${iconUrl(n)};mask-image:${iconUrl(n)}}`).join("\n");
    return `${fontFaceCss(s.fonts)}
.zt-root{--zt-overlay:${c.overlay};--zt-tile:${c.tile};--zt-line:${c.line};--zt-selected:${c.selected};--zt-accent:${c.accent};--zt-text:${c.text};--zt-secondary:${c.secondary};--zt-icon:${c.icon};position:fixed;inset:0;background:#000;color:${c.text};font:400 17px/1.35 ${text}}
.zt-menu{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:${c.overlay};z-index:2}
.zt-panel{box-sizing:border-box;width:min(${s.maxW}px,96vw);max-width:${s.maxW}px;max-height:96vh;overflow:auto;padding:14px 18px;display:grid;grid-template-columns:repeat(${s.colsWide},minmax(0,1fr));gap:10px;align-content:start;font-family:${text};color:${c.text}}
.zt-panel>*{grid-column:1/-1;min-width:0}
.zt-panel h1,.zt-panel .zt-title{grid-row:1;margin:0 0 4px;padding:0 120px 6px 4px;box-sizing:border-box;min-height:${s.minTouch + s.headerGap + HEADER_LINE}px;display:flex;align-items:flex-end;font:400 34px/1.1 ${title};text-transform:uppercase;letter-spacing:.02em;color:${c.accent};border-bottom:${HEADER_LINE}px solid ${c.accent};transform:skewX(-${s.titleSlant}deg);transform-origin:left bottom}
.zt-panel.zt-sub h1{display:none}
.zt-panel>.zt-row{grid-column:auto;box-sizing:border-box;min-height:${s.minTouch}px;padding:8px 12px;cursor:pointer;display:flex;flex-direction:column;justify-content:center;gap:2px;background:${c.tile};border:${TILE_BORDER}px solid ${c.line};border-radius:${s.radius}px;color:${c.text};position:relative;overflow:hidden}
.zt-row.sel{background:${c.selected};border:${SEL_BORDER}px solid ${c.accent}}
.zt-row.sel>.zt-label,.zt-row.sel>.zt-ico,.zt-back.sel{color:${c.accent}}
.zt-row.zt-editing{border-style:dashed}
.zt-row.zt-editing .zt-mark{filter:brightness(1.4);font-weight:700}
.zt-label{font-size:14px;text-transform:uppercase;letter-spacing:.06em;color:${c.secondary}}
.zt-row.zt-action>.zt-label,.zt-row.zt-sq>.zt-label{font-size:20px;font-weight:700;letter-spacing:.03em;color:${c.text}}
.zt-row.sel.zt-action>.zt-label,.zt-row.sel.zt-sq>.zt-label{color:${c.accent}}
.zt-value{font-size:19px;font-weight:700;display:flex;align-items:center;justify-content:space-between;gap:4px;min-height:1.35em;white-space:pre-wrap}
.zt-row.zt-action>.zt-value,.zt-line{font-size:15px;font-weight:400;color:${c.secondary};justify-content:flex-start}
.zt-row.zt-valued>.zt-value{justify-content:center;text-align:center;padding:0 ${s.minTouch}px}
.zt-row.zt-valued>.zt-mark{position:absolute;bottom:0;top:auto}
.zt-row.zt-valued>.zt-mark[data-part="lower"]{left:0}
.zt-row.zt-valued>.zt-mark[data-part="raise"]{right:0}
.zt-ico{display:block;width:26px;height:26px;background-color:currentColor;color:${c.icon};-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-size:contain;mask-size:contain;order:-1;flex:none}
.zt-row.zt-sq{align-items:center;justify-content:center;text-align:center;gap:6px;aspect-ratio:1/1;max-height:22vh;width:100%}
.zt-row.zt-sq>.zt-ico{width:40px;height:40px}
.zt-row.zt-hero{align-items:center;justify-content:center;text-align:center;gap:14px;max-height:none;aspect-ratio:auto}
.zt-row.zt-hero>.zt-label{font:400 46px/1 ${title};text-transform:uppercase;letter-spacing:.02em;transform:skewX(-${s.titleSlant}deg)}
.zt-row.zt-hero>.zt-ico{width:72px;height:72px;color:${c.accent}}
.zt-panel.zt-narrow .zt-row.zt-hero{height:${s.heroH}px;flex-direction:row}
.zt-panel.zt-narrow .zt-row.zt-hero>.zt-ico{width:56px;height:56px}
.zt-panel.zt-narrow .zt-row.zt-sq:not(.zt-hero)>.zt-label{font-size:16px}
.zt-panel.zt-narrow .zt-row.zt-hero>.zt-label{font-size:38px}
.zt-panel.zt-narrow .zt-row.zt-valued>.zt-value{padding:0 28px;font-size:16px}
.zt-row.zt-wide{min-height:${2 * s.minTouch}px}
.zt-back{grid-row:1;grid-column:-2/-1;justify-self:end;align-self:start;z-index:1;box-sizing:border-box;height:${s.minTouch}px;min-height:${s.minTouch}px;min-width:${2 * s.minTouch}px;padding:6px 14px;cursor:pointer;display:flex;align-items:center;gap:8px;font-weight:700;text-transform:uppercase;background:${c.tile};border:${TILE_BORDER}px solid ${c.line};border-radius:${s.radius}px}
.zt-back.sel{background:${c.selected};border:${SEL_BORDER}px solid ${c.accent}}
.zt-back>.zt-ico{order:-1;width:20px;height:20px}
.zt-cell{box-sizing:border-box;min-height:${s.minTouch - 12}px;padding:4px 8px;cursor:pointer;border:1px solid ${c.line};border-radius:${s.radius}px;flex:1;display:flex;align-items:center;justify-content:center;font-size:15px}
.zt-row.zt-incells .zt-cell{border-color:${c.accent}}
.zt-mark{box-sizing:border-box;min-width:${s.minTouch}px;min-height:${s.minTouch - 8}px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;color:${c.accent};font-size:26px;line-height:1;user-select:none}
.zt-mark.dim{opacity:.3;cursor:default}
.zt-note{color:${c.secondary};font-size:15px}
.zt-group{color:${c.accent};font-weight:700;text-transform:uppercase;letter-spacing:.06em;font-size:14px;margin-top:4px}
.zt-version{color:${c.secondary};font-size:12px}
.zt-version.zt-head{grid-row:1;grid-column:-2/-1;justify-self:end;align-self:end;z-index:1;padding-bottom:12px}
.zt-card{grid-column:auto;box-sizing:border-box;padding:10px 14px;background:${c.tile};border:${TILE_BORDER}px solid ${c.line};border-radius:${s.radius}px;align-self:start}
.zt-card h2{margin:0 0 6px;font:700 18px/1.2 ${text};text-transform:uppercase;letter-spacing:.06em;color:${c.accent}}
.zt-card p{margin:4px 0}
.zt-keyline{display:flex;align-items:center;gap:10px;margin:3px 0}
.zt-keycap{box-sizing:border-box;min-width:64px;padding:1px 8px;text-align:center;border:1px solid ${c.accent};border-radius:${s.radius}px;color:${c.accent};font-weight:700;font-size:15px;white-space:nowrap}
.zt-row.zt-field{cursor:default}
.zt-row.zt-field>input[type=text]{width:100%;margin-top:4px}
.zt-row.zt-field>button{margin-top:4px}
.zt-row.zt-field.zt-fieldonly>.zt-value{display:none}
.zt-row.zt-field>.zt-note{margin-top:2px}
.zt-dialog-back{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;background:${c.overlay}}
.zt-dialog{box-sizing:border-box;width:min(${s.dialogW}px,calc(100vw - 32px));max-width:${s.dialogW}px;padding:18px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:${DIALOG_GAP}px;background:${c.tile};border:${SEL_BORDER}px solid ${c.accent};border-radius:${s.radius}px;font-family:${text};color:${c.text}}
.zt-dialog>.zt-dialog-q{grid-column:1/-1;font:400 30px/1.15 ${title};text-transform:uppercase;letter-spacing:.02em;color:${c.accent}}
.zt-dialog>.zt-dialog-line{grid-column:1/-1;font:400 17px/1.35 ${text};color:${c.secondary}}
.zt-dialog>.zt-answer{box-sizing:border-box;min-height:${s.minTouch}px;display:flex;align-items:center;justify-content:center;cursor:pointer;font:700 22px/1 ${text};text-transform:uppercase;letter-spacing:.04em;background:${c.tile};border:${TILE_BORDER}px solid ${c.line};border-radius:${s.radius}px;color:${c.text}}
.zt-dialog>.zt-answer.sel{background:${c.selected};border:${SEL_BORDER}px solid ${c.accent};color:${c.accent}}
.zt-panel input[type=text]{font:inherit;color:${c.text};background:${c.tile};border:${TILE_BORDER}px solid ${c.line};border-radius:${s.radius}px;padding:8px 10px;min-height:${s.minTouch}px;box-sizing:border-box}
.zt-panel button{font:inherit;font-weight:700;text-transform:uppercase;color:${c.text};background:${c.tile};border:${TILE_BORDER}px solid ${c.line};border-radius:${s.radius}px;min-height:${s.minTouch}px;padding:6px 16px;cursor:pointer}
.zt-panel button:disabled{opacity:.4;cursor:default}
.zt-game{position:absolute;inset:0;z-index:0;isolation:isolate}
.zt-panel.zt-wait{position:absolute;inset:0;width:auto;max-width:none;max-height:none;border:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:#000}
.zt-panel.zt-wait>.zt-row{min-width:${4 * s.minTouch}px;align-items:center}
.zt-panel.zt-wait h1{border:0;padding:0;transform:none}
.zt-spin{width:48px;height:48px;border:4px solid ${c.line};border-top-color:${c.accent};border-radius:50%}
${icons}
[hidden]{display:none !important}
`;
}
