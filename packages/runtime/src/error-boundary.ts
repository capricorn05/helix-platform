/**
 * Error Boundary System for Helix
 * 
 * Provides error recovery and graceful degradation for component errors
 */

export interface ErrorInfo {
  error: Error;
  componentStack?: string;
  timestamp: number;
  context?: Record<string, any>;
}

export type ErrorHandler = (error: ErrorInfo) => void;

let globalErrorHandler: ErrorHandler | null = null;

/**
 * Clear error handler
 */
export function clearErrorHandler(): void {
  globalErrorHandler = null;
}
const errorBoundaries = new Map<string, ErrorInfo>();

/**
 * Set global error handler for reporting errors
 */
export function setErrorHandler(handler: ErrorHandler): void {
  globalErrorHandler = handler;
}

/**
 * Report an error to the error handler
 */
export function reportError(error: Error, context?: Record<string, any>): void {
  const errorInfo: ErrorInfo = {
    error,
    timestamp: Date.now(),
    context
  };

  // Store error
  const errorId = `error-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  errorBoundaries.set(errorId, errorInfo);

  // Call global handler if set
  if (globalErrorHandler) {
    try {
      globalErrorHandler(errorInfo);
    } catch (e) {
      console.error("Error in error handler:", e);
    }
  }

  // Log to console in development (but not during tests)
  if (process.env.NODE_ENV !== "production" && !process.env.VITEST) {
    console.error("Helix Error:", error);
    if (context) {
      console.error("Context:", context);
    }
  }
}

/**
 * Get error by ID
 */
export function getError(errorId: string): ErrorInfo | undefined {
  return errorBoundaries.get(errorId);
}

/**
 * Clear error
 */
export function clearError(errorId: string): void {
  errorBoundaries.delete(errorId);
}

/**
 * Clear all errors
 */
export function clearAllErrors(): void {
  errorBoundaries.clear();
}

/**
 * Client-side error boundary wrapper
 * Catches errors in signal subscriptions and handlers
 */
export function withErrorBoundary<T extends (...args: any[]) => any>(
  fn: T,
  context?: string
): T {
  return ((...args: any[]) => {
    try {
      return fn(...args);
    } catch (error) {
      reportError(
        error instanceof Error ? error : new Error(String(error)),
        { context, function: fn.name }
      );
      // Re-throw in development, suppress in production
      if (process.env.NODE_ENV !== "production") {
        throw error;
      }
      return undefined;
    }
  }) as T;
}
