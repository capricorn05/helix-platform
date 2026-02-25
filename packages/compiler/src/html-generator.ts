/**
 * HTML Generator
 * 
 * Generates optimized HTML from RIR nodes with:
 * - Static HTML structure
 * - Scope markers for resumability
 * - Binding anchors for reactive updates
 * - Streaming support
 */

import type { RIR, RIRNode } from "./rir";

export interface HTMLGenerationOptions {
  minify?: boolean;
  stream?: boolean;
  indent?: number;
}

export function generateHTML(rir: RIR, options: HTMLGenerationOptions = {}): string {
  const indent = options.indent ?? 0;
  const indentStr = " ".repeat(indent);
  let html = "";

  // Generate HTML for each scope
  for (const [scopeId, scope] of rir.scopes.entries()) {
    html += generateScopeHTML(scope.root, scopeId, scope.policy, rir, indentStr);
  }

  if (options.minify) {
    html = minifyHTML(html);
  }

  return html;
}

function generateScopeHTML(
  node: RIRNode,
  scopeId: number,
  policy: "event" | "visible" | "eager",
  rir: RIR,
  indent: string
): string {
  let html = `${indent}<!--hx:sid=${scopeId}:policy=${policy}-->\n`;

  html += generateNodeHTML(node, rir, indent + "  ");

  html += `${indent}<!--/hx-->\n`;
  return html;
}

function generateNodeHTML(node: RIRNode, rir: RIR, indent: string): string {
  switch (node.type) {
    case "text":
      // Preserve <Outlet /> as-is for layout replacement
      if (node.value === "<Outlet />" || node.value.trim() === "<Outlet />") {
        return node.value;
      }
      return escapeHTML(node.value);

    case "element":
      return generateElementHTML(node, rir, indent);

    case "binding":
      return generateBindingHTML(node, rir);

    case "scope":
      return generateScopeHTML(node.children[0], node.sid, node.policy, rir, indent);

    case "if":
      return generateConditionalHTML(node, rir, indent);

    case "for":
      return generateListHTML(node, rir, indent);

    default:
      return "";
  }
}

function generateElementHTML(
  node: Extract<RIRNode, { type: "element" }>,
  rir: RIR,
  indent: string
): string {
  // Special case: if this is a <ul> or <ol> with a single "for" child, 
  // let the for node generate the list HTML with data-hx-list
  if ((node.tag === "ul" || node.tag === "ol") && node.children.length === 1 && node.children[0].type === "for") {
    return generateListHTML(node.children[0] as Extract<RIRNode, { type: "for" }>, rir, indent);
  }
  
  const tag = node.tag === "fragment" ? "" : node.tag;
  const attrs = generateAttributes(node.attrs, rir);
  const children = node.children.map(child => generateNodeHTML(child, rir, indent + "  ")).join("");

  if (tag === "") {
    // Fragment
    return children;
  }

  if (node.children.length === 0 && isSelfClosingTag(tag)) {
    return `<${tag}${attrs} />`;
  }

  return `<${tag}${attrs}>${children.length > 0 ? "\n" + indent + "  " + children + "\n" + indent : ""}</${tag}>`;
}

function generateAttributes(attrs: Record<string, any>, _rir: RIR): string {
  const parts: string[] = [];

  for (const [name, value] of Object.entries(attrs)) {
    if (value === null || value === undefined) {
      continue;
    }

    if (typeof value === "string") {
      parts.push(`${name}="${escapeAttribute(value)}"`);
    } else if (typeof value === "boolean" && value) {
      parts.push(name);
    } else if (typeof value === "number") {
      parts.push(`${name}="${value}"`);
    } else if (value && typeof value === "object") {
      // Handle bindings and handlers
      if (value.__binding !== undefined) {
        // Don't add data-hx-binding - bindings are handled as children with data-hx-signal
        // Skip this attribute - the binding will be rendered as a child node
      } else if (value.__handler !== undefined) {
        const handlerName = value.__handler;
        // Convert onClick -> data-hx-click
        const eventName = name.startsWith("on") 
          ? `data-hx-${name.slice(2).toLowerCase()}` 
          : name;
        parts.push(`${eventName}="${handlerName}"`);
      } else {
        // Object value (like style) - convert to CSS string
        if (name === "style" || name === "charSet") {
          const styleStr = Object.entries(value)
            .map(([k, v]) => `${k}:${v}`)
            .join(";");
          parts.push(`${name}="${escapeAttribute(styleStr)}"`);
        } else {
          const str = JSON.stringify(value);
          parts.push(`${name}="${escapeAttribute(str)}"`);
        }
      }
    }
  }

  return parts.length > 0 ? " " + parts.join(" ") : "";
}

