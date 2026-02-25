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
export declare function action<TInput, TOutput>(fn: (args: {
    input: TInput;
    ctx: ServerContext;
}) => Promise<TOutput>, options?: ActionOptions<TInput, TOutput>): Action<TInput, TOutput>;
//# sourceMappingURL=action.d.ts.map