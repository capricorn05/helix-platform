import { scheduler, Priority } from "./scheduler";

export interface Signal<T> {
  (): T;
  set(value: T): void;
  update(fn: (value: T) => T): void;
  peek(): T;
  readonly value: T;
}

type Subscriber = () => void;

export function signal<T>(initial: T): Signal<T> {
  let value = initial;
  const subscribers = new Set<Subscriber>();

  const sig = function read() {
    scheduler.track(sig);
    return value;
  } as Signal<T>;

  sig.set = function set(newValue: T) {
    if (value !== newValue) {
      value = newValue;
      scheduler.schedule(sig, subscribers, Priority.Data);
    }
  };

  sig.update = function update(fn: (value: T) => T) {
    sig.set(fn(value));
  };

  sig.peek = function peek() {
    return value;
  };

  Object.defineProperty(sig, "value", {
    get: () => value,
    enumerable: true,
    configurable: false
  });

  // Internal subscription API
  (sig as any).__subscribe = (sub: Subscriber) => {
    subscribers.add(sub);
    return () => subscribers.delete(sub);
  };

  return sig;
}
