/**
 * AST Parser using TypeScript Compiler API
 *
 * This module provides a robust TSX parser that extracts:
 * - Component structure
 * - Signal/memo/resource declarations
 * - JSX expressions
 * - Event handlers
 * - Scope boundaries
 */
import * as ts from "typescript";
/**
 * Parse TSX source code into an AST
 */
export function parseTSX(source, fileName = "component.tsx") {
    return ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, // setParentNodes
    ts.ScriptKind.TSX);
}
/**
 * Extract component information from parsed AST
 */
export function extractComponent(sourceFile) {
    const signals = [];
    const memos = [];
    const resources = [];
    const handlers = [];
    const exports = [];
    let jsxRoot = null;
    function visit(node) {
        // Extract signal declarations: const count = signal(0)
        if (ts.isVariableDeclaration(node)) {
            const initializer = node.initializer;
            if (initializer && ts.isCallExpression(initializer)) {
                const expr = initializer.expression;
                if (ts.isIdentifier(expr) && expr.text === "signal") {
                    signals.push({
                        name: node.name.getText(sourceFile),
                        initialValue: initializer.arguments[0] || null,
                        type: node.type || null,
                        node
                    });
                }
                else if (ts.isIdentifier(expr) && expr.text === "memo") {
                    memos.push({
                        name: node.name.getText(sourceFile),
                        computation: initializer.arguments[0] || ts.factory.createStringLiteral(""),
                        node
                    });
                }
                else if (ts.isIdentifier(expr) && expr.text === "resource") {
                    resources.push({
                        name: node.name.getText(sourceFile),
                        fetcher: initializer.arguments[0] || ts.factory.createStringLiteral(""),
                        node
                    });
                }
            }
        }
        // Extract function handlers
        if (ts.isFunctionDeclaration(node) && node.name) {
            handlers.push({
                name: node.name.text,
                parameters: Array.from(node.parameters),
                body: node.body || ts.factory.createBlock([]),
                node
            });
        }
        // Extract arrow function handlers
        if (ts.isVariableDeclaration(node)) {
            const initializer = node.initializer;
            if (initializer && ts.isArrowFunction(initializer)) {
                const name = node.name.getText(sourceFile);
                if (name && !name.startsWith("_")) {
                    handlers.push({
                        name,
                        parameters: Array.from(initializer.parameters),
                        body: initializer.body,
                        node: initializer
                    });
                }
            }
        }
        // Extract default export (usually the component)
        if (ts.isFunctionDeclaration(node) &&
            node.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword) &&
            node.modifiers?.some(m => m.kind === ts.SyntaxKind.DefaultKeyword)) {
            exports.push({
                name: node.name?.text || "default",
                node
            });
        }
        // Find JSX return statement
        if (ts.isReturnStatement(node) && node.expression) {
            const expr = node.expression;
            if (ts.isJsxElement(expr) || ts.isJsxSelfClosingElement(expr) || ts.isJsxFragment(expr)) {
                jsxRoot = expr;
            }
            else if (ts.isParenthesizedExpression(expr) &&
                (ts.isJsxElement(expr.expression) ||
                    ts.isJsxSelfClosingElement(expr.expression) ||
                    ts.isJsxFragment(expr.expression))) {
                jsxRoot = expr.expression;
            }
        }
        ts.forEachChild(node, visit);
    }
    visit(sourceFile);
    return {
        sourceFile,
        signals,
        memos,
        resources,
        handlers,
        jsxRoot,
        exports
    };
}
/**
 * Extract JSX expressions from a JSX element
 */
export function extractJSXExpressions(node, _sourceFile) {
    const expressions = [];
    function visit(node) {
        if (ts.isJsxExpression(node) && node.expression) {
            expressions.push(node.expression);
        }
        ts.forEachChild(node, visit);
    }
    visit(node);
    return expressions;
}
/**
 * Check if an expression is a signal read (e.g., count())
 */
export function isSignalRead(expr, _sourceFile) {
    if (ts.isCallExpression(expr) && ts.isIdentifier(expr.expression)) {
        const name = expr.expression.text;
        // Check if this is a signal call (no arguments, just signalName())
        if (expr.arguments.length === 0) {
            return name;
        }
    }
    return null;
}
export function extractAttributes(node, sourceFile) {
    const bindings = [];
    const attrs = ts.isJsxElement(node) ? node.openingElement.attributes :
        ts.isJsxSelfClosingElement(node) ? node.attributes :
            node.attributes;
    if (attrs && ts.isJsxAttributes(attrs)) {
        attrs.properties.forEach(prop => {
            if (ts.isJsxAttribute(prop)) {
                const name = ts.isIdentifier(prop.name) ? prop.name.text : prop.name.getText(sourceFile);
                const isEvent = name.startsWith("on") && name.length > 2;
                let value = null;
                let isReactive = false;
                if (prop.initializer) {
                    if (ts.isStringLiteral(prop.initializer)) {
                        value = prop.initializer.text;
                    }
                    else if (ts.isJsxExpression(prop.initializer) && prop.initializer.expression) {
                        value = prop.initializer.expression;
                        // Check if expression contains signal reads
                        isReactive = containsSignalRead(prop.initializer.expression, sourceFile);
                    }
                }
                bindings.push({ name, value, isEvent, isReactive });
            }
        });
    }
    return bindings;
}
/**
 * Check if an expression contains signal reads
 */
function containsSignalRead(expr, _sourceFile) {
    let found = false;
    function visit(node) {
        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
            if (node.arguments.length === 0) {
                found = true;
                return;
            }
        }
        ts.forEachChild(node, visit);
    }
    visit(expr);
    return found;
}
/**
 * Get text content of a node
 */
export function getNodeText(node, sourceFile) {
    return node.getText(sourceFile);
}
//# sourceMappingURL=ast-parser.js.map