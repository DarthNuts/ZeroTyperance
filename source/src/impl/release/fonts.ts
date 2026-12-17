export const FONTS_DIR = "fonts";
export interface FontFile {
    readonly site: string;
    readonly vendor: readonly string[];
    readonly type: string;
}
export const FONT_FILES: readonly FontFile[] = [
    { site: `${FONTS_DIR}/Anton-Regular.ttf`, vendor: ["anton", "Anton-Regular.ttf"], type: "font/ttf" },
    { site: `${FONTS_DIR}/BarlowCondensed-Regular.ttf`, vendor: ["barlow_condensed", "BarlowCondensed-Regular.ttf"], type: "font/ttf" },
    { site: `${FONTS_DIR}/BarlowCondensed-Bold.ttf`, vendor: ["barlow_condensed", "BarlowCondensed-Bold.ttf"], type: "font/ttf" },
    { site: `${FONTS_DIR}/OFL-Anton.txt`, vendor: ["anton", "OFL.txt"], type: "text/plain" },
    { site: `${FONTS_DIR}/OFL-BarlowCondensed.txt`, vendor: ["barlow_condensed", "OFL.txt"], type: "text/plain" },
];
const WEIGHT_REGULAR = 400;
const WEIGHT_BOLD = 700;
export function fontFaceCss(fonts: {
    readonly title: string;
    readonly text: string;
}): string {
    const face = (family: string, weight: number, file: string): string => `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:swap;src:url("${file}") format("truetype")}`;
    return [
        face(fonts.title, WEIGHT_REGULAR, FONT_FILES[0]!.site),
        face(fonts.text, WEIGHT_REGULAR, FONT_FILES[1]!.site),
        face(fonts.text, WEIGHT_BOLD, FONT_FILES[2]!.site),
    ].join("\n");
}
export function familyCss(family: string): string {
    return `"${family}",sans-serif`;
}
