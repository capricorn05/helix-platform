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
  signals: Record<string, any>; // Changed from [number, any][] to match client runtime
  resources?: HRPResource[];
  events: [number, number, string, number, any][];
  policy?: "event" | "visible" | "eager";
  handlers?: Record<string, any>; // Added for client runtime compatibility
}

export interface HRPResource {
  rid: number;
  state: "ready" | "error";
  value?: any;
  error?: string;
  cacheKey?: string;
}
