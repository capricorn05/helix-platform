export function createServerContext(request, options = {}) {
    const url = new URL(request.url);
    const headers = request.headers;
    // Simple cookie jar implementation
    const cookieJar = {
        get: (name) => {
            const cookies = headers.get("cookie") || "";
            const match = cookies.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
            return match ? decodeURIComponent(match[1]) : undefined;
        },
        set: () => {
            // Would be handled by response headers
        },
        delete: () => {
            // Would be handled by response headers
        }
    };
    return {
        request,
        url,
        headers,
        cookies: cookieJar,
        session: {}, // Would be populated from auth middleware
        env: options.env,
        cache: options.cache,
        kv: options.kv,
        db: options.db
    };
}
//# sourceMappingURL=context.js.map