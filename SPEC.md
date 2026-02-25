# Helix Platform Specification v0.5

This document defines the complete Helix platform specification.

## Core Concepts

### Template
Result of TSX compilation; not React VDOM.

### Scope
Resumability unit; smallest independently activatable region of UI, identified by `sid`.

### Signal
Reactive value, read as `sig()`, written via `sig.set(...)`.

### Binding
Compiled link between signals/resources and DOM nodes/attributes.

### RIR
Reactive Intermediate Representation emitted by compiler.

### HRP
Helix Resume Payload shipped with SSR HTML to enable resumability.

### Query
Typed server read operation with caching + tags.

### Action
Typed server mutation with optimistic patches + invalidation.

### Task
Compute unit that can run on client/edge/node (planner chooses).

## Architecture

See the implementation in `packages/` for details on each subsystem.
