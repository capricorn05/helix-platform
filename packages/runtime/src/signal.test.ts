import { describe, it, expect } from "vitest";
import { signal } from "./signal";

describe("signal", () => {
  it("should create a signal with initial value", () => {
    const s = signal(42);
    expect(s()).toBe(42);
  });

  it("should update value with set", () => {
    const s = signal(0);
    s.set(10);
    expect(s()).toBe(10);
  });

  it("should support update function", () => {
    const s = signal(10);
    s.update(x => x * 2);
    expect(s()).toBe(20);
  });

  it("should support peek without tracking", () => {
    const s = signal(100);
    expect(s.peek()).toBe(100);
  });

  it("should have value property", () => {
    const s = signal(5);
    expect(s.value).toBe(5);
    s.set(10);
    expect(s.value).toBe(10);
  });
});
