// import { signal, type Signal } from "./signal"; // TODO: Use when needed
import { scheduler, Priority } from "./scheduler";

export type ResourceState = "pending" | "loading" | "ready" | "error";

export interface Resource<T> {
  (): T;
  state(): ResourceState;
  error(): Error | null;
  refresh(): Promise<void>;
  readonly value: T | undefined;
}

export interface ResourceOptions {
  ttlMs?: number;
  staleWhileRevalidateMs?: number;
}

export function resource<T, K = any>(
  key: () => K,
  loader: (key: K) => Promise<T>,
  options: ResourceOptions = {}
): Resource<T> {
  const { ttlMs = Infinity, staleWhileRevalidateMs = 0 } = options;
  let currentKey: K;
  let value: T | undefined;
  let error: Error | null = null;
  let state: ResourceState = "pending";
  let promise: Promise<void> | null = null;
  let expiresAt = 0;
  let staleAt = 0;

  const subscribers = new Set<() => void>();

  const load = async (k: K, force = false) => {
    const now = Date.now();
    if (!force && value && now < expiresAt) {
      state = "ready";
      return;
    }
    if (!force && value && now < staleAt && promise) {
      // Stale while revalidate
      return;
    }

    state = "loading";
    scheduler.schedule(res, subscribers, Priority.Data);

    try {
      promise = loader(k).then((v) => {
        value = v;
        error = null;
        state = "ready";
        expiresAt = now + ttlMs;
        staleAt = now + ttlMs + staleWhileRevalidateMs;
        promise = null;
        scheduler.schedule(res, subscribers, Priority.Data);
      });
      await promise;
    } catch (e) {
      error = e instanceof Error ? e : new Error(String(e));
      state = "error";
      promise = null;
      scheduler.schedule(res, subscribers, Priority.Data);
      throw e;
    }
  };

  const res = function read() {
    const k = key();
    if (k !== currentKey || state === "pending") {
      currentKey = k;
      load(k).catch(() => {});
    }
    scheduler.track(res);
    if (state === "error") {
      throw error;
    }
    if (state === "ready" && value !== undefined) {
      return value;
    }
    throw promise; // Suspend
  } as Resource<T>;

  res.state = () => state;
  res.error = () => error;
  res.refresh = () => load(currentKey, true);

  Object.defineProperty(res, "value", {
    get: () => value,
    enumerable: true,
    configurable: false
  });

  return res;
}
