export function recordKey(md5, version, path) {
    return `${md5}\u0000${version}\u0000${path}`;
}
export function markKey(md5, version) {
    return `${md5}\u0000${version}`;
}
