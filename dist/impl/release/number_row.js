export const LOWER_MARK = "‹";
export const RAISE_MARK = "›";
export const canLower = (r) => r.value > r.min;
export const canRaise = (r) => r.value < r.max;
export const lowered = (r) => Math.max(r.min, r.value - r.step);
export const raised = (r) => Math.min(r.max, r.value + r.step);
export function numberKey(r, delta, chosen) {
    const v = chosen || delta > 0 ? raised(r) : lowered(r);
    return v === r.value ? null : v;
}
export function numberClick(r, part) {
    if (part === "lower")
        return canLower(r) ? lowered(r) : null;
    if (part === "raise")
        return canRaise(r) ? raised(r) : null;
    return null;
}
export function numberCells(r) {
    return { lower: LOWER_MARK, value: r.show ? r.show(r.value) : String(r.value), raise: RAISE_MARK, lowerDim: !canLower(r), raiseDim: !canRaise(r) };
}
