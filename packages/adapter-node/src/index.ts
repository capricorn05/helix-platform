import type { ServerContext } from "@helix/server";
import { createServerContext } from "@helix/server";

export interface NodeAdapterOptions {
    staticDir?: string;
    trustProxy?: boolean;
    port?: number;
}

export interface NodeRequest {
    method?: string;
    url?: string;
    headers: Record<string, string | string[] | undefined>;
    on(event: "data", listener: (chunk: Uint8Array) => void): void;
    on(event: "end", listener: () => void): void;
    on(event: "error", listener: (err: Error) => void): void;
}

export interface NodeResponse {
    statusCode: number;
    setHeader(name: string, value: string): void;
    write(chunk: Uint8Array): void;
    end(): void;
}

export function createNodeHandler(
    app: (ctx: ServerContext) => Promise<Response>,
    _options: NodeAdapterOptions = {}
) {
    return async (req: NodeRequest, res: NodeResponse) => {
        // Convert Node request to Web Request
        const host = req.headers.host || "localhost";
        const url = `http://${host}${req.url || "/"}`;
        const headers = new Headers();
        Object.entries(req.headers).forEach(([key, value]) => {
            if (value) {
                headers.set(key, Array.isArray(value) ? value.join(", ") : value);
            }
        });

        const body = req.method !== "GET" && req.method !== "HEAD"
            ? await streamToBuffer(req)
            : null;

        const request = new Request(url, {
            method: req.method || "GET",
            headers,
            body: body ? new Uint8Array(body) : null
        });

        // Create server context
        const env = (typeof globalThis !== "undefined" && (globalThis as any).process?.env) || {};
        const ctx = createServerContext(request, {
            env: env as Record<string, string>
        });

        // Execute app
        const response = await app(ctx);

        // Convert Web Response to Node response
        res.statusCode = response.status;
        response.headers.forEach((value, key) => {
            res.setHeader(key, value);
        });

        if (response.body) {
            const reader = response.body.getReader();
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                res.write(value);
            }
        }
        res.end();
    };
}

function streamToBuffer(stream: NodeRequest): Promise<Uint8Array> {
    return new Promise((resolve, reject) => {
        const chunks: Uint8Array[] = [];
        stream.on("data", (chunk: Uint8Array) => chunks.push(chunk));
        stream.on("end", () => {
            const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
            const result = new Uint8Array(totalLength);
            let offset = 0;
            for (const chunk of chunks) {
                result.set(chunk, offset);
                offset += chunk.length;
            }
            resolve(result);
        });
        stream.on("error", reject);
    });
}
