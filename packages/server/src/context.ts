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

export function createServerContext(
  request: Request,
  options: {
    env?: Record<string, string>;
    cache?: Cache;
    kv?: unknown;
    db?: unknown;
  } = {}
): ServerContext {
  const url = new URL(request.url);
  const headers = request.headers;

  // Simple cookie jar implementation
  const cookieJar: CookieJar = {
    get: (name: string) => {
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
