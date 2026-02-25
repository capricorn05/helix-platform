import * as ts from "typescript";
export function serializeHRP(hrp) {
    return JSON.stringify(hrp, null, 0);
}
export function deserializeHRP(json) {
    return JSON.parse(json);
}
export function embedHRP(hrp) {
    const json = serializeHRP(hrp);
    return `<script type="application/helix+json" data-hx="hrp">${json}</script>`;
}
export function extractHRP(html) {
    const match = html.match(/<script type="application\/helix\+json" data-hx="hrp">(.+?)<\/script>/);
    if (!match)
        return null;
    return deserializeHRP(match[1]);
}
/**
 * Create HRP (Helix Resume Payload) from parsed component and RIR
 */
export function createHRP(parsed, rir, buildId) {
    const scopes = [];
    // Create HRP scope for each RIR scope
    for (const [scopeId, scope] of rir.scopes.entries()) {
        // Client runtime expects signals as an object: { "count": 0, "name": "Helix" }
        const signals = {};
        // Extract signal initial values
        parsed.signals.forEach((signal) => {
            let value = null;
            if (signal.initialValue) {
                value = extractValue(signal.initialValue, parsed.sourceFile);
            }
            else {
                // Default values based on signal name
                const name = signal.name;
                if (name.includes("items") || name.includes("list")) {
                    value = [];
                }
                else if (name.includes("is") || name.includes("show")) {
                    value = false;
                }
                else if (name === "selectedTab") {
                    value = "counter";
                }
                else if (name === "name") {
                    value = "Helix";
                }
                else {
                    value = 0;
                }
            }
            signals[signal.name] = value;
        });
        // Extract event handlers
        const events = [];
        let eventId = 0;
        for (const [handlerId] of rir.handlers.entries()) {
            // Find elements that use this handler
            // For now, we'll create a simple mapping
            events.push([eventId++, handlerId, "click", 0, {}]);
        }
        // Extract handlers for client runtime
        const handlers = {};
        for (const [handlerId, handler] of rir.handlers.entries()) {
            handlers[handler.name] = {
                id: handlerId,
                args: handler.args,
                code: handler.code
            };
        }
        scopes.push({
            sid: scopeId,
            signals,
            events,
            handlers,
            policy: scope.policy
        });
    }
    return {
        v: 1,
        buildId,
        scopes
    };
}
function extractValue(expr, sourceFile) {
    if (ts.isNumericLiteral(expr)) {
        return Number(expr.text);
    }
    if (ts.isStringLiteral(expr)) {
        return expr.text;
    }
    if (expr.kind === ts.SyntaxKind.TrueKeyword) {
        return true;
    }
    if (expr.kind === ts.SyntaxKind.FalseKeyword) {
        return false;
    }
    if (ts.isArrayLiteralExpression(expr)) {
        return [];
    }
    if (ts.isObjectLiteralExpression(expr)) {
        return {};
    }
    // Try to evaluate simple expressions
    const text = expr.getText(sourceFile);
    if (text === "[]")
        return [];
    if (text === "{}")
        return {};
    if (text === "true")
        return true;
    if (text === "false")
        return false;
    if (/^\d+$/.test(text))
        return Number(text);
    if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
        return text.slice(1, -1);
    }
    return null;
}
//# sourceMappingURL=hrp.js.map