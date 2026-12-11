export function loadPasswords(json) {
    const root = json;
    const list = root?.data?.passwords ?? root?.passwords;
    if (!Array.isArray(list))
        throw new Error("password_floors.json: no `passwords` list");
    return list.map((r) => ({ episode: Number(r.episode), floor: Number(r.floor), name: String(r.name), code: String(r.code) }));
}
export function groupByEpisode(rows) {
    const out = [];
    for (const r of rows) {
        let g = out[out.length - 1];
        if (!g || g.episode !== r.episode) {
            g = { episode: r.episode, rows: [] };
            out.push(g);
        }
        g.rows.push(r);
    }
    return out;
}
export function loadAlphabet(json) {
    const root = json;
    const a = root?.data?.alphabet ?? root?.alphabet;
    return typeof a === "string" ? a : "";
}
export function freeEntryProblem(text, length, alphabet) {
    if ([...text].length !== length)
        return `The password has ${length} characters.`;
    if (alphabet !== "")
        for (const ch of text)
            if (!alphabet.includes(ch))
                return `"${ch}" is not a character of the password alphabet.`;
    return null;
}
