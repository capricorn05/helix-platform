import type { Signal } from "./signal";

export type ScopeId = number;

export type ActivationPolicy = "event" | "visible" | "eager";

export interface Scope {
  sid: ScopeId;
  policy: ActivationPolicy;
  signals: Map<number, Signal<any>>;
  resources: Map<number, any>;
  events: Map<string, EventHandler>;
  activated: boolean;
}

export interface ScopeStore {
  get(sid: ScopeId): Scope | undefined;
  create(sid: ScopeId, policy?: ActivationPolicy): Scope;
  activate(sid: ScopeId): void;
}

export type EventHandler = (event: Event, ...args: any[]) => void;

class ScopeStoreImpl implements ScopeStore {
  private scopes = new Map<ScopeId, Scope>();

  get(sid: ScopeId): Scope | undefined {
    return this.scopes.get(sid);
  }

  create(sid: ScopeId, policy: ActivationPolicy = "event"): Scope {
    if (this.scopes.has(sid)) {
      return this.scopes.get(sid)!;
    }
    const scope: Scope = {
      sid,
      policy,
      signals: new Map(),
      resources: new Map(),
      events: new Map(),
      activated: false
    };
    this.scopes.set(sid, scope);
    return scope;
  }

  activate(sid: ScopeId): void {
    const scope = this.scopes.get(sid);
    if (scope && !scope.activated) {
      scope.activated = true;
      // Initialize signals and resources
      // This would be populated from HRP in real implementation
    }
  }
}

export function scope(sid: ScopeId, policy?: ActivationPolicy): Scope {
  return globalScopeStore.create(sid, policy);
}

export const globalScopeStore: ScopeStore = new ScopeStoreImpl();
