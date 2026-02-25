import type { ServerContext } from "@helix/server";
import type { Codec } from "@helix/codec";

export interface TaskHint {
  latencyBudgetMs?: number;
  cpuCost?: "low" | "medium" | "high";
  dataSensitivity?: "public" | "pii" | "secret";
  cache?: { ttlMs: number };
}

export interface TaskOptions<TInput, TOutput> {
  hint?: TaskHint;
  codecIn?: Codec<TInput>;
  codecOut?: Codec<TOutput>;
}

export interface Task<TInput, TOutput> {
  (input: TInput, ctx: ServerContext): Promise<TOutput>;
  hint(options: TaskHint): Task<TInput, TOutput>;
  readonly id: string;
}

export function task<TInput, TOutput>(
  fn: (args: { input: TInput; ctx: ServerContext }) => Promise<TOutput>,
  options: TaskOptions<TInput, TOutput> = {}
): Task<TInput, TOutput> {
  const id = `task:${fn.name || "anonymous"}`;
  let hint: TaskHint = options.hint || {};

  const taskFn = async (input: TInput, ctx: ServerContext): Promise<TOutput> => {
    const decodedInput = options.codecIn ? options.codecIn.decode(input as any) : input;
    const result = await fn({ input: decodedInput, ctx });
    return options.codecOut ? options.codecOut.encode(result) as any : result;
  };

  taskFn.id = id;
  taskFn.hint = (newHint: TaskHint) => {
    hint = { ...hint, ...newHint };
    return taskFn;
  };

  return taskFn as Task<TInput, TOutput>;
}
