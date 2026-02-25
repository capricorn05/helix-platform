import { scheduler, Priority } from "./scheduler";

export interface Effect {
  (): void | (() => void);
  dispose(): void;
}

export function effect(fn: () => void | (() => void)): Effect {
  let cleanup: (() => void) | undefined;
  let disposed = false;
  const dependencies = new Set<any>();

  const run = () => {
    if (disposed) return;
    const prevDeps = new Set(dependencies);
    dependencies.clear();
    scheduler.track(eff);
    try {
      const result = fn();
      if (typeof result === "function") {
        cleanup = result;
      }
    } catch (e) {
      console.error("Effect error:", e);
    }
    // Track dependencies and subscribe
    dependencies.forEach((dep) => {
      if (!prevDeps.has(dep)) {
        (dep as any).__subscribe?.(() => {
          if (cleanup) {
            cleanup();
            cleanup = undefined;
          }
          scheduler.schedule(eff, new Set([run]), Priority.Data);
        });
      }
    });
  };

  const eff = function effectFn() {
    run();
  } as Effect;

  eff.dispose = () => {
    disposed = true;
    if (cleanup) {
      cleanup();
      cleanup = undefined;
    }
  };

  // Initial run
  scheduler.schedule(eff, new Set([run]), Priority.Data);

  return eff;
}
