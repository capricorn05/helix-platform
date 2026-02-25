/**
 * AST to RIR Transformer
 *
 * Transforms TypeScript AST into Reactive Intermediate Representation (RIR)
 */
import * as ts from "typescript";
import { isSignalRead, extractAttributes, getNodeText } from "./ast-parser";
let exprCounter = 0;
let handlerCounter = 0;
let scopeCounter = 0;
export function transformToRIR(parsed) {
    exprCounter = 0;
    handlerCounter = 0;
    scopeCounter = 0;
    // let nodeCounter = 0; // TODO: Use when implementing node indexing
    const rir = {
        scopes: new Map(),
        expressions: new Map(),
        bindings: new Map(),
        handlers: new Map()
    };
    const sourceFile = parsed.sourceFile;
    // Transform handlers
    parsed.handlers.forEach(handler => {
        const handlerId = handlerCounter++;
        rir.handlers.set(handlerId, {
            id: handlerId,
            name: handler.name,
            args: handler.parameters.map(p => p.name?.getText(sourceFile) || ""),
            code: getNodeText(handler.node, sourceFile)
        });
    });
    // Transform JSX to RIR nodes
    if (parsed.jsxRoot) {
        const rootNode = transformJSXNode(parsed.jsxRoot, sourceFile, rir);
        // Create main scope
        const mainScopeId = scopeCounter++;
        rir.scopes.set(mainScopeId, {
            sid: mainScopeId,
            policy: "eager",
            root: rootNode,
            signalCount: parsed.signals.length,
            resourceCount: parsed.resources.length
        });
    }
    return rir;
}
function transformJSXNode(node, sourceFile, rir) {
    if (ts.isJsxFragment(node)) {
        const children = [];
        node.children.forEach(child => {
            if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child) || ts.isJsxFragment(child)) {
                children.push(transformJSXNode(child, sourceFile, rir));
            }
            else if (ts.isJsxText(child)) {
                const text = child.text.trim();
                if (text) {
                    children.push({ type: "text", value: text });
                }
            }
            else if (ts.isJsxExpression(child) && child.expression) {
                const bindingNode = transformExpression(child.expression, sourceFile, rir);
                if (bindingNode) {
                    children.push(bindingNode);
                }
            }
        });
        return { type: "element", tag: "fragment", attrs: {}, children };
    }
    if (ts.isJsxSelfClosingElement(node)) {
        const tagName = node.tagName.getText(sourceFile);
        const attrs = extractAttributes(node, sourceFile);
        const attrMap = {};
        attrs.forEach(attr => {
            if (typeof attr.value === "string") {
                attrMap[attr.name] = attr.value;
            }
            else if (attr.value && ts.isExpression(attr.value)) {
                // Create binding for reactive attribute
                const exprId = createExpression(attr.value, sourceFile, rir);
                attrMap[attr.name] = { __binding: exprId };
            }
        });
        return { type: "element", tag: tagName, attrs: attrMap, children: [] };
    }
    if (ts.isJsxElement(node)) {
        const tagName = node.openingElement.tagName.getText(sourceFile);
        const attrs = extractAttributes(node.openingElement, sourceFile);
        const attrMap = {};
        const children = [];
        attrs.forEach(attr => {
            if (typeof attr.value === "string") {
                attrMap[attr.name] = attr.value;
            }
            else if (attr.value && ts.isExpression(attr.value)) {
                if (attr.isEvent) {
                    // Event handler - find handler ID
                    const handlerName = extractHandlerName(attr.value, sourceFile);
                    if (handlerName) {
                        attrMap[attr.name] = { __handler: handlerName };
                    }
                }
                else {
                    // Reactive attribute
                    const exprId = createExpression(attr.value, sourceFile, rir);
                    attrMap[attr.name] = { __binding: exprId };
                }
            }
        });
        // Transform children
        node.children.forEach(child => {
            if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child) || ts.isJsxFragment(child)) {
                children.push(transformJSXNode(child, sourceFile, rir));
            }
            else if (ts.isJsxText(child)) {
                const text = child.text.trim();
                if (text) {
                    children.push({ type: "text", value: text });
                }
            }
            else if (ts.isJsxExpression(child) && child.expression) {
                const bindingNode = transformExpression(child.expression, sourceFile, rir);
                if (bindingNode) {
                    children.push(bindingNode);
                }
            }
        });
        return { type: "element", tag: tagName, attrs: attrMap, children };
    }
    return { type: "text", value: "" };
}
function transformExpression(expr, sourceFile, rir) {
    // Check for conditional: condition && JSX
    if (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
        const condition = expr.left;
        const thenExpr = expr.right;
        if (ts.isParenthesizedExpression(thenExpr) || ts.isJsxElement(thenExpr) || ts.isJsxSelfClosingElement(thenExpr)) {
            const conditionExprId = createExpression(condition, sourceFile, rir);
            const thenExprNode = ts.isParenthesizedExpression(thenExpr) ? thenExpr.expression : thenExpr;
            const thenNode = transformJSXNode(thenExprNode, sourceFile, rir);
            return {
                type: "if",
                exprId: conditionExprId,
                then: [thenNode],
                else: undefined
            };
        }
    }
    // Check for ternary: condition ? then : else
    if (ts.isConditionalExpression(expr)) {
        const conditionExprId = createExpression(expr.condition, sourceFile, rir);
        const thenNode = transformExpression(expr.whenTrue, sourceFile, rir);
        const elseNode = transformExpression(expr.whenFalse, sourceFile, rir);
        return {
            type: "if",
            exprId: conditionExprId,
            then: thenNode ? [thenNode] : [],
            else: elseNode ? [elseNode] : []
        };
    }
    // Check for .map() calls (list rendering)
    if (ts.isCallExpression(expr) &&
        ts.isPropertyAccessExpression(expr.expression) &&
        expr.expression.name.text === "map") {
        const listExpr = expr.expression.expression;
        const callback = expr.arguments[0];
        if (ts.isArrowFunction(callback)) {
            const listExprId = createExpression(listExpr, sourceFile, rir);
            // Handle arrow function body - could be expression or block
            let keyExprId;
            let itemNode;
            if (ts.isBlock(callback.body)) {
                // Block body - extract return statement or use first expression
                const statements = callback.body.statements;
                const returnStmt = statements.find(s => ts.isReturnStatement(s));
                if (returnStmt && returnStmt.expression) {
                    keyExprId = createExpression(returnStmt.expression, sourceFile, rir);
                    itemNode = transformExpression(returnStmt.expression, sourceFile, rir) || { type: "text", value: "" };
                }
                else {
                    keyExprId = createExpression(ts.factory.createStringLiteral(""), sourceFile, rir);
                    itemNode = { type: "text", value: "" };
                }
            }
            else {
                // Expression body
                keyExprId = createExpression(callback.body, sourceFile, rir);
                itemNode = transformExpression(callback.body, sourceFile, rir) || { type: "text", value: "" };
            }
            return {
                type: "for",
                listId: listExprId,
                keyExprId,
                item: [itemNode]
            };
        }
    }
    // Regular expression binding
    const exprId = createExpression(expr, sourceFile, rir);
    return { type: "binding", exprId };
}
function createExpression(expr, sourceFile, rir) {
    const exprId = exprCounter++;
    const code = getNodeText(expr, sourceFile);
    // Determine expression type
    let type = "call";
    const deps = [];
    // Check if it's a signal read
    const signalName = isSignalRead(expr, sourceFile);
    if (signalName) {
        type = "signal";
    }
    else if (ts.isLiteralExpression(expr)) {
        type = "literal";
    }
    else {
        // Find dependencies (signal reads in expression)
        findSignalReads(expr, sourceFile, rir, deps);
    }
    rir.expressions.set(exprId, {
        id: exprId,
        type,
        deps,
        code
    });
    return exprId;
}
function findSignalReads(expr, sourceFile, rir, deps) {
    function visit(node) {
        const signalName = isSignalRead(node, sourceFile);
        if (signalName) {
            // Find or create expression for this signal
            for (const [id, expr] of rir.expressions.entries()) {
                if (expr.type === "signal" && expr.code === `${signalName}()`) {
                    if (!deps.includes(id)) {
                        deps.push(id);
                    }
                    return;
                }
            }
            // Create new signal expression
            const exprId = exprCounter++;
            rir.expressions.set(exprId, {
                id: exprId,
                type: "signal",
                deps: [],
                code: `${signalName}()`
            });
            deps.push(exprId);
        }
        ts.forEachChild(node, visit);
    }
    visit(expr);
}
function extractHandlerName(expr, sourceFile) {
    if (ts.isIdentifier(expr)) {
        return expr.text;
    }
    if (ts.isArrowFunction(expr) && ts.isCallExpression(expr.body)) {
        return expr.body.expression.getText(sourceFile);
    }
    return null;
}
//# sourceMappingURL=ast-to-rir.js.map