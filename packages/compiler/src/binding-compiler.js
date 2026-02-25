/**
 * Binding Compiler
 *
 * Generates optimized binding operations from RIR expressions
 * These operations are executed by the client runtime to update the DOM
 */
export function generateBindings(rir) {
    const bindings = new Map();
    // Generate bindings for each expression
    for (const [exprId, expr] of rir.expressions.entries()) {
        const ops = generateExpressionBindings(exprId, expr, rir);
        if (ops.length > 0) {
            bindings.set(exprId, ops);
        }
    }
    return bindings;
}
function generateExpressionBindings(exprId, _expr, rir) {
    const ops = [];
    // Find all nodes that use this expression
    const nodes = findNodesUsingExpression(exprId, rir);
    nodes.forEach(({ nodeIndex, bindingType, attributeName }) => {
        switch (bindingType) {
            case "text":
                ops.push({ op: "TEXT", nodeIndex, exprId });
                break;
            case "attribute":
                if (attributeName) {
                    ops.push({ op: "ATTR", nodeIndex, name: attributeName, exprId });
                }
                break;
            case "property":
                if (attributeName) {
                    ops.push({ op: "PROP", nodeIndex, name: attributeName, exprId });
                }
                break;
            case "class":
                if (attributeName) {
                    ops.push({ op: "CLASS_TOGGLE", nodeIndex, className: attributeName, exprId });
                }
                break;
            case "style":
                if (attributeName) {
                    ops.push({ op: "STYLE", nodeIndex, propName: attributeName, exprId });
                }
                break;
        }
    });
    return ops;
}
function findNodesUsingExpression(exprId, rir) {
    const usages = [];
    let nodeIndex = 0;
    function visit(node) {
        if (node.type === "binding" && node.exprId === exprId) {
            usages.push({ nodeIndex, bindingType: "text" });
        }
        if (node.type === "element") {
            // Check attributes for bindings
            for (const [attrName, attrValue] of Object.entries(node.attrs)) {
                if (attrValue && typeof attrValue === "object" && attrValue.__binding === exprId) {
                    if (attrName === "class" || attrName === "className") {
                        usages.push({ nodeIndex, bindingType: "class", attributeName: attrName });
                    }
                    else if (attrName === "style") {
                        usages.push({ nodeIndex, bindingType: "style", attributeName: attrName });
                    }
                    else if (attrName.startsWith("data-") || attrName.startsWith("aria-")) {
                        usages.push({ nodeIndex, bindingType: "attribute", attributeName: attrName });
                    }
                    else {
                        usages.push({ nodeIndex, bindingType: "property", attributeName: attrName });
                    }
                }
            }
            nodeIndex++;
        }
        if (node.children) {
            node.children.forEach(visit);
        }
    }
    // Visit all scopes
    for (const scope of rir.scopes.values()) {
        visit(scope.root);
    }
    return usages;
}
/**
 * Generate JavaScript code for binding updates
 */
export function generateBindingCode(rir, bindings) {
    const code = [];
    code.push("// Generated binding code");
    code.push("const bindings = new Map();");
    for (const [exprId, ops] of bindings.entries()) {
        const expr = rir.expressions.get(exprId);
        if (!expr)
            continue;
        code.push(`\n// Binding for expression ${exprId} (${expr.code})`);
        code.push(`bindings.set(${exprId}, [`);
        ops.forEach(op => {
            switch (op.op) {
                case "TEXT":
                    code.push(`  { op: "TEXT", nodeIndex: ${op.nodeIndex}, exprId: ${op.exprId} },`);
                    break;
                case "ATTR":
                    code.push(`  { op: "ATTR", nodeIndex: ${op.nodeIndex}, name: "${op.name}", exprId: ${op.exprId} },`);
                    break;
                case "PROP":
                    code.push(`  { op: "PROP", nodeIndex: ${op.nodeIndex}, name: "${op.name}", exprId: ${op.exprId} },`);
                    break;
                case "CLASS_TOGGLE":
                    code.push(`  { op: "CLASS_TOGGLE", nodeIndex: ${op.nodeIndex}, className: "${op.className}", exprId: ${op.exprId} },`);
                    break;
                case "STYLE":
                    code.push(`  { op: "STYLE", nodeIndex: ${op.nodeIndex}, propName: "${op.propName}", exprId: ${op.exprId} },`);
                    break;
            }
        });
        code.push(`]);`);
    }
    code.push("\nexport { bindings };");
    return code.join("\n");
}
//# sourceMappingURL=binding-compiler.js.map