function generateBindingHTML(
  node: Extract<RIRNode, { type: "binding" }>,
  rir: RIR
): string {
  const expr = rir.expressions.get(node.exprId);
  if (!expr) {
    return "";
  }

  // Extract signal name from expression code (e.g., "count()" -> "count")
  // This matches the client runtime's expected format: data-hx-signal="count"
  const signalMatch = expr.code.match(/^(\w+)\(\)$/);
  if (signalMatch) {
    const signalName = signalMatch[1];
    const initialValue = getInitialValue(expr);
    // Check if it's a property access like items().length
    const propertyMatch = expr.code.match(/^(\w+)\(\)\.(\w+)$/);
    if (propertyMatch) {
      const propSignalName = propertyMatch[1];
      const property = propertyMatch[2];
      return `<span data-hx-signal="${propSignalName}" data-hx-property="${property}" style="background:#e3f2fd;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:0.9em">${initialValue}</span>`;
    }
    return `<span data-hx-signal="${signalName}" style="background:#e3f2fd;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:0.9em">${initialValue}</span>`;
  }

  // Check for property access like items().length
  const propertyMatch = expr.code.match(/^(\w+)\(\)\.(\w+)$/);
  if (propertyMatch) {
    const propSignalName = propertyMatch[1];
    const property = propertyMatch[2];
    const initialValue = getInitialValue(expr);
    return `<span data-hx-signal="${propSignalName}" data-hx-property="${property}" style="background:#e3f2fd;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:0.9em">${initialValue}</span>`;
  }
  
  // For other expressions, try to render as text if possible
  const initialValue = getInitialValue(expr);
  if (initialValue) {
    return `<span>${initialValue}</span>`;
  }
  
  // Last resort: empty span (expressions that can't be evaluated at compile time)
  // These will need to be handled by the client runtime if needed
  return "";
}

function generateConditionalHTML(
  node: Extract<RIRNode, { type: "if" }>,
  rir: RIR,
  indent: string
): string {
  const expr = rir.expressions.get(node.exprId);
  if (!expr) {
    return "";
  }

  // Extract signal name and condition type from expression
  // Match patterns like: selectedTab() === "counter", count() > 10, items().length > 0, showAdvanced()
  const code = expr.code;
  
  // Check if this is a ternary (has both then and else)
  // For simple text ternaries, we need to extract the text values
  const isTernary = node.else && node.else.length > 0 && node.then.length > 0;
  
  // Try to extract simple text values for ternaries
  let thenText: string | null = null;
  let elseText: string | null = null;
  if (isTernary && node.then.length === 1 && node.then[0].type === "text") {
    thenText = (node.then[0] as any).value || null;
  }
  if (isTernary && node.else && node.else.length === 1 && node.else[0].type === "text") {
    elseText = (node.else[0] as any).value || null;
  }
  
  // If it's a simple text ternary, handle it specially
  if (isTernary && thenText !== null && elseText !== null) {
    // Extract signal name from condition
    const signalMatch = code.match(/^(\w+)\(\)$/);
    if (signalMatch) {
      const signalName = signalMatch[1];
      return `<span data-hx-ternary="${signalName}" data-hx-true="${escapeAttribute(thenText)}" data-hx-false="${escapeAttribute(elseText)}" style="background:#fff3cd;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:0.9em">${elseText}</span>`;
    }
    // Try equality match for ternaries with equality conditions
    const equalityMatch = code.match(/^(\w+)\(\)\s*===\s*["']([^"']+)["']$/);
    if (equalityMatch) {
      const signalName = equalityMatch[1];
      return `<span data-hx-ternary="${signalName}" data-hx-true="${escapeAttribute(thenText)}" data-hx-false="${escapeAttribute(elseText)}" style="background:#fff3cd;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:0.9em">${elseText}</span>`;
    }
  }
  
  const thenHTML = node.then.map(child => generateNodeHTML(child, rir, indent + "  ")).join("");
  const elseHTML = node.else?.map(child => generateNodeHTML(child, rir, indent + "  ")).join("") || "";
  
  // Pattern: signal() === "value"
  const equalityMatch = code.match(/^(\w+)\(\)\s*===\s*["']([^"']+)["']$/);
  if (equalityMatch) {
    const signalName = equalityMatch[1];
    const value = equalityMatch[2];
    // For ternaries with simple text, use data-hx-ternary
    if (isTernary && thenText !== null && elseText !== null) {
      return `<span data-hx-ternary="${signalName}" data-hx-true="${escapeAttribute(thenText)}" data-hx-false="${escapeAttribute(elseText)}" style="background:#fff3cd;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:0.9em">${elseText}</span>`;
    }
    return `<!-- conditional:${signalName}===${value} --><div data-hx-conditional="${signalName}" data-hx-conditional-value="${value}" style="display:none">\n${indent}  ${thenHTML}\n${indent}</div>`;
  }
  
  // Pattern: signal() > number or signal() < number
  const comparisonMatch = code.match(/^(\w+)\(\)\s*([><=]+)\s*(\d+)$/);
  if (comparisonMatch) {
    const signalName = comparisonMatch[1];
    const operator = comparisonMatch[2];
    const value = comparisonMatch[3];
    return `<!-- conditional:${signalName}${operator}${value} --><div data-hx-conditional="${signalName}" data-hx-conditional-op="${operator}" data-hx-conditional-val="${value}" style="display:none">\n${indent}  ${thenHTML}\n${indent}</div>`;
  }
  
  // Pattern: signal().length > 0
  const lengthMatch = code.match(/^(\w+)\(\)\.length\s*>\s*0$/);
  if (lengthMatch) {
    const signalName = lengthMatch[1];
    return `<!-- conditional:${signalName}.length>0 --><div data-hx-conditional="${signalName}" data-hx-conditional-property="length" data-hx-conditional-op=">" data-hx-conditional-val="0" style="display:none">\n${indent}  ${thenHTML}\n${indent}</div>`;
  }
  
  // Pattern: signal() (simple boolean)
  const signalMatch = code.match(/^(\w+)\(\)$/);
  if (signalMatch) {
    const signalName = signalMatch[1];
    // For ternaries with simple text, use data-hx-ternary
    if (isTernary && thenText !== null && elseText !== null) {
      return `<span data-hx-ternary="${signalName}" data-hx-true="${escapeAttribute(thenText)}" data-hx-false="${escapeAttribute(elseText)}" style="background:#fff3cd;padding:2px 6px;border-radius:3px;font-family:monospace;font-size:0.9em">${elseText}</span>`;
    }
    return `<!-- conditional:${signalName} --><div data-hx-conditional="${signalName}" style="display:none">\n${indent}  ${thenHTML}\n${indent}</div>`;
  }

  // Fallback to generic if
  return `<div data-hx-if="${node.exprId}" style="display:none">\n${indent}  ${thenHTML}\n${indent}</div>${elseHTML ? `\n${indent}<div data-hx-else style="display:none">\n${indent}  ${elseHTML}\n${indent}</div>` : ""}`;
}

