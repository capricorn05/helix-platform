# Helix Platform v0.5

Compiler-first, resumable full-stack platform for TypeScript.

## What is Helix?

Helix is a platform, not just a UI library:

- **Compiler-first UI**: TSX is compiled into static DOM skeleton + reactive update programs
- **Fine-grained state**: signals drive bindings directly (no component re-render loop)
- **Resumable SSR**: ship HTML + minimal resume payload; no full hydration
- **Full-stack types**: the only network boundary is typed `query()` / `action()` / `task()`
- **Node + Edge**: same app runs on Node SSR and Edge Web APIs, enforced by capabilities
- **"Unfair advantages"**: automatic compute placement + profile-guided optimization + intent log + replay

## Status

This is a foundational implementation of the Helix platform specification. Core packages are structured and key APIs are defined. See [IMPLEMENTATION.md](./IMPLEMENTATION.md) for detailed status.

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Type check
npm run typecheck
```

## Project Structure

```
app/
  routes/          # File-based routing
    +layout.tsx    # Layout components
    +page.tsx      # Page components
    [id]/          # Dynamic route segments
  components/      # Reusable components
  actions/         # Server actions (query/action)
public/            # Static assets
packages/          # Core packages (monorepo)
  runtime/         # Client runtime (signals, effects, resources)
  server/          # Server layer (query, action, RPC)
  compiler/        # TSX → RIR compiler
  adapter-node/    # Node.js adapter
  adapter-edge/    # Edge runtime adapter
  codec/           # Serialization codecs
  compute/         # Task placement
  chronicle/       # Intent logging & replay
  cli/             # Build tools
```

## Core Concepts

### Signals
```typescript
import { signal } from "@helix/runtime";

const count = signal(0);
count();        // read (tracked)
count.set(1);   // write
count.update(x => x + 1);
```

### Queries
```typescript
import { query } from "@helix/server";

export const getProduct = query<{id: string}, Product>(
  async ({ input, ctx }) => {
    return await ctx.db.products.findById(input.id);
  },
  {
    cache: "user",
    ttlMs: 10_000,
    tags: (input) => [`product:${input.id}`]
  }
);
```

### Actions
```typescript
import { action } from "@helix/server";

export const addToCart = action<{productId: string; qty: number}, {ok: boolean}>(
  async ({ input, ctx }) => {
    await ctx.db.cart.add(ctx.session.userId, input);
    return { ok: true };
  },
  {
    idempotency: "required",
    csrf: true,
    invalidates: (input, ctx) => [
      { tags: [`cart:${ctx.session.userId}`] }
    ]
  }
);
```

## Documentation

- [SPEC.md](./SPEC.md) - Complete platform specification
- [ARCHITECTURE.md](./ARCHITECTURE.md) - Architecture overview
- [IMPLEMENTATION.md](./IMPLEMENTATION.md) - Implementation status

## License

MIT
