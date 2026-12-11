export function hasWebgl2(makeCanvas) {
    try {
        return makeCanvas().getContext("webgl2") != null;
    }
    catch {
        return false;
    }
}
