import type { Template } from "./template";
/**
 * Compile TSX source to Template (HTML + RIR + HRP)
 *
 * This is the main compilation function that:
 * 1. Parses TSX with TypeScript compiler API
 * 2. Transforms AST to RIR
 * 3. Generates optimized HTML
 * 4. Creates binding operations
 * 5. Generates HRP payload
 */
export declare function compile(source: string, buildId: string): Template;
//# sourceMappingURL=compile.d.ts.map