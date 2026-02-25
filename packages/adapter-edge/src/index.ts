import type { ServerContext } from "@helix/server";
import { createServerContext } from "@helix/server";

export interface EdgeAdapterOptions {
  env?: (env: any) => any;
  cache?: (ctx: any) => Cache | undefined;
}

export function createEdgeHandler(
  app: (ctx: ServerContext) => Promise<Response>,
  options: EdgeAdapterOptions = {}
) {
  return {
    async fetch(request: Request, env?: any, ctx?: any): Promise<Response> {
      const serverContext = createServerContext(request, {
        env: options.env ? options.env(env) : env,
        cache: options.cache && ctx ? options.cache(ctx) : undefined
      });

      return app(serverContext);
    }
  };
}
