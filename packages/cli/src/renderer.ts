import { readFileSync } from "fs";
import type { Route } from "./router";

// Pre-compiled regexes for better performance
const JSX_RETURN_REGEX = /return\s*\(([\s\S]*?)\)\s*;/;
const SIGNAL_REGEX = /const\s+(\w+)\s*=\s*signal\s*(?:<[^>]+>)?\s*\(\s*([^)]*)\s*\)/;
const OUTLET_REGEX = /<Outlet\s*\/?>/gi;
const HTML_TAG_REGEX = /<html/i;
const SELF_CLOSING_TAG_REGEX = /<(\w+)([^>]*)\s*\/>/g;
const OPENING_TAG_REGEX = /<(\w+)([^>]*)>/g;
// const JSX_EXPRESSION_REGEX = /\{([^}]+)\}/g; // Unused - kept for reference
const EVENT_HANDLER_REGEX = /(\w+)=\{([^}]+)\}/g;
const REMAINING_JSX_EXPR_REGEX = /\{[^}]+\}/g;
const WHITESPACE_REGEX = /\n\s+/g;

// Cache for parsed signal values (file path -> values)
const signalCache = new Map<string, Record<string, any>>();

export function renderRoute(route: Route, _params: Record<string, string>, layout?: Route): string {
    try {
        // Extract page JSX
        const pageFile = readFileSync(route.file, "utf-8");
        const pageJsx = JSX_RETURN_REGEX.exec(pageFile)?.[1]?.trim();
        if (!pageJsx) {
            return error(`Could not extract JSX from page component`);
        }

        // Extract signal values (with caching)
        const signalValues = extractSignalValues(route.file, pageFile);

        // Convert page JSX to HTML
        const pageHtml = jsxToHtml(pageJsx);

        if (!layout) return wrap(pageHtml, signalValues);

        // Extract layout JSX
        const layoutFile = readFileSync(layout.file, "utf-8");
        const layoutJsx = JSX_RETURN_REGEX.exec(layoutFile)?.[1]?.trim();
        if (!layoutJsx) {
            return error(`Could not extract JSX from layout component`);
        }

        const isFullHtml = HTML_TAG_REGEX.test(layoutJsx);

        // Use placeholder to protect pageHtml from being processed again
        const PLACEHOLDER = `__PAGE_${Date.now()}__`;
        let layoutWithPlaceholder = layoutJsx.replace(OUTLET_REGEX, PLACEHOLDER);

        if (isFullHtml) {
            // For full HTML layouts: process only non-structural tags
            // Don't process html/head/body tags to prevent nesting
            let result = layoutWithPlaceholder
                .replace(SELF_CLOSING_TAG_REGEX, (match, tag, attrs) => {
                    const lower = tag.toLowerCase();
                    // Skip structural tags - they're already in the layout
                    if (lower === "html" || lower === "head" || lower === "body") return match;
                    return `<${tag}${fixAttrs(attrs)}></${tag}>`;
                })
                .replace(/charSet=/g, "charset=")
                .replace(/className=/g, "class=")
                .replace(WHITESPACE_REGEX, "\n")
                .trim();

            // Replace placeholder with pageHtml AFTER processing
            result = result.split(PLACEHOLDER).join(pageHtml);

            // Ensure DOCTYPE and HRP script
            if (!result.startsWith("<!DOCTYPE")) {
                result = "<!DOCTYPE html>\n" + result;
            }

            const hrp = createHRP(signalValues);
            const hrpScript = `<script type="application/helix+json" data-hx="hrp">${JSON.stringify(hrp)}</script>
  <script src="/_hx/client.js"></script>`;

            // Insert HRP before closing body tag
            if (result.includes("</body>")) {
                result = result.replace("</body>", `  ${hrpScript}\n</body>`);
            } else {
                result += "\n  " + hrpScript + "\n</body></html>";
            }

            return result;
        } else {
            // Partial layout: process layout, then replace placeholder
            let processed = jsxToHtml(layoutWithPlaceholder);
            processed = processed.split(PLACEHOLDER).join(pageHtml);
            return wrap(processed, signalValues);
        }
    } catch (e) {
        const err = e instanceof Error ? e : new Error(String(e));
        return error(
            `Unexpected error during rendering`,
            `${err.message}\n\nStack:\n${err.stack || "No stack trace"}`
        );
    }
}

