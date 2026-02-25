export interface CookieJar {
    get(name: string): string | undefined;
    set(name: string, value: string, options?: CookieOptions): void;
    delete(name: string): void;
}
export interface CookieOptions {
    maxAge?: number;
    expires?: Date;
    domain?: string;
    path?: string;
    secure?: boolean;
    httpOnly?: boolean;
    sameSite?: "strict" | "lax" | "none";
}
export interface Session {
    userId?: string;
    [key: string]: any;
}
export interface ServerContext {
    request: Request;
    url: URL;
    headers: Headers;
    cookies: CookieJar;
    session: Session;
    tenant?: string;
    locale?: string;
    env?: Record<string, string>;
    cache?: Cache;
    kv?: unknown;
    db?: unknown;
}
export declare function createServerContext(request: Request, options?: {
    env?: Record<string, string>;
    cache?: Cache;
    kv?: unknown;
    db?: unknown;
}): ServerContext;
//# sourceMappingURL=context.d.ts.map