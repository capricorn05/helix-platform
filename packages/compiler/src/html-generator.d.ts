/**
 * HTML Generator
 *
 * Generates optimized HTML from RIR nodes with:
 * - Static HTML structure
 * - Scope markers for resumability
 * - Binding anchors for reactive updates
 * - Streaming support
 */
import type { RIR } from "./rir";
export interface HTMLGenerationOptions {
    minify?: boolean;
    stream?: boolean;
    indent?: number;
}
export declare function generateHTML(rir: RIR, options?: HTMLGenerationOptions): string;
//# sourceMappingURL=html-generator.d.ts.map