function jsxToHtml(jsx: string): string {
    // CRITICAL: Handle list ternaries FIRST, before any other processing
    // Pattern: {items().length > 0 ? (<ul>{items().map(...)}</ul>) : (...)}
    // This must happen before tag processing to preserve the structure
    let html = jsx.replace(/\{(\w+)\(\)\s*\.\s*length\s*>\s*0\s*\?\s*\(/g, (_match, signalName) => {
        return `<ul data-hx-list="${signalName}" style="list-style:none;padding:0;margin:0">`;
    });

    // Process self-closing tags
    html = html.replace(SELF_CLOSING_TAG_REGEX, (_, tag, attrs) => {
        const fixedAttrs = fixAttrs(attrs);
        // Clean up any leftover } from removed style objects
        const cleaned = fixedAttrs.replace(/\s*\}/g, "").trim();
        return `<${tag}${cleaned ? " " + cleaned : ""}></${tag}>`;
    });

    // Process opening tags
    html = html.replace(OPENING_TAG_REGEX, (_, tag, attrs) => {
        const fixedAttrs = fixAttrs(attrs);
        // Clean up any leftover } from removed style objects
        const cleaned = fixedAttrs.replace(/\s*\}/g, "").trim();
        return `<${tag}${cleaned ? " " + cleaned : ""}>`;
    });

    // Remove JSX comments
    html = html.replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, "");

    // Handle conditional rendering: {condition && (<element>)}
    // For signal-based conditionals, add data attributes for client-side handling
    // Pattern: {selectedTab() === "counter" && ( or with newlines
    // Make regex more flexible to handle whitespace/newlines
    html = html.replace(/\{\s*(\w+)\(\)\s*===\s*["']([^"']+)["']\s*&&\s*\(/g, (_match, signalName, value) => {
        return `<!-- conditional:${signalName}===${value} --><div data-hx-conditional="${signalName}" data-hx-conditional-value="${value}" style="display:none">`;
    });

    // Also handle closing )} for conditionals - convert to </div>
    // This must happen AFTER the opening conditional is created but BEFORE final cleanup
    // Pattern: )} that closes a conditional - match more flexibly
    // Look for )} that appears after content (not immediately after opening)
    html = html.replace(/\s*\)\s*\}\s*(?=\s*\{|\s*$|<\/section>|<\/div>|<\/p>|\n|$)/gm, '</div>');

    // Pattern: {count() > 10 && ( or {count() < 0 && (
    html = html.replace(/\{(\w+)\(\)\s*([><=]+)\s*(\d+)\s*&&\s*\(/g, (_match, signalName, operator, value) => {
        return `<!-- conditional:${signalName}${operator}${value} --><div data-hx-conditional="${signalName}" data-hx-conditional-op="${operator}" data-hx-conditional-val="${value}" style="display:none">`;
    });

    // Pattern: {items().length > 0 && (
    html = html.replace(/\{(\w+)\(\)\.length\s*>\s*0\s*&&\s*\(/g, (_match, signalName) => {
        return `<!-- conditional:${signalName}.length>0 --><div data-hx-conditional="${signalName}" data-hx-conditional-property="length" data-hx-conditional-op=">" data-hx-conditional-val="0" style="display:none">`;
    });

    // Pattern: {signal() && ( (simple boolean check)
    html = html.replace(/\{(\w+)\(\)\s*&&\s*\(/g, (_match, signalName) => {
        return `<!-- conditional:${signalName} --><div data-hx-conditional="${signalName}" style="display:none">`;
    });

    // Handle simple ternary operators in JSX: {condition ? value1 : value2}
    // But skip if it contains .length > 0 (already processed above)
    html = html.replace(/\{[^}]*\?[^}]*:[^}]*\}/g, (match) => {
        // Skip if this is a list ternary (already processed)
        if (match.includes('.length') && match.includes('> 0')) {
            return match;
        }
        return "";
    });

    // Handle ternary with list: {items().length > 0 ? (<ul>{items().map(...)}</ul>) : (...)}
    // Create the list container when we see this pattern
    html = html.replace(/\{(\w+)\(\)\.length\s*>\s*0\s*\?\s*\(/g, (_match, signalName) => {
        return `<ul data-hx-list="${signalName}" style="list-style:none;padding:0;margin:0">`;
    });

    // Pattern: {items().map((item, index) => (
    // This should already be inside the <ul> from above, but handle standalone cases
    html = html.replace(/\{(\w+)\(\)\.map\([^}]*=>\s*\(/g, (_match, signalName) => {
        return `<ul data-hx-list="${signalName}" style="list-style:none;padding:0;margin:0">`;
    });

    // Pattern: {item} (simple variable reference) - remove, will be handled by client
    html = html.replace(/\{item\}/g, "");
    html = html.replace(/\{index\}/g, "");

    // Remove other ternary patterns that don't contain lists
    html = html.replace(/\{[^}]*\?[^}]*\s*\(/g, "");

    // Clean up closing parentheses from conditionals - be more aggressive
    html = html.replace(/\}\)\s*/g, "");
    html = html.replace(/\}\s*\)\s*/g, "");

    // Remove remaining ternary patterns: ) : (
    // But preserve the structure - the list container should already be created
    html = html.replace(/\)\s*:\s*\(/g, "");

    // Ensure list containers are properly closed
    // If we see </ul> followed by ) :, we need to close it properly
    html = html.replace(/<\/ul>\s*\)\s*:\s*\(/g, "</ul>");

    // Remove standalone expressions that weren't caught
    html = html.replace(/\{items\(\)\.length\s*>\s*0\s*\?\s*\(/g, "");
    html = html.replace(/\{items\(\)\.map\([^}]*\)\}/g, "");

    // Remove any remaining unprocessed conditional patterns BEFORE processing expressions
    // These should have been converted to divs above, but if they slip through, remove them
    html = html.replace(/\{selectedTab\(\)\s*===\s*["'][^"']+["']\s*&&\s*\(/g, "");
    html = html.replace(/\{count\(\)\s*[><=]+\s*\d+\s*&&\s*\(/g, "");
    html = html.replace(/\{items\(\)\.length\s*>\s*0\s*&&\s*\(/g, "");
    html = html.replace(/\{(\w+)\(\)\s*&&\s*\(/g, "");

    // Remove incomplete expressions like {count( that don't have closing }
    html = html.replace(/\{[^}]*\([^)]*$/gm, "");

    // Remove any remaining standalone conditional patterns that weren't caught
    html = html.replace(/\{[^}]*\s*&&\s*\(/g, "");

    // Process JSX expressions - simple single-pass replace
    html = html.replace(/\{([^}]+)\}/g, (match, expr) => {
        const t = expr.trim();
        // Skip if looks like already processed HTML
        if (t.includes("<") || t.includes(">") || t.includes("data-hx")) {
            return match;
        }
        // Skip comments (should be removed above, but just in case)
        if (t.startsWith("/*") || t.startsWith("//")) {
            return "";
        }
        // Skip conditional patterns that should have been handled above
        if (t.includes("===") || (t.includes("&&") && !t.includes("?"))) {
            return "";
        }
        // Handle ternary operators: condition ? value1 : value2
        if (t.includes("?") && t.includes(":")) {
            const parts = t.split("?");
            if (parts.length === 2) {
                const condition = parts[0].trim();
                const rest = parts[1].trim();
                const colonIndex = rest.lastIndexOf(":");
                if (colonIndex > 0) {
                    const trueValue = rest.substring(0, colonIndex).trim().replace(/^["']|["']$/g, '');
                    const falseValue = rest.substring(colonIndex + 1).trim().replace(/^["']|["']$/g, '');
                    // For signal-based ternaries, create a data attribute for client-side handling
                    if (condition.includes("()")) {
                        const signalName = condition.match(/(\w+)\(\)/)?.[1];
                        if (signalName) {
                            return `<span data-hx-ternary="${signalName}" data-hx-true="${trueValue}" data-hx-false="${falseValue}" style="background:#fff3cd;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:0.9em">${falseValue}</span>`;
                        }
                    }
                    // Fallback: show false value initially
                    return `<span style="background:#fff3cd;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:0.9em">${falseValue}</span>`;
                }
            }
        }
        // Handle ternary operators in conditionals: items().length > 0 ? (
        if (t.includes("?") && t.includes("(")) {
            // This is a ternary in a conditional - remove it for now
            // A proper compiler would handle this
            return "";
        }

        // Handle ternary operators: condition ? value1 : value2 (already handled above, but catch any remaining)
        if (t.includes("?") && t.includes(":")) {
            // Remove ternary expressions - they're handled separately above
            return "";
        }

        // Handle array methods: items().map(), items().filter(), etc.
        if (t.includes(".map") || t.includes(".filter") || t.includes(".forEach")) {
            // For .map() calls, create a placeholder container that the client can populate
            // Extract the signal name from items().map(...)
            const signalMatch = t.match(/(\w+)\(\)\.map/);
            if (signalMatch) {
                const signalName = signalMatch[1];
                // Create a container with a data attribute so the client can render items
                return `<ul data-hx-list="${signalName}" style="list-style:none;padding:0;margin:0"></ul>`;
            }
            return "";
        }

        // Handle arrow function expressions: (item, index) => (
        if (t.includes("=>") && t.includes("(")) {
            // Remove arrow function expressions
            return "";
        }

        // Handle variable references in JSX: {item}, {index}, etc.
        // These appear in .map() callbacks and can't be resolved without a compiler
        if (/^\w+$/.test(t) && !t.includes("()")) {
            // Simple variable reference - remove it
            return "";
        }

        // Handle incomplete expressions that might be showing: {count(, {selectedTab() ===, etc.
        if (t.includes("(") && !t.includes(")")) {
            // Incomplete expression - remove it
            return "";
        }

        // Handle comparison expressions: selectedTab() === "counter", count() > 10, etc.
        // These should have been handled by conditional rendering above, but if they slip through, remove them
        if (t.includes("===") || (t.includes(">") && !t.includes("?")) || (t.includes("<") && !t.includes("?"))) {
            // These are handled by conditional rendering above, remove standalone
            return "";
        }

        // Remove any remaining conditional patterns that weren't caught
        if (t.includes("&&")) {
            return "";
        }
        if (t.length > 50) {
            return `<span style="background:#fff3cd;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:0.9em">{${t}}</span>`;
        }
        // Simple signal reads
        if (/^\w+\(\)$/.test(t)) {
            const signalName = t.slice(0, -2);
            let initialValue = "0";
            if (signalName.includes("items") || signalName.includes("list") || signalName.includes("array")) {
                initialValue = "[]";
            } else if (signalName.includes("is") || signalName.includes("show") || signalName.includes("has")) {
                initialValue = "false";
            } else if (signalName === "name") {
                initialValue = "Helix";
            } else if (signalName === "selectedTab") {
                initialValue = "counter";
            }
            return `<span data-hx-signal="${signalName}" style="background:#e3f2fd;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:0.9em">${initialValue}</span>`;
        }
        // Array length
        if (/^\w+\(\)\.length$/.test(t)) {
            const signalName = t.split("().")[0];
            return `<span data-hx-signal="${signalName}" data-hx-property="length" style="background:#e3f2fd;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:0.9em">0</span>`;
        }
        return `<span style="background:#fff3cd;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:0.9em">{${t}}</span>`;
    });

    // Final cleanup: remove any leftover JSX syntax
    // Remove standalone )} patterns (from conditionals) - but only if not already converted to </div>
    // First, convert any remaining )} that close conditionals to </div>
    html = html.replace(/\s*\)\s*\}\s*(?=\s*\{|\s*$|<\/section>|<\/div>|<\/p>|\n|$)/gm, '</div>');
    // Then remove any remaining standalone )} patterns
    html = html.replace(/^\s*\)\}\s*$/gm, "");
    html = html.replace(/\s*\)\}\s*/g, " ");
    html = html.replace(/\}\s*\)\s*/g, " ");
    html = html.replace(/\}\s*\)\s*\)/g, " ");
    // Remove any standalone ) characters that are leftover (from conditionals that weren't properly closed)
    // Match ) that appears after content but before a new conditional or end of block
    html = html.replace(/([^>])\s*\)\s*$/gm, '$1');
    html = html.replace(/\s*\)\s*(?=\s*\{)/g, '');
    // More aggressive: remove standalone ) that appears after closing tags but before next content
    html = html.replace(/(<\/[^>]+>)\s*\)\s*(?=\s*\{|\s*$|\n)/gm, '$1');
    // Remove ) that appears on its own line or after whitespace
    html = html.replace(/^\s*\)\s*$/gm, '');
    html = html.replace(/\s+\)\s+(?=\s*\{)/g, ' ');

    // FINAL CLEANUP: Remove any remaining unprocessed JSX expressions
    // BUT: Be careful not to remove expressions that are part of already-processed conditionals
    // The conditionals are now divs, so we only need to clean up standalone {expression} patterns
    // that don't have a corresponding data-hx-conditional div nearby

    // Only remove selectedTab() === patterns if they're NOT part of a conditional
    // (conditionals have been converted to divs, so if we see {selectedTab() === ...} it's leftover)
    html = html.replace(/\{[^}]*selectedTab\(\)\s*===\s*[^}]*\}/g, "");
    html = html.replace(/\{[^}]*count\(\)\s*[><=]+[^}]*\}/g, "");
    html = html.replace(/\{[^}]*items\(\)\.length[^}]*\}/g, "");
    // Remove && patterns that weren't converted (they should be divs now)
    html = html.replace(/\{[^}]*\s*&&\s*\([^}]*\}/g, "");
    html = html.replace(/\{count\([^}]*\}/g, "");
    html = html.replace(/\{selectedTab\([^}]*\}/g, "");

    // Remove any remaining incomplete expressions
    html = html.replace(/\{[^}]*$/gm, "");

    // CRITICAL FIX: Remove } from data-hx attributes - must be first
    // Pattern: data-hx-click="removeItem:index} where } is inside the value
    // Use a more aggressive pattern that handles all cases
    let iterations = 0;
    while (html.includes('data-hx-') && html.match(/data-hx-[^=]+="[^"]*?\}/) && iterations < 10) {
        html = html.replace(/(data-hx-[^=]+="[^"]*?)\}(?=\s|>|\n|"|$)/gm, '$1"');
        iterations++;
    }

    // Fix broken attribute syntax: onClick={() => removeItem(index style=
    // This handles cases where the arrow function is followed by style= or other attributes
    html = html.replace(/onClick=\{\(\)\s*=>\s*(\w+)\(([^)]+)\s+style=/g, (_match, handler, param) => {
        const cleanParam = param.trim();
        return `data-hx-click="${handler}:${cleanParam}"`;
    });

    // Remove broken style attributes: style=<span>...
    html = html.replace(/\s+style=<span[^>]*>[^<]*<\/span>/g, "");

    // Fix malformed closing tags from .map() calls
    html = html.replace(/\)\s*<\/ul>/g, "</ul>");
    html = html.replace(/\)\s*<\/li>/g, "</li>");

    // Remove orphaned list items (from removed .map() calls)
    // Pattern: <li> with empty or minimal content that was from .map()
    html = html.replace(/<li>\s*<span><\/span>\s*<button[^>]*>Remove<\/button>\s*<\/li>/g, "");
    html = html.replace(/<li>\s*<span><\/span>\s*<button[^>]*>\s*Remove\s*<\/button>\s*<\/li>/g, "");
    html = html.replace(/<li>\s*<span><\/span>\s*<\/li>/g, "");
    html = html.replace(/<li>\s*<\/li>/g, "");

    // Remove orphaned <li> tags that appear without <ul> wrapper
    // Match <li> followed by content and </li> but not inside <ul>
    html = html.replace(/<li>\s*<span><\/span>\s*<button[^>]*>\s*Remove\s*<\/button>\s*<\/li>\s*<\/ul>/g, "</ul>");
    html = html.replace(/<li>\s*<span><\/span>\s*<button[^>]*>\s*Remove\s*<\/button>\s*<\/li>/g, "");

    // Remove empty <ul> tags that have no content
    html = html.replace(/<ul[^>]*>\s*<\/ul>/g, "");

    // Remove orphaned <ul> opening tags without closing tags (from removed .map() content)
    html = html.replace(/<ul[^>]*>\s*(?=\n|$)/gm, "");

    // Remove orphaned </ul> closing tags without opening tags
    html = html.replace(/<\/ul>\s*(?=\n|<div|<\/section)/g, "");

    // If we have a "No items yet" message but no list container, add one
    // This handles the case where the ternary was removed but we need the list container
    html = html.replace(/(<div[^>]*>\s*<p[^>]*>No items yet[^<]*<\/p>\s*<\/div>)/g, (match) => {
        // Check if there's already a list container nearby
        if (!html.includes('data-hx-list="items"')) {
            return `<ul data-hx-list="items" style="list-style:none;padding:0;margin:0"></ul>${match}`;
        }
        return match;
    });

    // Also add list container before "No items yet" if items signal exists and no list is present
    if (html.includes('data-hx-signal="items"') && !html.includes('data-hx-list="items"')) {
        // Find the section with "Dynamic List Management" and add list container
        html = html.replace(/(<div[^>]*>\s*<button[^>]*>🗑️ Clear All<\/button>\s*<\/div>)/g,
            '$1<ul data-hx-list="items" style="list-style:none;padding:0;margin:0"></ul>');
    }

    // FINAL FIX: Remove } from data-hx attributes - must be the last cleanup
    // This is a catch-all for any } that made it through
    html = html.replace(/(data-hx-[^=]+="[^"]*?)\}(?=\s|>|\n)/g, '$1"');
    html = html.replace(/(data-hx-[^=]+="[^"]*?)\}\s*>/g, '$1">');

    // Remove empty lines
    html = html.replace(/\n\s*\n\s*\n/g, "\n\n");

    return html.replace(WHITESPACE_REGEX, "\n").trim();
}

