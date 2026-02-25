# Helix Platform Architecture

## Overview

Helix is a compiler-first, resumable full-stack platform that compiles TSX into static DOM skeletons and reactive update programs. It eliminates hydration overhead by shipping HTML with minimal resume payloads.

## Core Principles

1. **Compiler-First**: TSX is transformed at build time, not runtime
2. **Fine-Grained Reactivity**: Signals drive bindings directly (no VDOM)
3. **Resumable SSR**: HTML + HRP payload, no full hydration
4. **Full-Stack Types**: Typed query/action/task boundaries
5. **Node + Edge**: Same code runs on both via capability system
6. **Advanced Features**: Automatic compute placement, PGO, Chronicle replay

## Package Structure

### @helix/runtime
Client-side reactive primitives:
- **Signals**: Reactive values with fine-grained tracking
- **Memos**: Derived values with dependency tracking
- **Effects**: Side effects with cleanup
- **Resources**: Async data with caching
- **Scheduler**: Priority-based update scheduling
- **Scope Store**: Resumability unit management
- **DOM Engine**: Binding execution engine

### @helix/server
Server-side data layer:
- **Query**: Typed read operations with caching and tags
- **Action**: Typed mutations with CSRF, idempotency, invalidation
- **ServerContext**: Web-standard request context (Node + Edge compatible)
- **RPC Handler**: Query/action execution endpoint

### @helix/compiler
TSX compilation pipeline:
- **RIR**: Reactive Intermediate Representation
- **Template**: Compiled HTML + RIR + HRP
- **HRP**: Helix Resume Payload serialization
- **Binding Ops**: DOM update instruction set

### @helix/codec
Serialization with privacy classes:
- **Codec Interface**: Encode/decode with privacy labels
- **Privacy Classes**: public, pii, secret
- **Built-in Codecs**: JSON, string, number

### @helix/adapter-node
Node.js runtime adapter:
- Converts Node HTTP to Web Request/Response
- Supports streaming SSR
- Static asset serving

### @helix/adapter-edge
Edge runtime adapter:
- Web API compatibility
- Cache API integration
- KV support

### @helix/compute
Automatic compute placement:
- **Task API**: Compute units with hints
- **Planner**: Determines client/edge/node placement
- **Execution Plan**: Build-time placement decisions

### @helix/chronicle
Intent logging and replay:
- **Intent API**: User action tracking
- **Chronicle Format**: Event stream with optional replay
- **Replay**: Deterministic UI replay

### @helix/cli
Build and development tools:
- `helix dev`: Development server
- `helix build`: Production build
- `helix preview`: Preview production build
- `helix typecheck`: Type checking
- `helix analyze`: Bundle analysis
- `helix replay`: Replay chronicle files

## Data Flow

### SSR Flow
1. Request arrives at adapter (Node/Edge)
2. ServerContext created from Request
3. Route matched, page component executed
4. TSX compiled to HTML + RIR + HRP
5. HTML streamed with embedded HRP
6. Client receives HTML + HRP

### Client Resume Flow
1. Parse HRP from HTML
2. Register event handlers
3. Initialize scope signals/resources
4. Activate scopes on demand (event/visible/eager)
5. Execute binding ops when signals change
6. No template re-rendering

### Query/Action Flow
1. Client calls `query.use()` or `action.use()`
2. RPC request to `/_hx/rpc`
3. Server executes query/action
4. Response with data/cache metadata
5. Client updates query cache
6. Invalidations trigger refetches

## Key Innovations

### Resumability
- Scopes are independently activatable
- HRP contains minimal state (signals, resources, events)
- No full component tree recreation
- Binding-level updates only

### Fine-Grained Reactivity
- Signals track dependencies at read time
- Memos compute only when dependencies change
- DOM updates target specific nodes
- No VDOM diffing overhead

### Capability System
- Compile-time enforcement of Node/Edge/client boundaries
- Prevents secret leakage
- Bundle size control
- Platform-specific API access

### Automatic Compute Placement
- Tasks declare hints (latency, CPU, sensitivity)
- Compiler analyzes constraints
- Planner chooses optimal placement
- Runtime executes on chosen platform

## File Structure

```
app/
  routes/          # File-based routing
    +layout.tsx    # Layout components
    +page.tsx      # Page components
    [id]/          # Dynamic segments
  components/      # Reusable components
  actions/         # Server actions (query/action)
public/            # Static assets
packages/          # Core packages
  runtime/         # Client runtime
  server/          # Server layer
  compiler/        # TSX compiler
  adapter-node/    # Node adapter
  adapter-edge/    # Edge adapter
  codec/           # Serialization
  compute/         # Task placement
  chronicle/       # Intent logging
  cli/             # Build tools
```

## Next Steps

See [IMPLEMENTATION.md](./IMPLEMENTATION.md) for implementation status and roadmap.
