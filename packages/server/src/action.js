export function action(fn, options = {}) {
    const id = `action:${fn.name || "anonymous"}`;
    const { idempotency = "optional", csrf = true, invalidates = () => [], optimistic: _optimistic, codecIn, codecOut } = options;
    const actionFn = async (input, ctx) => {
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
        const decodedInput = codecIn ? codecIn.decode(input) : input;
        // Execute action
        const result = await fn({ input: decodedInput, ctx });
        // Encode output if codec provided
        const _encodedResult = codecOut ? codecOut.encode(result) : result;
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
    actionFn.use = () => {
        // Client-side hook implementation
        throw new Error("Action.use() must be called on the client");
    };
    return actionFn;
}
//# sourceMappingURL=action.js.map