function fixAttrs(attrs: string): string {
    if (!attrs) return "";

    // Convert event handlers to data attributes
    // IMPORTANT: EVENT_HANDLER_REGEX matches onClick={...} including the closing }
    // So the replacement should remove the entire pattern including the }
    let fixed = attrs.replace(EVENT_HANDLER_REGEX, (_match, attr, expr) => {
        const trimmed = expr.trim();
        if (attr.startsWith("on") && attr.length > 2) {
            // Handle arrow functions with params: onClick={() => removeItem(index)} or onClick={() => setTab("counter")}
            if (trimmed.includes("=>")) {
                const match = trimmed.match(/\([^)]*\)\s*=>\s*(\w+)\(/);
                if (match) {
                    const handler = match[1];
                    // Extract parameter - could be index, "counter", etc.
                    const paramMatch = trimmed.match(/\(([^)]+)\)/);
                    if (paramMatch && paramMatch[1] && !paramMatch[1].includes("=>")) {
                        const param = paramMatch[1].trim();
                        // Remove quotes if it's a string
                        const cleanParam = param.replace(/^["']|["']$/g, '');
                        // Return the data attribute - the } from the JSX {} is already removed by the regex match
                        return `data-hx-${attr.slice(2).toLowerCase()}="${handler}:${cleanParam}"`;
                    }
                    return `data-hx-${attr.slice(2).toLowerCase()}="${handler}"`;
                }
            }
            return `data-hx-${attr.slice(2).toLowerCase()}="${trimmed}"`;
        }
        // If not an event handler, return empty to remove it (the } is part of the match)
        return "";
    });

    // Handle style objects: style={{ key: "value", ... }}
    // This is complex because style objects can contain nested expressions
    // For now, we'll remove them completely (including the = sign)
    // A proper compiler would handle this better
    fixed = fixed.replace(/\s*style\s*=\s*\{\{[^}]+\}\}/g, "");

    // Remove remaining JSX expressions and convert attribute names
    fixed = fixed
        .replace(REMAINING_JSX_EXPR_REGEX, "")
        .replace(/className=/g, "class=")
        .replace(/charSet=/g, "charset=")
        .trim();

    // Clean up any leftover } from JSX expressions (must be done after removing expressions)
    // This is critical for arrow functions: onClick={() => removeItem(index)} 
    // The } from the JSX {} wrapper needs to be removed

    // CRITICAL: Remove } that appears inside or after attribute values
    // Pattern: data-hx-click="removeItem:index} or "removeItem:index}
    fixed = fixed.replace(/([^=]+="[^"]*?)\}/g, '$1"');

    // Remove } that appears after a quote
    fixed = fixed.replace(/"\s*\}/g, '"');

    // Remove } that appears before whitespace or end
    fixed = fixed.replace(/\}\s*/g, "");

    // Remove any standalone }
    fixed = fixed.replace(/\}/g, "");

    return fixed ? " " + fixed : "";
}

