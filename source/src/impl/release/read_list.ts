import type { Command, OutputFile } from "../ztassets/core.js";
import { MANIFEST_NAME } from "../ztassets/core.js";
import type { RomFile } from "../ztassets/core.js";
import { runCommands } from "./runner.js";
import type { CancelFlag, Progress } from "./runner.js";
import type { AssetStore } from "./store.js";
export interface ReadEntry {
    readonly command: string;
    readonly pattern: RegExp;
    readonly reader: string;
}
const e = (command: string, pattern: RegExp, reader: string): ReadEntry => ({ command, pattern, reader });
export const READ_LIST: readonly ReadEntry[] = [
    e("strings", /^strings\/(?:options_menu|scenes|character_cards|password_screen|pickup_messages|messages)\.json$/, "options/page_load.ts, briefing/page_load.ts, charsel/page_load.ts, password/page_load.ts, release/page_bundles.ts"),
    e("maps", /^maps\/(?:spaceship|highrise|basement)\.json$/, "rend/page_load.ts (mapsDocumentFrom)"),
    e("textures", /^textures\/tex_\d{3}\.png$/, "sega/page_load.ts (sega/assets.ts)"),
    e("textures", /^textures\/textures\.json$/, "rend/page_load.ts"),
    e("fonts", /^fonts\/(?:fonts\.json|main\.png|symbols\.png|hud_letters\.png|hud_digits\.png)$/, "briefing/page_load.ts, charsel/page_load.ts, password/page_load.ts, hud/page_load.ts"),
    e("tiles", /^tiles\/tiles\.json$/, "boot/page_load.ts, briefing/page_load.ts, charsel/page_load.ts"),
    e("tiles", /^tiles\/(?:intro_banner|accolade_logo|options_cursor|charsel_bank|charsel_tile|charsel_pool)\.png$/, "boot/page_load.ts, options/page_load.ts, charsel/page_load.ts"),
    e("tiles", /^tiles\/slideshow_\d{2}\.png$/, "boot/page_load.ts"),
    e("tiles", /^tiles\/title_(?:tiles|sprites)[12]\.png$/, "title/page_load.ts"),
    e("tiles", /^tiles\/briefing_[abcdfg]\.png$/, "briefing/page_load.ts"),
    e("tiles", /^tiles\/charcard_\d\.png$/, "charsel/page_load.ts"),
    e("sky", /^sky\/(?:city|stars)\.json$/, "rend/sky/page_load.ts"),
    e("sky", /^sky\/(?:city|stars)_tiles\.bin$/, "rend/sky/page_load.ts"),
    e("sky", /^sky\/deferred\/twinkle_(?:frames|pattern)\.bin$/, "rend/sky/page_load.ts"),
    e("sprites", /^sprites\/(?:index|anim_lut)\.json$/, "rend/sprite/page_load.ts"),
    e("sprites", /^sprites\/(?:enemy\.rec\d+\.art(?:_alt\d+)?|gibs\.art|link\.player\.art)\.json$/, "rend/sprite/page_load.ts"),
    e("sprites", /^sprites\/(?:enemy\.rec\d+\.art(?:_alt\d+)?|gibs\.art|link\.player\.art)\/pool\.png$/, "rend/sprite/page_load.ts"),
    e("hud", /^hud\/(?:hud\.json|frame\.png|minimap\.png|ammo_digits\.png|card_\d+\.png|bank_\d+[de]\w*\.png)$/, "hud/page_load.ts, rend/sky/page_load.ts"),
    e("items", /^items\/(?:items\.json|art_\d+\.png)$/, "rend/sprite/page_load.ts"),
    e("weapons", /^weapons\/(?:weapons\.json|[a-z_]+_tiles\.png)$/, "hand/page_load.ts"),
    e("palettes", /^palettes\/palettes\.json$/, "boot/page_load.ts, options/page_load.ts, rend/page_load.ts"),
    e("screens", /^screens\/(?:intro_banner|accolade_logo|title_plane_a|title_plane_b|title_strip|title_sprites|charsel_overlay)\.json$/, "boot/page_load.ts, title/page_load.ts, charsel/page_load.ts"),
    e("screens", /^charsel\/layout\.json$/, "charsel/page_load.ts (the screens command writes the charsel layout)"),
    e("screens", /^screens\/(?:slideshow_\d{2}|briefing_[abcdfg]|charcard_\d)\.json$/, "boot/page_load.ts, briefing/page_load.ts, charsel/page_load.ts"),
    e("pause", /^pause\/(?:pause|tiles)\.json$/, "release/page_bundles.ts (the tick bundle's pauseAssets)"),
    e("tables", /^tables\/tables\.json$/, "release/page_pack.ts (openPagePack)"),
    e("audio", /^audio\/(?:manifest\.json|[0-9A-Za-z]+\.flac)$/, "release/game.ts (the /audio/ route), boot/app/audio.ts"),
];
export const MANIFEST_READER = "release/flow.ts (the stored set's own record)";
export const TEST_ONLY_READ_LIST = { everyCommand: false };
export function entryOf(path: string): ReadEntry | undefined {
    return READ_LIST.find((x) => x.pattern.test(path));
}
export function isRead(path: string): boolean {
    return path === MANIFEST_NAME || entryOf(path) !== undefined;
}
export function releaseCommands(all: readonly Command[]): Command[] {
    if (TEST_ONLY_READ_LIST.everyCommand)
        return [...all];
    const names = new Set(READ_LIST.map((x) => x.command));
    return all.filter((c) => names.has(c.name));
}
export function readOutputs<T extends {
    readonly path: string;
}>(outputs: readonly T[]): T[] {
    if (TEST_ONLY_READ_LIST.everyCommand)
        return [...outputs];
    return outputs.filter((f) => isRead(f.path));
}
export async function runReleaseExtraction(rom: RomFile, all: readonly Command[], onProgress: (p: Progress) => void, cancel?: CancelFlag, options: Readonly<Record<string, Record<string, unknown>>> = {}): Promise<OutputFile[]> {
    return readOutputs(await runCommands(rom, releaseCommands(all), onProgress, cancel, options));
}
export async function pruneUnread(store: AssetStore, version: string): Promise<string[]> {
    try {
        const md5 = await store.completeMd5(version);
        if (md5 === undefined)
            return [];
        const stray = (await store.list(md5, version)).filter((p) => !isRead(p));
        if (stray.length > 0)
            await store.deletePaths(md5, version, stray);
        return stray;
    }
    catch {
        return [];
    }
}
