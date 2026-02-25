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
export declare function parseTSX(source: string, fileName?: string): ts.SourceFile;
/**
 * Extract component information from parsed AST
 */
export declare function extractComponent(sourceFile: ts.SourceFile): ParsedComponent;
/**
 * Extract JSX expressions from a JSX element
 */
export declare function extractJSXExpressions(node: ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxFragment, _sourceFile: ts.SourceFile): ts.Expression[];
/**
 * Check if an expression is a signal read (e.g., count())
 */
export declare function isSignalRead(expr: ts.Expression, _sourceFile: ts.SourceFile): string | null;
/**
 * Extract attribute bindings from JSX element
 */
export interface AttributeBinding {
    name: string;
    value: ts.Expression | string | null;
    isEvent: boolean;
    isReactive: boolean;
}
export declare function extractAttributes(node: ts.JsxElement | ts.JsxSelfClosingElement | ts.JsxOpeningElement, sourceFile: ts.SourceFile): AttributeBinding[];
/**
 * Get text content of a node
 */
export declare function getNodeText(node: ts.Node, sourceFile: ts.SourceFile): string;
//# sourceMappingURL=ast-parser.d.ts.map