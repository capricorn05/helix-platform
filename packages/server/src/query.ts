import type { ServerContext } from "./context";
import type { Codec } from "@helix/codec";

export type CacheStrategy = "user" | "static" | "no-store";

export interface QueryOptions<TInput, TOutput> {
  cache?: CacheStrategy;
  ttlMs?: number;
  tags?: (input: TInput, ctx: ServerContext) => string[];
  codecIn?: Codec<TInput>;
  codecOut?: Codec<TOutput>;
}

export interface Query<TInput, TOutput> {
  (input: TInput, ctx: ServerContext): Promise<TOutput>;
  use(input: TInput): QueryHook<TOutput>;
  readonly id: string;
}

export interface QueryHook<T> {
  (): T;
  state(): "loading" | "ready" | "error";
  error(): Error | null;
  refresh(): Promise<void>;
}

export function query<TInput, TOutput>(
  fn: (args: { input: TInput; ctx: ServerContext }) => Promise<TOutput>,
  options: QueryOptions<TInput, TOutput> = {}
): Query<TInput, TOutput> {
  const id = `query:${fn.name || "anonymous"}`;
  const {
    cache = "user",
    ttlMs = 10_000,
    tags: _tags = () => [],
    codecIn,
    codecOut
  } = options;

  const queryFn = async (input: TInput, ctx: ServerContext): Promise<TOutput> => {
    // Decode input if codec provided
    const decodedInput = codecIn ? codecIn.decode(input as any) : input;

    // Check cache
    if (cache !== "no-store" && ctx.cache) {
      const cacheKey = `${id}:${JSON.stringify(decodedInput)}`;
      const cached = await ctx.cache.match(cacheKey);
      if (cached) {
        const data = await cached.json();
        return codecOut ? codecOut.decode(data) : data;
      }
    }

    // Execute query
    const result = await fn({ input: decodedInput, ctx });

    // Encode output if codec provided
    const encodedResult = codecOut ? codecOut.encode(result) : result;

    // Cache result
    if (cache !== "no-store" && ctx.cache) {
      const cacheKey = `${id}:${JSON.stringify(decodedInput)}`;
      const response = new Response(JSON.stringify(encodedResult), {
        headers: {
          "Cache-Control": `max-age=${Math.floor(ttlMs / 1000)}`
        }
      });
      await ctx.cache.put(cacheKey, response);
    }

    return result;
  };

  queryFn.id = id;
  queryFn.use = (_input: TInput): QueryHook<TOutput> => {
    // Client-side hook implementation
    // This would integrate with the query cache
    throw new Error("Query.use() must be called on the client");
  };

  return queryFn as Query<TInput, TOutput>;
}
