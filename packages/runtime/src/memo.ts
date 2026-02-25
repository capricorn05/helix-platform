import { type Signal } from "./signal";
import { scheduler, Priority } from "./scheduler";

export interface Memo<T> extends Signal<T> {
  readonly dirty: boolean;
  set(value: T): void;
  update(fn: (prev: T) => T): void;
  peek(): T;
}

export function memo<T>(fn: () => T): Memo<T> {
  let value: T;
  let dirty = true;
  const subscribers = new Set<() => void>();
  const dependencies = new Set<Signal<any>>();

  const compute = () => {
    const prevDeps = new Set(dependencies);
    dependencies.clear();
    scheduler.track(memoSig);
    try {
      value = fn();
      dirty = false;
    } catch (e) {
      dirty = true;
      throw e;
    }
    // Unsubscribe from removed deps
    prevDeps.forEach((dep) => {
      if (!dependencies.has(dep)) {
        const unsub = (dep as any).__unsub?.(memoSig);
        if (unsub) unsub();
      }
    });
    // Subscribe to new deps
    dependencies.forEach((dep) => {
      if (!prevDeps.has(dep)) {
        const unsub = (dep as any).__subscribe?.(() => {
          dirty = true;
          scheduler.schedule(memoSig, subscribers, Priority.Data);
        });
        if (unsub) (dep as any).__unsub = unsub;
      }
    });
  };

  const memoSig = function read() {
    if (dirty) {
      compute();
    }
    scheduler.track(memoSig);
    return value;
  } as Memo<T>;

  memoSig.set = () => {
    throw new Error("Cannot set a memo - it is derived");
  };

  memoSig.update = () => {
    throw new Error("Cannot update a memo - it is derived");
  };

  memoSig.peek = () => {
    if (dirty) compute();
    return value;
  };

  Object.defineProperty(memoSig, "value", {
    get: () => {
      if (dirty) compute();
      return value;
    },
    enumerable: true,
    configurable: false
  });

  Object.defineProperty(memoSig, "dirty", {
    get: () => dirty,
    enumerable: true,
    configurable: false
  });

  // Initialize
  compute();

  return memoSig;
}
