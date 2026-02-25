export function query(fn, options = {}) {
    const id = `query:${fn.name || "anonymous"}`;
    const { cache = "user", ttlMs = 10_000, tags: _tags = () => [], codecIn, codecOut } = options;
    const queryFn = async (input, ctx) => {
        // Decode input if codec provided
        const decodedInput = codecIn ? codecIn.decode(input) : input;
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
    queryFn.use = (input) => {
        // Client-side hook implementation
        // This would integrate with the query cache
        throw new Error("Query.use() must be called on the client");
    };
    return queryFn;
}
//# sourceMappingURL=query.js.map