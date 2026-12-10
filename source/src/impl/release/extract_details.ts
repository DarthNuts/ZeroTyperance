import type { Progress } from "./runner.js";
export type DetailEvent = {
    readonly k: "pool";
    readonly size: number;
    readonly total: number;
} | {
    readonly k: "single";
    readonly total: number;
} | {
    readonly k: "start";
    readonly worker: number;
    readonly n: number;
} | {
    readonly k: "one";
    readonly worker: number;
    readonly n: number;
} | {
    readonly k: "end";
    readonly worker: number;
} | {
    readonly k: "failed";
    readonly worker: number;
    readonly message: string;
};
export const isDetailEvent = (m: unknown): m is DetailEvent => !!m && typeof m === "object" && typeof (m as {
    k?: unknown;
}).k === "string" && ["pool", "single", "start", "one", "end", "failed"].includes((m as {
    k: string;
}).k);
export interface DetailLimits {
    readonly startWaitMs: number;
    readonly estimateAfter: number;
    readonly slowMs: number;
}
export const DETAILS_LABEL = "Details";
export const SAVE_REPORT_LABEL = "Save report";
export const REPORT_FILE = "zerotyperance-extract-report.txt";
export const ONE_THREAD_LINE = "Rendering in one thread";
export const SLOW_NOTE = "Music renders slowly on phones: each tune is its intro and one pass of its loop, up to 2 minutes of the FM chip, cycle by cycle. Keep the screen on and this page in front.";
const STACK_LINES = 6;
export const soundName = (n: number): string => n.toString(16).toUpperCase().padStart(2, "0");
const whole = (ms: number): number => Math.max(0, Math.floor(ms / 1000));
const doneSecs = (ms: number): string => (ms < 10000 ? (Math.max(0, ms) / 1000).toFixed(1) : String(Math.round(ms / 1000)));
interface CommandTime {
    readonly command: string;
    readonly index: number;
    readonly total: number;
    readonly at: number;
    end?: number;
}
interface WorkerState {
    state: "made" | "sound" | "done" | "failed";
    n?: number;
    since: number;
    message?: string;
}
export interface ReportInfo {
    readonly version: string;
    readonly date: string;
    readonly userAgent: string;
    readonly cores: number | undefined;
    readonly deviceMemory: number | undefined;
    readonly wasm: boolean;
    readonly width: number;
    readonly height: number;
    readonly md5: string | undefined;
}
export class ExtractDetails {
    private readonly commands: CommandTime[] = [];
    private poolSize = 0;
    private poolAt: number | undefined;
    private single = false;
    private total = 0;
    private audioAt: number | undefined;
    private readonly workers: WorkerState[] = [];
    private readonly begun = new Map<number, number>();
    private readonly done: {
        n: number;
        ms: number;
    }[] = [];
    private lastDoneAt: number | undefined;
    private failure: {
        command: string;
        message: string;
        stack: string[];
    } | undefined;
    private stoppedAt: number | undefined;
    constructor(private readonly limits: DetailLimits, private readonly cores: number | undefined) { }
    progress(p: Progress, now: number): void {
        const last = this.commands[this.commands.length - 1];
        if (last && last.index === p.index && last.command === p.command)
            return;
        if (last && last.end === undefined)
            last.end = now;
        this.commands.push({ command: p.command, index: p.index, total: p.total, at: now });
    }
    event(e: DetailEvent, now: number): void {
        if (e.k === "pool") {
            this.poolSize = e.size;
            this.poolAt = now;
            this.total = e.total;
            this.audioAt ??= now;
            this.single = false;
            this.workers.length = 0;
            for (let i = 0; i < e.size; i++)
                this.workers.push({ state: "made", since: now });
        }
        else if (e.k === "single") {
            this.single = true;
            this.total = e.total;
            this.audioAt ??= now;
        }
        else if (e.k === "start") {
            this.begun.set(e.n, now);
            const w = this.workers[e.worker];
            if (w && w.state !== "failed") {
                w.state = "sound";
                w.n = e.n;
                w.since = now;
            }
        }
        else if (e.k === "one") {
            const at = this.begun.get(e.n);
            this.done.push({ n: e.n, ms: now - (at ?? this.lastDoneAt ?? this.audioAt ?? now) });
            this.lastDoneAt = now;
        }
        else if (e.k === "end") {
            const w = this.workers[e.worker];
            if (w && w.state !== "failed") {
                w.state = "done";
                w.since = now;
            }
        }
        else {
            const w = this.workers[e.worker];
            if (w) {
                w.state = "failed";
                w.message = e.message;
                w.since = now;
            }
        }
    }
    finish(now: number): void { this.stop(now); }
    fail(message: string, stack: string | undefined, now: number): void {
        const last = this.commands[this.commands.length - 1];
        const lines = (stack ?? "").split("\n").map((s) => s.trim()).filter((s) => s !== "" && !s.endsWith(message));
        this.failure = { command: last ? last.command : "before the first command", message, stack: lines.slice(0, STACK_LINES) };
        this.stop(now);
    }
    private stop(now: number): void {
        if (this.stoppedAt !== undefined)
            return;
        this.stoppedAt = now;
        const last = this.commands[this.commands.length - 1];
        if (last && last.end === undefined)
            last.end = now;
    }
    failed(): boolean { return this.failure !== undefined; }
    doneCount(): number { return this.done.length; }
    private commandLines(t: number): string[] {
        return this.commands.map((c) => `${c.command} ${c.index} / ${c.total}: ${whole((c.end ?? t) - c.at)} s`);
    }
    workerLines(now: number): string[] {
        const t = this.stoppedAt ?? now;
        return this.workers.map((w, i) => {
            const k = i + 1;
            if (w.state === "failed")
                return `${k}: failed: ${w.message ?? ""}`;
            if (w.state === "done")
                return `${k}: done`;
            if (w.state === "sound")
                return `${k}: sound ${soundName(w.n!)}, ${whole(t - w.since)} s`;
            return t - (this.poolAt ?? w.since) >= this.limits.startWaitMs ? `${k}: not started` : `${k}: starting`;
        });
    }
    private audioLines(now: number): string[] {
        if (this.audioAt === undefined)
            return [];
        const t = this.stoppedAt ?? now;
        const out: string[] = [];
        if (this.single) {
            out.push(ONE_THREAD_LINE);
            out.push(...this.workerLines(now).filter((l) => /^\d+: failed: /.test(l)));
        }
        else {
            out.push(`Workers: ${this.poolSize} (the device reports ${this.cores ?? "unknown"} cores)`);
            out.push(...this.workerLines(now));
        }
        const d = this.done.length, last = this.done[d - 1];
        out.push(`Done: ${d} of ${this.total}` + (last ? `, last: sound ${soundName(last.n)} in ${doneSecs(last.ms)} s` : ""));
        const running = this.stoppedAt === undefined && d < this.total;
        if (running && d >= this.limits.estimateAfter) {
            const mean = this.done.reduce((a, s) => a + s.ms, 0) / d;
            const threads = this.single ? 1 : Math.max(1, this.poolSize);
            out.push(`About ${Math.max(1, Math.round(((this.total - d) * mean) / threads / 60000))} min left`);
        }
        if (running && t - (this.lastDoneAt ?? this.audioAt) >= this.limits.slowMs)
            out.push(SLOW_NOTE);
        return out;
    }
    private failureLines(): string[] {
        const f = this.failure;
        return f ? [`Failed in ${f.command}: ${f.message}`, ...f.stack] : [];
    }
    lines(now: number): string[] {
        return [...this.commandLines(this.stoppedAt ?? now), ...this.audioLines(now), ...this.failureLines()];
    }
    report(info: ReportInfo, now: number): string {
        const t = this.stoppedAt ?? now;
        const out: string[] = [
            "Extraction report",
            `Version: ${info.version}`,
            `Date: ${info.date}`,
            `User agent: ${info.userAgent}`,
            `Cores (navigator.hardwareConcurrency): ${info.cores ?? "unknown"}`,
            ...(info.deviceMemory !== undefined ? [`Device memory (navigator.deviceMemory): ${info.deviceMemory} GB`] : []),
            `WebAssembly: ${info.wasm ? "yes" : "no"}`,
            `Window: ${info.width} x ${info.height}`,
            `ROM md5: ${info.md5 ?? "unknown"}`,
            "",
            "Commands:",
            ...this.commandLines(t).map((l) => `  ${l}`),
        ];
        if (this.audioAt !== undefined) {
            out.push("", "Audio:", `  Pool size: ${this.poolSize}` + (this.single ? ` (${ONE_THREAD_LINE.toLowerCase()})` : ""));
            out.push(...this.workerLines(now).map((l) => `  ${l}`));
            out.push(...this.audioLines(now).filter((l) => l.startsWith("Done:") || l.startsWith("About ") || l === SLOW_NOTE).map((l) => `  ${l}`));
            out.push("", "Sounds done:", ...this.done.map((s) => `  sound ${soundName(s.n)}: ${doneSecs(s.ms)} s`));
        }
        if (this.failure)
            out.push("", "Failure:", ...this.failureLines().map((l) => `  ${l}`));
        return out.join("\n") + "\n";
    }
}
export interface DetailsEnv {
    now(): number;
    setInterval(fn: () => void, ms: number): unknown;
    clearInterval(handle: unknown): void;
    padA?(): boolean;
    save(name: string, text: string): void;
}
const PAINT_MS = 500;
const PAD_MS = 50;
export interface MountedDetails {
    isOpen(): boolean;
    toggle(): void;
    paint(): void;
    stop(keep: boolean): void;
}
export function mountDetails(box: HTMLElement, model: ExtractDetails, info: () => ReportInfo, env: DetailsEnv): MountedDetails {
    const doc = box.ownerDocument;
    box.textContent = "";
    const line = doc.createElement("button");
    const body = doc.createElement("div");
    const text = doc.createElement("pre");
    const save = doc.createElement("button");
    line.setAttribute("class", "detailsline");
    body.setAttribute("class", "detailsbody");
    save.textContent = SAVE_REPORT_LABEL;
    let open = false;
    const paint = (): void => {
        line.textContent = `${open ? "▾" : "▸"} ${DETAILS_LABEL}`;
        line.setAttribute("aria-expanded", open ? "true" : "false");
        body.hidden = !open;
        if (open)
            text.textContent = model.lines(env.now()).join("\n");
    };
    const toggle = (): void => { open = !open; paint(); };
    line.addEventListener("click", toggle);
    save.addEventListener("click", () => { env.save(REPORT_FILE, model.report(info(), env.now())); });
    body.appendChild(text);
    body.appendChild(save);
    box.appendChild(line);
    box.appendChild(body);
    paint();
    const timer = env.setInterval(paint, PAINT_MS);
    let held = env.padA ? env.padA() : false;
    const padTimer = env.padA ? env.setInterval(() => { const a = env.padA!(); if (a && !held)
        toggle(); held = a; }, PAD_MS) : undefined;
    let stopped = false;
    return {
        isOpen: () => open,
        toggle,
        paint,
        stop: (keep) => {
            if (!stopped) {
                stopped = true;
                env.clearInterval(timer);
                if (padTimer !== undefined)
                    env.clearInterval(padTimer);
            }
            if (keep)
                paint();
            else
                box.textContent = "";
        },
    };
}
export function pageDetailsEnv(padButton: number): DetailsEnv {
    return {
        now: () => Date.now(),
        setInterval: (fn, ms) => setInterval(fn, ms),
        clearInterval: (h) => clearInterval(h as ReturnType<typeof setInterval>),
        padA: () => {
            const nav = navigator as unknown as {
                getGamepads?: () => ArrayLike<{
                    buttons: ArrayLike<{
                        pressed: boolean;
                    }>;
                } | null>;
            };
            if (!nav.getGamepads)
                return false;
            try {
                for (const p of Array.from(nav.getGamepads()))
                    if (p?.buttons[padButton]?.pressed)
                        return true;
            }
            catch { }
            return false;
        },
        save: (name, text) => {
            const g = globalThis as unknown as {
                document: Document;
                URL: typeof URL;
                Blob: typeof Blob;
            };
            const url = g.URL.createObjectURL(new g.Blob([text], { type: "text/plain" }));
            const a = g.document.createElement("a");
            a.href = url;
            a.download = name;
            g.document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => g.URL.revokeObjectURL(url), 10000);
        },
    };
}
export function pageReportInfo(version: string, md5: string | undefined): ReportInfo {
    const nav = navigator as unknown as {
        userAgent: string;
        hardwareConcurrency?: number;
        deviceMemory?: number;
    };
    const win = globalThis as unknown as {
        innerWidth: number;
        innerHeight: number;
    };
    return {
        version, date: new Date().toISOString(), userAgent: nav.userAgent, cores: nav.hardwareConcurrency || undefined,
        deviceMemory: typeof nav.deviceMemory === "number" ? nav.deviceMemory : undefined,
        wasm: typeof WebAssembly === "object", width: win.innerWidth, height: win.innerHeight, md5,
    };
}
