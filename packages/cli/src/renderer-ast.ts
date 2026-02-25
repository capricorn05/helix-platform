/**
 * AST-based Renderer using @helix/compiler
 * 
 * This replaces the regex-based renderer with a proper AST compiler
 * that uses the TypeScript Compiler API for robust TSX parsing.
 */

import { readFileSync } from "fs";
import type { Route } from "./router";
import { compile } from "@helix/compiler";
import { embedHRP } from "@helix/compiler";

const OUTLET_REGEX = /<Outlet\s*\/?>/gi;
const OUTLET_ESCAPED_REGEX = /&lt;Outlet\s*\/?&gt;/gi;

/**
 * Render a route using the AST compiler
 */
export function renderRoute(route: Route, _params: Record<string, string>, layout?: Route): string {
    try {
        // Read the page file
        const pageSource = readFileSync(route.file, "utf-8");
        
        // Compile the page component
        const pageTemplate = compile(pageSource, "dev");
        
        // Extract HTML and HRP
        let pageHtml = pageTemplate.html;
        const pageHRP = pageTemplate.hrp;
        
        // Remove any Outlet tags from page HTML (shouldn't be there, but just in case)
        pageHtml = pageHtml.replace(/<Outlet\s*\/?>/gi, "");
        
        // If no layout, wrap with basic HTML structure and embed HRP
        if (!layout) {
            return wrapWithHTML(pageHtml, pageHRP);
        }
        
        // Read and compile layout
        const layoutSource = readFileSync(layout.file, "utf-8");
        const layoutTemplate = compile(layoutSource, "dev");
        let layoutHtml = layoutTemplate.html;
        
        // Debug: log layout HTML to see what we're working with
        // console.log("Layout HTML:", layoutHtml.substring(0, 500));
        
        // Replace <Outlet /> with page content
        // The compiler preserves <Outlet /> as text, so we need to find and replace it
        // Try multiple patterns to catch all variations
        let finalHtml = layoutHtml;
        
        // Pattern 1: Standard <Outlet /> or <Outlet/>
        OUTLET_REGEX.lastIndex = 0;
        if (OUTLET_REGEX.test(layoutHtml)) {
            OUTLET_REGEX.lastIndex = 0;
            finalHtml = layoutHtml.replace(OUTLET_REGEX, pageHtml);
        }
        
        // Pattern 2: Escaped &lt;Outlet /&gt;
        OUTLET_ESCAPED_REGEX.lastIndex = 0;
        if (OUTLET_ESCAPED_REGEX.test(finalHtml)) {
            OUTLET_ESCAPED_REGEX.lastIndex = 0;
            finalHtml = finalHtml.replace(OUTLET_ESCAPED_REGEX, pageHtml);
        }
        
        // Pattern 3: With newlines/whitespace variations
        const outletVariations = [
            /<Outlet\s*\/>/g,
            /<Outlet\s*\/\s*>/g,
            /\n\s*<Outlet\s*\/>\s*\n/g,
            /&lt;Outlet\s*\/&gt;/g
        ];
        
        for (const pattern of outletVariations) {
            pattern.lastIndex = 0;
            if (pattern.test(finalHtml)) {
                pattern.lastIndex = 0;
                finalHtml = finalHtml.replace(pattern, pageHtml);
            }
        }
        
        // Final cleanup: remove any remaining Outlet tags (multiple passes to catch all)
        for (let i = 0; i < 5; i++) {
            finalHtml = finalHtml.replace(/<Outlet\s*\/?>/gi, "");
            finalHtml = finalHtml.replace(/&lt;Outlet\s*\/?&gt;/gi, "");
            finalHtml = finalHtml.replace(/<\/Outlet>/gi, "");
            finalHtml = finalHtml.replace(/&lt;\/Outlet&gt;/gi, "");
            // Also remove with newlines
            finalHtml = finalHtml.replace(/\n\s*<Outlet\s*\/?>\s*\n/gi, "\n");
            finalHtml = finalHtml.replace(/\n\s*<\/Outlet>\s*\n/gi, "\n");
        }
        
        // Merge HRP from both layout and page
        const mergedHRP = mergeHRP(layoutTemplate.hrp, pageHRP);
        
        // Embed HRP and add client script
        const hrpScript = embedHRP(mergedHRP);
        const clientScript = '<script src="/_hx/client.js"></script>';
        
        // Check if HRP is already in the HTML (from compiler output)
        // If not, add it. Always add client script.
        if (!finalHtml.includes('data-hx="hrp"')) {
            finalHtml = finalHtml + '\n' + hrpScript;
        }
        
        // Always add client script at the end - force it
        finalHtml = finalHtml + '\n' + clientScript;
        
        return finalHtml;
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return errorPage(`Compilation Error: ${errorMessage}`);
    }
}

/**
 * Wrap HTML with basic structure and embed HRP
 */
function wrapWithHTML(html: string, hrp: any): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Helix App</title>
</head>
<body>
${html}
${embedHRP(hrp)}
<script src="/_hx/client.js"></script>
</body>
</html>`;
}

/**
 * Merge HRP from layout and page
 */
function mergeHRP(layoutHRP: any, pageHRP: any): any {
    // Combine scopes from both
    const mergedScopes = [...(layoutHRP.scopes || []), ...(pageHRP.scopes || [])];
    
    return {
        v: pageHRP.v || layoutHRP.v || 1,
        buildId: pageHRP.buildId || layoutHRP.buildId || "dev",
        scopes: mergedScopes
    };
}

/**
 * Error page template
 */
function errorPage(message: string): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Error - Helix App</title>
  <style>
    body {
      font-family: system-ui, sans-serif;
      max-width: 800px;
      margin: 0 auto;
      padding: 2rem;
    }
    .error {
      background: #fee;
      border: 1px solid #fcc;
      border-radius: 8px;
      padding: 1rem;
      color: #c00;
    }
  </style>
</head>
<body>
  <div class="error">
    <h1>Rendering Error</h1>
    <p>${escapeHtml(message)}</p>
  </div>
</body>
</html>`;
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
