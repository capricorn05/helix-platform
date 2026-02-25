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
export declare function query<TInput, TOutput>(fn: (args: {
    input: TInput;
    ctx: ServerContext;
}) => Promise<TOutput>, options?: QueryOptions<TInput, TOutput>): Query<TInput, TOutput>;
//# sourceMappingURL=query.d.ts.map