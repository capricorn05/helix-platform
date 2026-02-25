/**
 * AST to RIR Transformer
 * 
 * Transforms TypeScript AST into Reactive Intermediate Representation (RIR)
 */

import * as ts from "typescript";
import type { RIR, RIRNode } from "./rir";
import type { ParsedComponent } from "./ast-parser";
import { 
  isSignalRead, 
  extractAttributes,
  getNodeText 
} from "./ast-parser";

let exprCounter = 0;
let handlerCounter = 0;
let scopeCounter = 0;

/**
 * Try to evaluate a style object, handling ternaries and signal reads
 */
function evaluateStyleObject(obj: ts.ObjectLiteralExpression, sourceFile: ts.SourceFile): Record<string, string> {
  const result: Record<string, string> = {};
  
  obj.properties.forEach(prop => {
    if (ts.isPropertyAssignment(prop)) {
      const name = prop.name.getText(sourceFile);
      const value = prop.initializer;
      
      if (ts.isStringLiteral(value)) {
        result[name] = value.text;
      } else if (ts.isConditionalExpression(value)) {
        // Ternary: condition ? then : else
        // For now, use the "else" value as default (we'll handle reactivity client-side)
        if (ts.isStringLiteral(value.whenFalse)) {
          result[name] = value.whenFalse.text;
        } else if (ts.isStringLiteral(value.whenTrue)) {
          result[name] = value.whenTrue.text;
        }
      } else {
        // Try to get text representation
        const text = value.getText(sourceFile);
        if (text.startsWith('"') && text.endsWith('"')) {
          result[name] = text.slice(1, -1);
        } else {
          result[name] = text;
        }
      }
    }
  });
  
  return result;
}

/**
 * Try to evaluate an expression to a static value
 */
function tryEvaluateExpression(expr: ts.Expression, _sourceFile: ts.SourceFile): string | null {
  if (ts.isStringLiteral(expr)) {
    return expr.text;
  }
  if (ts.isNumericLiteral(expr)) {
    return expr.text;
  }
  if (expr.kind === ts.SyntaxKind.TrueKeyword) {
    return "true";
  }
  if (expr.kind === ts.SyntaxKind.FalseKeyword) {
    return "false";
  }
  // For other expressions, return null (can't evaluate at compile time)
  return null;
}

