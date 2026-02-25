import type { ServerContext } from "./context";
import type { Query } from "./query";
import type { Action } from "./action";

export interface RPCRequest {
  v: number;
  kind: "query" | "action" | "task";
  id: string;
  input: any;
  meta?: {
    traceId?: string;
    idempotencyKey?: string;
  };
}

export interface RPCResponse {
  ok: boolean;
  data?: any;
  error?: string;
  meta?: {
    cache?: "hit" | "miss";
    tags?: string[];
  };
}

export class RPCHandler {
  private queries = new Map<string, Query<any, any>>();
  private actions = new Map<string, Action<any, any>>();

  registerQuery(id: string, query: Query<any, any>) {
    this.queries.set(id, query);
  }

  registerAction(id: string, action: Action<any, any>) {
    this.actions.set(id, action);
  }

  async handle(request: RPCRequest, ctx: ServerContext): Promise<RPCResponse> {
    try {
      switch (request.kind) {
        case "query": {
          const query = this.queries.get(request.id);
          if (!query) {
            return { ok: false, error: `Query not found: ${request.id}` };
          }
          const data = await query(request.input, ctx);
          return { ok: true, data };
        }
        case "action": {
          const action = this.actions.get(request.id);
          if (!action) {
            return { ok: false, error: `Action not found: ${request.id}` };
          }
          const data = await action(request.input, ctx);
          return { ok: true, data };
        }
        default:
          return { ok: false, error: `Unknown RPC kind: ${request.kind}` };
      }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }
}

export const rpcHandler = new RPCHandler();