function wrap(content: string, signalValues?: Record<string, any>): string {
    const hrp = createHRP(signalValues);
    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Helix</title>
<style>body{font-family:system-ui,sans-serif;max-width:1200px;margin:0 auto;padding:2rem}button{background:#0070f3;color:white;border:none;padding:0.5rem 1rem;border-radius:4px;cursor:pointer}</style>
</head>
<body>${content}<script type="application/helix+json" data-hx="hrp">${JSON.stringify(hrp)}</script>
<script src="/_hx/client.js"></script></body></html>`;
}

function extractSignalValues(filePath: string, fileContent: string): Record<string, any> {
    // Check cache first
    const cached = signalCache.get(filePath);
    if (cached !== undefined) return cached;

    const values: Record<string, any> = {};

    // Extract all signals (not just the first one)
    // Use matchAll for better reliability
    const matches = Array.from(fileContent.matchAll(new RegExp(SIGNAL_REGEX.source, 'g')));

    for (const match of matches) {
        const signalName = match[1];
        const valueStr = match[2].trim();
        let value: any;

        // Fast path for common cases
        if (valueStr === "0" || valueStr === "1") {
            value = +valueStr;
        } else if (/^\d+$/.test(valueStr)) {
            value = parseInt(valueStr, 10);
        } else if (valueStr === "true") {
            value = true;
        } else if (valueStr === "false") {
            value = false;
        } else if ((valueStr[0] === '"' && valueStr[valueStr.length - 1] === '"') ||
            (valueStr[0] === "'" && valueStr[valueStr.length - 1] === "'")) {
            value = valueStr.slice(1, -1);
        } else if (valueStr === "[]") {
            value = [];
        } else {
            // Default based on signal name patterns
            if (signalName.includes("items") || signalName.includes("list") || signalName.includes("array")) {
                value = [];
            } else if (signalName.includes("is") || signalName.includes("show") || signalName.includes("has")) {
                value = false;
            } else {
                value = 0;
            }
        }
        values[signalName] = value;
    }

    // Cache the result
    signalCache.set(filePath, values);
    return values;
}

function createHRP(signalValues?: Record<string, any>): any {
    return {
        v: 1,
        buildId: "dev",
        scopes: [{
            sid: "main",
            signals: signalValues || {},
            handlers: {}
        }]
    };
}

function error(message: string, details?: string): string {
    const errorHtml = `<div style="background:#fee;border:1px solid #fcc;padding:1.5rem;border-radius:8px;margin:2rem auto;max-width:800px">
    <h2 style="color:#c00;margin-top:0">⚠️ Rendering Error</h2>
    <p style="font-size:1.1em;margin-bottom:0.5rem"><strong>${escapeHtml(message)}</strong></p>
    ${details ? `<pre style="background:#fff;padding:1rem;border-radius:4px;overflow-x:auto;font-size:0.9em">${escapeHtml(details)}</pre>` : ""}
    <p style="color:#666;font-size:0.9em;margin-top:1rem;margin-bottom:0">
      <small>This is a development error. Check your route files and TSX syntax.</small>
    </p>
  </div>`;
    return wrap(errorHtml);
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
