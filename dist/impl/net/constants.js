export function netConstantsFrom(doc) {
    const m = new Map(doc.constants.map((c) => [c.id, c.value]));
    const get = (id) => {
        if (!m.has(id))
            throw new Error(`net_rollback.json: no ${id}`);
        return m.get(id);
    };
    const profiles = {};
    for (const name of ["lan", "good_wifi", "bad_wifi", "mobile_tether", "transatlantic", "hell"])
        profiles[name] = get(`NET.PROFILE.${name.toUpperCase()}`);
    return {
        protocol: get("NET.PROTOCOL"),
        delayDefault: get("NET.INPUT_DELAY_DEFAULT"),
        delayMax: get("NET.INPUT_DELAY_MAX"),
        maxPrediction: get("NET.MAX_PREDICTION"),
        redundancy: get("NET.INPUT_REDUNDANCY"),
        digestEvery: get("NET.DIGEST_EVERY"),
        digest: get("NET.DIGEST"),
        waitNoticeMs: get("NET.WAIT_NOTICE_MS"),
        syncAhead: get("NET.SYNC_AHEAD"),
        syncWindow: get("NET.SYNC_WINDOW"),
        syncSkipEvery: get("NET.SYNC_SKIP_EVERY"),
        syncWindowMs: get("NET.SYNC_WINDOW_MS"),
        serverProtocol: get("NET.SERVER_PROTOCOL"),
        serverPath: get("NET.SERVER_PATH"),
        serverFrameMax: get("NET.SERVER_FRAME_MAX"),
        serverRate: get("NET.SERVER_RATE"),
        roomListMs: get("NET.ROOM_LIST_MS"),
        serverReachMs: get("NET.SERVER_REACH_MS"),
        roomListMax: get("NET.ROOM_LIST_MAX"),
        roomNameMax: get("NET.ROOM_NAME_MAX"),
        lateEffectMax: get("NET.LATE_EFFECT_MAX"),
        lagWindow: get("NET.LAG_WINDOW"),
        echoEveryMs: get("NET.ECHO_EVERY_MS"),
        echoWindow: get("NET.ECHO_WINDOW"),
        echoLateMs: get("NET.ECHO_LATE_MS"),
        timeoutMs: get("NET.TIMEOUT_MS"),
        waitEveryMs: get("NET.WAIT_EVERY_MS"),
        connectTimeoutMs: get("NET.CONNECT_TIMEOUT_MS"),
        roomCodeLen: get("NET.ROOM_CODE_LEN"),
        roomCodeAlphabet: get("NET.ROOM_CODE_ALPHABET"),
        stunDefault: get("NET.STUN_DEFAULT"),
        gateSeeds: get("NET.GATE_SEEDS"),
        gateSteps: get("NET.GATE_STEPS"),
        healSteps: get("NET.HEAL_STEPS"),
        healQuietSteps: get("NET.HEAL_QUIET_STEPS"),
        profiles,
    };
}
