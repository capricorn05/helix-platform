// Simplified, working renderer
import { readFileSync } from "fs";
import type { Route } from "./router";

export function renderRoute(
    route: Route,
    _params: Record<string, string>,
    layout?: Route
): string {
    try {
        // Read page content
        const pageContent = readFileSync(route.file, "utf-8");
        const pageMatch = pageContent.match(/return\s*\(([\s\S]*?)\)\s*;/);
        if (!pageMatch) return renderError("Could not parse page");

        let pageHtml = processJSX(pageMatch[1].trim());

        // If no layout, return wrapped page
        if (!layout) {
            return wrapHTML(pageHtml, route.path);
        }

        // Read layout
        const layoutContent = readFileSync(layout.file, "utf-8");
        const layoutMatch = layoutContent.match(/return\s*\(([\s\S]*?)\)\s*;/);
        if (!layoutMatch) return renderError("Could not parse layout");

        let layoutHtml = layoutMatch[1].trim();
        const hasFullHTML = /<html/i.test(layoutHtml);

        // Replace Outlet with page content - SIMPLE AND DIRECT
        layoutHtml = layoutHtml.replace(/<Outlet\s*\/?>/gi, pageHtml);

        // Process the layout JSX
        layoutHtml = processJSX(layoutHtml);

        // If layout has full HTML, return it directly
        if (hasFullHTML) {
            if (!layoutHtml.includes("data-hx=\"hrp\"")) {
                layoutHtml = layoutHtml.replace("</body>", `  <script type="application/helix+json" data-hx="hrp">
{"v":1,"buildId":"dev","scopes":[]}
  </script>
</body>`);
            }
            if (!layoutHtml.trim().startsWith("<!DOCTYPE")) {
                layoutHtml = "<!DOCTYPE html>\n" + layoutHtml;
            }
            return layoutHtml;
        }

        return wrapHTML(layoutHtml, route.path);
    } catch (error) {
        return renderError(String(error));
    }
}

function processJSX(jsx: string): string {
    // Process self-closing tags
    jsx = jsx.replace(/<(\w+)([^>]*)\s*\/>/g, (_match, tag, attrs) => {
        attrs = processAttrs(attrs);
        return `<${tag}${attrs}></${tag}>`;
    });
    // Process opening tags
    jsx = jsx.replace(/<(\w+)([^>]*)>/g, (_match, tag, attrs) => {
        attrs = processAttrs(attrs);
        return `<${tag}${attrs}>`;
    });
    // Process closing tags
    jsx = jsx.replace(/<\/(\w+)>/g, "</$1>");
    // Handle expressions
    jsx = jsx.replace(/\{([^}]+)\}/g, (_match, expr) => {
        if (expr.includes("()")) {
            const funcName = expr.match(/(\w+)\(\)/)?.[1];
            return `<span style="background: #e3f2fd; padding: 2px 6px; border-radius: 3px; font-family: monospace; font-size: 0.9em;">{${funcName}()}</span>`;
        }
        return `<span style="background: #fff3cd; padding: 2px 6px; border-radius: 3px; font-family: monospace; font-size: 0.9em;">{${expr.trim()}}</span>`;
    });
    return jsx.replace(/\n\s+/g, "\n").trim();
}

function processAttrs(attrs: string): string {
    attrs = attrs.replace(/className=/g, "class=");
    attrs = attrs.replace(/charSet=/g, "charset=");
    attrs = attrs.replace(/\{[^}]+\}/g, "");
    return attrs ? " " + attrs.trim() : "";
}

function wrapHTML(content: string, route: string): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Helix - ${route}</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 1200px; margin: 0 auto; padding: 2rem; }
    button { background: #0070f3; color: white; border: none; padding: 0.5rem 1rem; border-radius: 4px; cursor: pointer; }
  </style>
</head>
<body>
  ${content}
  <script type="application/helix+json" data-hx="hrp">
{"v":1,"buildId":"dev","scopes":[]}
  </script>
</body>
</html>`;
}

function renderError(message: string): string {
    return wrapHTML(`<div style="background: #fee; border: 1px solid #fcc; padding: 1rem;"><h2>Error</h2><p>${message}</p></div>`, "Error");
}
