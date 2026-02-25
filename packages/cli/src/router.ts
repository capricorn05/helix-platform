import { readdirSync, existsSync } from "fs";
import { join, resolve, relative } from "path";

export interface Route {
    path: string;
    pattern: string;
    file: string;
    type: "page" | "layout" | "loading" | "error";
    params: string[];
}

export function findRoutes(appDir: string = "app/routes"): Route[] {
    const routes: Route[] = [];
    const fullPath = resolve(process.cwd(), appDir);

    if (!existsSync(fullPath)) {
        return routes;
    }

    function scanDir(dir: string, basePath: string = ""): void {
        const entries = readdirSync(dir, { withFileTypes: true });

        for (const entry of entries) {
            const fullEntryPath = join(dir, entry.name);
            // const relativePath = relative(fullPath, fullEntryPath); // TODO: Use when needed

            if (entry.isDirectory()) {
                // Recursively scan subdirectories
                scanDir(fullEntryPath, basePath);
            } else if (entry.isFile() && entry.name.match(/^\+.*\.tsx?$/)) {
                const match = entry.name.match(/^\+(page|layout|loading|error)\.tsx?$/);
                if (match) {
                    const type = match[1] as "page" | "layout" | "loading" | "error";
                    const dirPath = relative(fullPath, dir) || ".";

                    // Convert file path to URL pattern
                    let pattern = dirPath === "." ? "/" : `/${dirPath}`;

                    // Handle dynamic segments [id] -> :id
                    pattern = pattern.replace(/\[([^\]]+)\]/g, ":$1");

                    // Remove trailing slashes except root
                    if (pattern !== "/" && pattern.endsWith("/")) {
                        pattern = pattern.slice(0, -1);
                    }

                    routes.push({
                        path: pattern,
                        pattern,
                        file: fullEntryPath,
                        type,
                        params: extractParams(pattern)
                    });
                }
            }
        }
    }

    scanDir(fullPath);
    return routes.sort((a, b) => {
        // Sort by specificity (more specific first)
        const aDepth = a.path.split("/").length;
        const bDepth = b.path.split("/").length;
        if (aDepth !== bDepth) return bDepth - aDepth;
        return a.path.localeCompare(b.path);
    });
}

function extractParams(pattern: string): string[] {
    const matches = pattern.matchAll(/:(\w+)/g);
    return Array.from(matches, (m) => m[1]);
}

export function matchRoute(routes: Route[], url: string): { route: Route; params: Record<string, string> } | null {
    const urlPath = url.split("?")[0]; // Remove query string

    for (const route of routes) {
        // Only actual pages participate in URL matching. Layouts/loading/error
        // are attached to pages but should never be matched as standalone routes.
        if (route.type !== "page") continue;

        const params: Record<string, string> = {};
        const patternParts = route.pattern.split("/").filter(Boolean);
        const urlParts = urlPath.split("/").filter(Boolean);

        if (patternParts.length !== urlParts.length && route.pattern !== "/") {
            continue;
        }

        let matches = true;
        for (let i = 0; i < patternParts.length; i++) {
            const patternPart = patternParts[i];
            const urlPart = urlParts[i];

            if (patternPart.startsWith(":")) {
                // Dynamic segment
                const paramName = patternPart.slice(1);
                params[paramName] = urlPart;
            } else if (patternPart !== urlPart) {
                matches = false;
                break;
            }
        }

        if (matches) {
            return { route, params };
        }
    }

    return null;
}
