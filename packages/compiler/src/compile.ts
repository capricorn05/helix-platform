import type { Template } from "./template";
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
export function compile(source: string, buildId: string): Template {
  try {
    // 1. Parse TSX to AST
    const sourceFile = parseTSX(source, "component.tsx");
    
    // 2. Extract component information
    const parsed = extractComponent(sourceFile);
    
    // Check if JSX root was found
    if (!parsed.jsxRoot) {
      throw new Error("Could not find JSX return statement in component. Make sure your component has a return statement with JSX.");
    }
    
    // 3. Transform AST to RIR
    const rir = transformToRIR(parsed);
    
    // 4. Generate bindings
    const bindings = generateBindings(rir);
    rir.bindings = bindings;
    
    // 5. Generate HTML (minify in production)
    const isProduction = process.env.NODE_ENV === "production";
    const html = generateHTML(rir, { minify: isProduction, indent: isProduction ? 0 : 2 });
    
    // 6. Generate HRP
    const hrp = createHRP(parsed, rir, buildId);
    
    return { html, rir, hrp };
  } catch (error) {
    // Fallback to error template with stack trace in dev
    const errorMessage = error instanceof Error ? error.message : String(error);
    const stackTrace = error instanceof Error && error.stack ? `\n<pre style="font-size:0.8em;overflow:auto">${escapeHtml(error.stack)}</pre>` : "";
    return {
      html: `<div style="color:red;padding:1rem;border:1px solid red;border-radius:4px">
        <h3>Compilation Error</h3>
        <p>${escapeHtml(errorMessage)}</p>
        ${stackTrace}
      </div>`,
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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
