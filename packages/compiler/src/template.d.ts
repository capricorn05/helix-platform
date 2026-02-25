import type { RIR } from "./rir";
export interface Template {
    html: string;
    rir: RIR;
    hrp: HRP;
}
export interface HRP {
    v: number;
    buildId: string;
    scopes: HRPScope[];
}
export interface HRPScope {
    sid: number;
    signals: Record<string, any>;
    resources?: HRPResource[];
    events: [number, number, string, number, any][];
    policy?: "event" | "visible" | "eager";
    handlers?: Record<string, any>;
}
export interface HRPResource {
    rid: number;
    state: "ready" | "error";
    value?: any;
    error?: string;
    cacheKey?: string;
}
//# sourceMappingURL=template.d.ts.map