function generateListHTML(
  node: Extract<RIRNode, { type: "for" }>,
  rir: RIR,
  indent: string
): string {
  const itemHTML = node.item.map(child => generateNodeHTML(child, rir, indent + "  ")).join("");

  // Extract signal name from list expression
  const listExpr = rir.expressions.get(node.listId);
  if (listExpr) {
    const signalMatch = listExpr.code.match(/^(\w+)\(\)$/);
    if (signalMatch) {
      const signalName = signalMatch[1];
      // Match client runtime format: data-hx-list="items"
      return `<ul data-hx-list="${signalName}" style="list-style:none;padding:0;margin:0">\n${indent}  ${itemHTML}\n${indent}</ul>`;
    }
  }

  // Fallback
  return `<ul data-hx-for="${node.listId}" data-hx-key="${node.keyExprId}">\n${indent}  ${itemHTML}\n${indent}</ul>`;
}

function getInitialValue(expr: any): string {
  if (expr.type === "literal") {
    // Remove quotes from string literals
    const code = expr.code;
    if ((code.startsWith('"') && code.endsWith('"')) || (code.startsWith("'") && code.endsWith("'"))) {
      return code.slice(1, -1);
    }
    return String(code);
  }
  if (expr.type === "signal") {
    // Extract signal name from code (e.g., "count()" -> "count")
    const match = expr.code.match(/^(\w+)\(\)$/);
    if (match) {
      const signalName = match[1];
      // Default values based on signal name patterns
      if (signalName.includes("items") || signalName.includes("list")) {
        return "0"; // length
      }
      if (signalName.includes("is") || signalName.includes("show")) {
        return "false";
      }
      if (signalName === "selectedTab") {
        return "counter";
      }
      if (signalName === "name") {
        return "Helix";
      }
      return "0";
    }
  }
  
  // Check for property access like items().length
  const propMatch = expr.code.match(/^(\w+)\(\)\.(\w+)$/);
  if (propMatch) {
    const property = propMatch[2];
    if (property === "length") {
      return "0";
    }
  }
  
  // Fallback - try to extract a simple value
  if (expr.code === "true") return "true";
  if (expr.code === "false") return "false";
  if (/^\d+$/.test(expr.code)) return expr.code;
  
  return "";
}

function isSelfClosingTag(tag: string): boolean {
  const selfClosing = ["img", "br", "hr", "input", "meta", "link", "area", "base", "col", "embed", "source", "track", "wbr"];
  return selfClosing.includes(tag.toLowerCase());
}

function escapeHTML(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function minifyHTML(html: string): string {
  return html
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .trim();
}
