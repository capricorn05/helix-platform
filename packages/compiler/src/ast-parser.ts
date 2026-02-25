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

export interface ParsedComponent {
  sourceFile: ts.SourceFile;
  signals: SignalDeclaration[];
  memos: MemoDeclaration[];
  resources: ResourceDeclaration[];
  handlers: HandlerDeclaration[];
  jsxRoot: ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxFragment | null;
  exports: ExportDeclaration[];
}

export interface SignalDeclaration {
  name: string;
  initialValue: ts.Expression | null;
  type: ts.TypeNode | null;
  node: ts.VariableDeclaration;
}

export interface MemoDeclaration {
  name: string;
  computation: ts.Expression;
  node: ts.VariableDeclaration;
}

export interface ResourceDeclaration {
  name: string;
  fetcher: ts.Expression;
  node: ts.VariableDeclaration;
}

export interface HandlerDeclaration {
  name: string;
  parameters: ts.ParameterDeclaration[];
  body: ts.Block | ts.Expression;
  node: ts.FunctionDeclaration | ts.ArrowFunction | ts.MethodDeclaration;
}

export interface ExportDeclaration {
  name: string;
  node: ts.Declaration;
}

/**
 * Parse TSX source code into an AST
 */
export function parseTSX(source: string, fileName: string = "component.tsx"): ts.SourceFile {
  return ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true, // setParentNodes
    ts.ScriptKind.TSX
  );
}

/**
 * Extract component information from parsed AST
 */
export function extractComponent(sourceFile: ts.SourceFile): ParsedComponent {
  const signals: SignalDeclaration[] = [];
  const memos: MemoDeclaration[] = [];
  const resources: ResourceDeclaration[] = [];
  const handlers: HandlerDeclaration[] = [];
  const exports: ExportDeclaration[] = [];
  let jsxRoot: ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxFragment | null = null;

  function visit(node: ts.Node) {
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
        } else if (ts.isIdentifier(expr) && expr.text === "memo") {
          memos.push({
            name: node.name.getText(sourceFile),
            computation: initializer.arguments[0] || ts.factory.createStringLiteral(""),
            node
          });
        } else if (ts.isIdentifier(expr) && expr.text === "resource") {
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
        jsxRoot = expr as any;
      } else if (ts.isParenthesizedExpression(expr) && 
                 (ts.isJsxElement(expr.expression) || 
                  ts.isJsxSelfClosingElement(expr.expression) || 
                  ts.isJsxFragment(expr.expression))) {
        jsxRoot = expr.expression as any;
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
export function extractJSXExpressions(
  node: ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxFragment,
  _sourceFile: ts.SourceFile
): ts.Expression[] {
  const expressions: ts.Expression[] = [];

  function visit(node: ts.Node) {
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
export function isSignalRead(expr: ts.Expression, _sourceFile: ts.SourceFile): string | null {
  if (ts.isCallExpression(expr) && ts.isIdentifier(expr.expression)) {
    const name = expr.expression.text;
    // Check if this is a signal call (no arguments, just signalName())
    if (expr.arguments.length === 0) {
      return name;
    }
  }
  return null;
}

/**
 * Extract attribute bindings from JSX element
 */
export interface AttributeBinding {
  name: string;
  value: ts.Expression | string | null;
  isEvent: boolean;
  isReactive: boolean;
}

export function extractAttributes(
  node: ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxOpeningElement,
  sourceFile: ts.SourceFile
): AttributeBinding[] {
  const bindings: AttributeBinding[] = [];
  const attrs = ts.isJsxElement(node) ? node.openingElement.attributes : 
                ts.isJsxSelfClosingElement(node) ? node.attributes :
                node.attributes;

  if (attrs && ts.isJsxAttributes(attrs)) {
    attrs.properties.forEach(prop => {
      if (ts.isJsxAttribute(prop)) {
        const name = ts.isIdentifier(prop.name) ? prop.name.text : prop.name.getText(sourceFile);
        const isEvent = name.startsWith("on") && name.length > 2;
        
        let value: ts.Expression | string | null = null;
        let isReactive = false;

        if (prop.initializer) {
          if (ts.isStringLiteral(prop.initializer)) {
            value = prop.initializer.text;
          } else if (ts.isJsxExpression(prop.initializer) && prop.initializer.expression) {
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
function containsSignalRead(expr: ts.Expression, _sourceFile: ts.SourceFile): boolean {
  let found = false;
  
  function visit(node: ts.Node) {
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
export function getNodeText(node: ts.Node, sourceFile: ts.SourceFile): string {
  return node.getText(sourceFile);
}
