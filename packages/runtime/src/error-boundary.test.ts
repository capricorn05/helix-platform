import { describe, it, expect, beforeEach } from "vitest";
import { reportError, setErrorHandler, clearAllErrors, withErrorBoundary, clearErrorHandler } from "./error-boundary";

describe("error-boundary", () => {
  beforeEach(() => {
    clearAllErrors();
    clearErrorHandler();
  });

  it("should report errors", () => {
    const error = new Error("Test error");
    reportError(error);
    
    // Error should be stored (we can't directly access the internal map,
    // but we can verify the function doesn't throw)
    expect(() => reportError(error)).not.toThrow();
  });

  it("should call error handler when set", () => {
    let capturedError: any = null;
    
    setErrorHandler((errorInfo) => {
      capturedError = errorInfo.error;
    });
    
    const error = new Error("Handler test");
    reportError(error);
    
    expect(capturedError).toBe(error);
  });

  it("should wrap function with error boundary", () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production"; // Test in production mode
    
    const fn = (x: number) => {
      if (x < 0) throw new Error("Negative");
      return x * 2;
    };
    
    const wrapped = withErrorBoundary(fn, "test");
    
    expect(wrapped(5)).toBe(10);
    
    // Should catch error in production
    const result = wrapped(-1);
    expect(result).toBeUndefined();
    
    process.env.NODE_ENV = originalEnv;
  });

  it("should re-throw in development mode", () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";
    
    const fn = () => {
      throw new Error("Dev error");
    };
    
    const wrapped = withErrorBoundary(fn);
    
    expect(() => wrapped()).toThrow("Dev error");
    
    process.env.NODE_ENV = originalEnv;
  });
});