export function transformToRIR(parsed: ParsedComponent): RIR {
  exprCounter = 0;
  handlerCounter = 0;
  scopeCounter = 0;
  // let nodeCounter = 0; // TODO: Use when implementing node indexing

  const rir: RIR = {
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

function transformJSXNode(
  node: ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxFragment,
  sourceFile: ts.SourceFile,
  rir: RIR
): RIRNode {
  if (ts.isJsxFragment(node)) {
    const children: RIRNode[] = [];
    node.children.forEach(child => {
      if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child) || ts.isJsxFragment(child)) {
        children.push(transformJSXNode(child, sourceFile, rir));
      } else if (ts.isJsxText(child)) {
        const text = child.text.trim();
        if (text) {
          children.push({ type: "text", value: text });
        }
      } else if (ts.isJsxExpression(child) && child.expression) {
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
    
    // Special handling for <Outlet /> - leave it as a placeholder
    if (tagName === "Outlet") {
      return { type: "text", value: "<Outlet />" };
    }
    
    const attrs = extractAttributes(node, sourceFile);
    const attrMap: Record<string, any> = {};

    attrs.forEach(attr => {
      if (typeof attr.value === "string") {
        attrMap[attr.name] = attr.value;
      } else if (attr.value && ts.isExpression(attr.value)) {
        if (attr.isEvent) {
          // Event handler - find handler ID
          const handlerName = extractHandlerName(attr.value, sourceFile);
          if (handlerName) {
            attrMap[attr.name] = { __handler: handlerName };
          }
        } else if (ts.isObjectLiteralExpression(attr.value)) {
          // Handle style objects
          const styleObj = evaluateStyleObject(attr.value, sourceFile);
          attrMap[attr.name] = styleObj;
        } else {
          // Try to evaluate if possible
          const staticValue = tryEvaluateExpression(attr.value, sourceFile);
          if (staticValue !== null) {
            attrMap[attr.name] = staticValue;
          }
          // Skip reactive attributes that can't be evaluated
        }
      }
    });

    return { type: "element", tag: tagName, attrs: attrMap, children: [] };
  }

  if (ts.isJsxElement(node)) {
    const tagName = node.openingElement.tagName.getText(sourceFile);
    
    // Special handling for <Outlet /> - leave it as a placeholder
    if (tagName === "Outlet") {
      return { type: "text", value: "<Outlet />" };
    }
    
    const attrs = extractAttributes(node.openingElement as any, sourceFile);
    const attrMap: Record<string, any> = {};
    const children: RIRNode[] = [];

    attrs.forEach(attr => {
      if (typeof attr.value === "string") {
        attrMap[attr.name] = attr.value;
      } else if (attr.value && ts.isExpression(attr.value)) {
        if (attr.isEvent) {
          // Event handler - find handler ID
          const handlerName = extractHandlerName(attr.value, sourceFile);
          if (handlerName) {
            attrMap[attr.name] = { __handler: handlerName };
          }
        } else if (ts.isObjectLiteralExpression(attr.value)) {
          // Handle style objects like style={{ color: isDarkMode() ? "#888" : "#666" }}
          // For now, try to evaluate static parts and leave reactive parts for client
          const styleObj = evaluateStyleObject(attr.value, sourceFile);
          attrMap[attr.name] = styleObj;
        } else {
          // For other reactive attributes, try to evaluate if possible
          // Otherwise skip - they'll be handled by bindings in children
          const staticValue = tryEvaluateExpression(attr.value, sourceFile);
          if (staticValue !== null) {
            attrMap[attr.name] = staticValue;
          }
          // Skip reactive attributes that can't be evaluated - they'll be in children
        }
      }
    });

    // Transform children
    node.children.forEach(child => {
      if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child) || ts.isJsxFragment(child)) {
        children.push(transformJSXNode(child, sourceFile, rir));
      } else if (ts.isJsxText(child)) {
        const text = child.text.trim();
        if (text) {
          children.push({ type: "text", value: text });
        }
      } else if (ts.isJsxExpression(child) && child.expression) {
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

function transformExpression(
  expr: ts.Expression,
  sourceFile: ts.SourceFile,
  rir: RIR
): RIRNode | null {
  // Check for conditional: condition && JSX
  if (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
    const condition = expr.left;
    const thenExpr = expr.right;
    
    if (ts.isParenthesizedExpression(thenExpr) || ts.isJsxElement(thenExpr) || ts.isJsxSelfClosingElement(thenExpr)) {
      const conditionExprId = createExpression(condition, sourceFile, rir);
      const thenExprNode = ts.isParenthesizedExpression(thenExpr) ? thenExpr.expression : thenExpr;
      const thenNode = transformJSXNode(thenExprNode as any, sourceFile, rir);
      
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
    
    // Check if both branches are string literals (simple text ternary)
    if (ts.isStringLiteral(expr.whenTrue) && ts.isStringLiteral(expr.whenFalse)) {
      return {
        type: "if",
        exprId: conditionExprId,
        then: [{ type: "text", value: expr.whenTrue.text }],
        else: [{ type: "text", value: expr.whenFalse.text }]
      };
    }
    
    // Handle JSX elements in ternary branches
    let thenNode: RIRNode | null = null;
    if (ts.isJsxElement(expr.whenTrue) || ts.isJsxSelfClosingElement(expr.whenTrue) || ts.isJsxFragment(expr.whenTrue)) {
      thenNode = transformJSXNode(expr.whenTrue, sourceFile, rir);
    } else if (ts.isParenthesizedExpression(expr.whenTrue)) {
      // Handle parenthesized JSX: ( <ul>...</ul> )
      const inner = expr.whenTrue.expression;
      if (ts.isJsxElement(inner) || ts.isJsxSelfClosingElement(inner) || ts.isJsxFragment(inner)) {
        thenNode = transformJSXNode(inner, sourceFile, rir);
      } else {
        thenNode = transformExpression(inner, sourceFile, rir);
      }
    } else {
      thenNode = transformExpression(expr.whenTrue, sourceFile, rir);
    }
    
    let elseNode: RIRNode | null = null;
    if (ts.isJsxElement(expr.whenFalse) || ts.isJsxSelfClosingElement(expr.whenFalse) || ts.isJsxFragment(expr.whenFalse)) {
      elseNode = transformJSXNode(expr.whenFalse, sourceFile, rir);
    } else if (ts.isParenthesizedExpression(expr.whenFalse)) {
      // Handle parenthesized JSX: ( <div>...</div> )
      const inner = expr.whenFalse.expression;
      if (ts.isJsxElement(inner) || ts.isJsxSelfClosingElement(inner) || ts.isJsxFragment(inner)) {
        elseNode = transformJSXNode(inner, sourceFile, rir);
      } else {
        elseNode = transformExpression(inner, sourceFile, rir);
      }
    } else {
      elseNode = transformExpression(expr.whenFalse, sourceFile, rir);
    }
    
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
      let keyExprId: number;
      let itemNode: RIRNode;
      
      if (ts.isBlock(callback.body)) {
        // Block body - extract return statement or use first expression
        const statements = callback.body.statements;
        const returnStmt = statements.find(s => ts.isReturnStatement(s)) as ts.ReturnStatement | undefined;
        if (returnStmt && returnStmt.expression) {
          const returnExpr = returnStmt.expression;
          // Handle parenthesized JSX: return ( <li>...</li> )
          if (ts.isParenthesizedExpression(returnExpr)) {
            const inner = returnExpr.expression;
            if (ts.isJsxElement(inner) || ts.isJsxSelfClosingElement(inner) || ts.isJsxFragment(inner)) {
              keyExprId = createExpression(returnExpr, sourceFile, rir);
              itemNode = transformJSXNode(inner, sourceFile, rir);
            } else {
              keyExprId = createExpression(returnExpr, sourceFile, rir);
              itemNode = transformExpression(inner, sourceFile, rir) || { type: "text", value: "" };
            }
          } else if (ts.isJsxElement(returnExpr) || ts.isJsxSelfClosingElement(returnExpr) || ts.isJsxFragment(returnExpr)) {
            keyExprId = createExpression(returnExpr, sourceFile, rir);
            itemNode = transformJSXNode(returnExpr, sourceFile, rir);
          } else {
            keyExprId = createExpression(returnExpr, sourceFile, rir);
            itemNode = transformExpression(returnExpr, sourceFile, rir) || { type: "text", value: "" };
          }
        } else {
          keyExprId = createExpression(ts.factory.createStringLiteral(""), sourceFile, rir);
          itemNode = { type: "text", value: "" };
        }
      } else {
        // Expression body - could be JSX or parenthesized JSX
        if (ts.isParenthesizedExpression(callback.body)) {
          const inner = callback.body.expression;
          if (ts.isJsxElement(inner) || ts.isJsxSelfClosingElement(inner) || ts.isJsxFragment(inner)) {
            keyExprId = createExpression(callback.body, sourceFile, rir);
            itemNode = transformJSXNode(inner, sourceFile, rir);
          } else {
            keyExprId = createExpression(callback.body, sourceFile, rir);
            itemNode = transformExpression(inner, sourceFile, rir) || { type: "text", value: "" };
          }
        } else if (ts.isJsxElement(callback.body) || ts.isJsxSelfClosingElement(callback.body) || ts.isJsxFragment(callback.body)) {
          keyExprId = createExpression(callback.body, sourceFile, rir);
          itemNode = transformJSXNode(callback.body, sourceFile, rir);
        } else {
          keyExprId = createExpression(callback.body, sourceFile, rir);
          itemNode = transformExpression(callback.body, sourceFile, rir) || { type: "text", value: "" };
        }
      }
      
      return {
        type: "for",
        listId: listExprId,
        keyExprId,
        item: [itemNode]
      };
    }
  }

  // Check if it's a simple signal read that should be rendered as data-hx-signal
  const signalName = isSignalRead(expr, sourceFile);
  if (signalName) {
    // Simple signal read - create binding node
    const exprId = createExpression(expr, sourceFile, rir);
    return { type: "binding", exprId };
  }
  
  // Check for property access like items().length
  if (ts.isPropertyAccessExpression(expr)) {
    const propExpr = expr.expression;
    // const propName = expr.name.text; // Unused for now
    const propSignalName = isSignalRead(propExpr, sourceFile);
    if (propSignalName) {
      // Signal property access - create binding
      const exprId = createExpression(expr, sourceFile, rir);
      return { type: "binding", exprId };
    }
  }
  
  // For other expressions, try to evaluate or render as text
  // Regular expression binding
  const exprId = createExpression(expr, sourceFile, rir);
  return { type: "binding", exprId };
}

function createExpression(
  expr: ts.Expression,
  sourceFile: ts.SourceFile,
  rir: RIR
): number {
  const exprId = exprCounter++;
  const code = getNodeText(expr, sourceFile);
  
  // Determine expression type
  let type: "signal" | "memo" | "resource" | "literal" | "call" = "call";
  const deps: number[] = [];

  // Check if it's a signal read
  const signalName = isSignalRead(expr, sourceFile);
  if (signalName) {
    type = "signal";
  } else if (ts.isLiteralExpression(expr)) {
    type = "literal";
  } else {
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

function findSignalReads(
  expr: ts.Expression,
  sourceFile: ts.SourceFile,
  rir: RIR,
  deps: number[]
): void {
  function visit(node: ts.Node) {
    const signalName = isSignalRead(node as ts.Expression, sourceFile);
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

function extractHandlerName(expr: ts.Expression, sourceFile: ts.SourceFile): string | null {
  if (ts.isIdentifier(expr)) {
    return expr.text;
  }
  if (ts.isArrowFunction(expr) && ts.isCallExpression(expr.body)) {
    return expr.body.expression.getText(sourceFile);
  }
  return null;
}
