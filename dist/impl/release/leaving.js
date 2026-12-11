export class GameViewGuard {
    exits = new Set();
    add(exit) {
        this.exits.add(exit);
        return () => { this.exits.delete(exit); };
    }
    leave(path) {
        for (const exit of [...this.exits])
            exit(path);
    }
}
export function guardedActions(guard, actions) {
    return {
        reextract: () => { guard.leave("reextract"); actions.reextract(); },
        forget: async () => { guard.leave("forget"); await actions.forget(); },
        rom: async (bytes) => { guard.leave("rom"); await actions.rom(bytes); },
        close: () => { guard.leave("close"); actions.close(); },
    };
}
