// Note: BindingOp would be imported from @helix/compiler
// For now, defining locally
export type BindingOp =
  | { op: "TEXT"; nodeIndex: number; exprId: number }
  | { op: "ATTR"; nodeIndex: number; name: string; exprId: number }
  | { op: "PROP"; nodeIndex: number; name: string; exprId: number }
  | { op: "CLASS_TOGGLE"; nodeIndex: number; className: string; exprId: number }
  | { op: "STYLE"; nodeIndex: number; propName: string; exprId: number };
// import { scheduler, Priority } from "./scheduler"; // TODO: Use when implementing scheduler integration

export class DOMEngine {
  private scopes = new Map<number, ScopeDOMState>();
  private expressions = new Map<number, () => any>();

  registerScope(sid: number, ops: BindingOp[], expressions: Map<number, () => any>) {
    this.scopes.set(sid, { sid, ops, nodeMap: new Map() });
    expressions.forEach((expr, id) => {
      this.expressions.set(id, expr);
    });
  }

  updateScope(sid: number) {
    const scope = this.scopes.get(sid);
    if (!scope) return;

    for (const op of scope.ops) {
      this.executeOp(op, scope);
    }
  }

  private executeOp(op: BindingOp, scope: ScopeDOMState) {
    const expr = this.expressions.get(op.exprId || 0);
    if (!expr) return;

    switch (op.op) {
      case "TEXT": {
        const node = this.getNode(scope, op.nodeIndex);
        if (node && node.nodeType === Node.TEXT_NODE) {
          node.textContent = String(expr());
        }
        break;
      }
      case "ATTR": {
        const node = this.getNode(scope, op.nodeIndex);
        if (node && node.nodeType === Node.ELEMENT_NODE) {
          const elem = node as Element;
          const value = expr();
          if (value == null) {
            elem.removeAttribute(op.name);
          } else {
            elem.setAttribute(op.name, String(value));
          }
        }
        break;
      }
      case "PROP": {
        const node = this.getNode(scope, op.nodeIndex);
        if (node && node.nodeType === Node.ELEMENT_NODE) {
          (node as any)[op.name] = expr();
        }
        break;
      }
      case "CLASS_TOGGLE": {
        const node = this.getNode(scope, op.nodeIndex);
        if (node && node.nodeType === Node.ELEMENT_NODE) {
          const elem = node as Element;
          if (expr()) {
            elem.classList.add(op.className);
          } else {
            elem.classList.remove(op.className);
          }
        }
        break;
      }
      case "STYLE": {
        const node = this.getNode(scope, op.nodeIndex);
        if (node && node.nodeType === Node.ELEMENT_NODE) {
          const elem = node as HTMLElement;
          (elem.style as any)[op.propName] = expr();
        }
        break;
      }
      // More ops would be implemented here
    }
  }

  private getNode(scope: ScopeDOMState, nodeIndex: number): Node | null {
    if (!scope.nodeMap.has(nodeIndex)) {
      // Would find node by data-hx-node-index attribute or traversal
      const marker = document.querySelector(`[data-hx-sid="${scope.sid}"][data-hx-node="${nodeIndex}"]`);
      if (marker) {
        scope.nodeMap.set(nodeIndex, marker);
      }
    }
    return scope.nodeMap.get(nodeIndex) || null;
  }
}

interface ScopeDOMState {
  sid: number;
  ops: BindingOp[];
  nodeMap: Map<number, Node>;
}

export const domEngine = new DOMEngine();
