export const BANNER_SCREEN = "intro_banner";
export const LOGO_SCREEN = "accolade_logo";
export function sceneScreen(k) {
    return `slideshow_${k < 10 ? "0" : ""}${k}`;
}
export const BOOT_BUNDLE_FORMAT = "zt-boot-bundle/1";
