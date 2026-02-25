import type { ServerContext } from "./context";
import type { Codec } from "@helix/codec";

export interface ActionOptions<TInput, TOutput> {
  idempotency?: "required" | "optional" | "none";
  csrf?: boolean;
  invalidates?: (input: TInput, ctx: ServerContext) => Array<{
    tags?: string[];
    keys?: string[];
  }>;
  optimistic?: (input: TInput) => any[];
  codecIn?: Codec<TInput>;
  codecOut?: Codec<TOutput>;
}

export interface Action<TInput, TOutput> {
  (input: TInput, ctx: ServerContext): Promise<TOutput>;
  use(): ActionHook<TInput, TOutput>;
  readonly id: string;
}

export interface ActionHook<TInput, TOutput> {
  (input: TInput): Promise<TOutput>;
  state(): "idle" | "pending" | "error";
  error(): Error | null;
}

export function action<TInput, TOutput>(
  fn: (args: { input: TInput; ctx: ServerContext }) => Promise<TOutput>,
  options: ActionOptions<TInput, TOutput> = {}
): Action<TInput, TOutput> {
  const id = `action:${fn.name || "anonymous"}`;
  const {
    idempotency = "optional",
    csrf = true,
    invalidates = () => [],
    optimistic: _optimistic,
    codecIn,
    codecOut
  } = options;

  const actionFn = async (input: TInput, ctx: ServerContext): Promise<TOutput> => {
    // CSRF check
    if (csrf) {
      const csrfToken = ctx.headers.get("x-csrf-token");
      const cookieToken = ctx.cookies.get("csrf-token");
      if (!csrfToken || csrfToken !== cookieToken) {
        throw new Error("CSRF token mismatch");
      }
    }

    // Idempotency check
    if (idempotency === "required") {
      const idempotencyKey = ctx.headers.get("idempotency-key");
      if (!idempotencyKey) {
        throw new Error("Idempotency key required");
      }
      // Would check against a store (Redis/KV) for duplicate
    }

    // Decode input if codec provided
    const decodedInput = codecIn ? codecIn.decode(input as any) : input;

    // Execute action
    const result = await fn({ input: decodedInput, ctx });

    // Encode output if codec provided
    // Encode output if codec provided (result is already encoded)
    codecOut ? codecOut.encode(result) : result;

    // Invalidate cache
    const invalidations = invalidates(decodedInput, ctx);
    if (ctx.cache) {
      for (const inv of invalidations) {
        if (inv.tags) {
          // Would invalidate by tags
        }
        if (inv.keys) {
          // Would invalidate by keys
        }
      }
    }

    return result;
  };

  actionFn.id = id;
  actionFn.use = (): ActionHook<TInput, TOutput> => {
    // Client-side hook implementation
    throw new Error("Action.use() must be called on the client");
  };

  return actionFn as Action<TInput, TOutput>;
}
