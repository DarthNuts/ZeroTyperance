export const tickRunsStep = (s) => s.stage === "play" && s.pendingWait <= 1;
export function modernForTick(s, take, kept) {
    if (take === undefined || !tickRunsStep(s))
        return kept;
    return take();
}
