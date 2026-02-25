import { parseTSX, extractComponent } from "./ast-parser";
import { transformToRIR } from "./ast-to-rir";
import { generateHTML } from "./html-generator";
import { generateBindings } from "./binding-compiler";
import { createHRP } from "./hrp";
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
export function compile(source, buildId) {
    try {
        // 1. Parse TSX to AST
        const sourceFile = parseTSX(source, "component.tsx");
        // 2. Extract component information
        const parsed = extractComponent(sourceFile);
        // 3. Transform AST to RIR
        const rir = transformToRIR(parsed);
        // 4. Generate bindings
        const bindings = generateBindings(rir);
        rir.bindings = bindings;
        // 5. Generate HTML
        const html = generateHTML(rir, { minify: false, indent: 0 });
        // 6. Generate HRP
        const hrp = createHRP(parsed, rir, buildId);
        return { html, rir, hrp };
    }
    catch (error) {
        // Fallback to error template
        const errorMessage = error instanceof Error ? error.message : String(error);
        return {
            html: `<div style="color:red;padding:1rem">Compilation Error: ${escapeHtml(errorMessage)}</div>`,
            rir: {
                scopes: new Map(),
                expressions: new Map(),
                bindings: new Map(),
                handlers: new Map()
            },
            hrp: {
                v: 1,
                buildId,
                scopes: []
            }
        };
    }
}
function escapeHtml(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
//# sourceMappingURL=compile.js.map