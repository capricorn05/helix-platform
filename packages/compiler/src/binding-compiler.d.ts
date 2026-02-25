/**
 * Binding Compiler
 *
 * Generates optimized binding operations from RIR expressions
 * These operations are executed by the client runtime to update the DOM
 */
import type { RIR, BindingOp } from "./rir";
export declare function generateBindings(rir: RIR): Map<number, BindingOp[]>;
/**
 * Generate JavaScript code for binding updates
 */
export declare function generateBindingCode(rir: RIR, bindings: Map<number, BindingOp[]>): string;
//# sourceMappingURL=binding-compiler.d.ts.map