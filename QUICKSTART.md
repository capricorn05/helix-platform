# Helix Quick Start Guide

## Creating a Route

Create a file in `app/routes/`:

```typescript
// app/routes/+page.tsx
"use helix";

import { signal } from "@helix/runtime";

const count = signal(0);

function increment() {
  count.update(x => x + 1);
}

export default function Page() {
  return (
    <div>
      <h1>Counter: {count()}</h1>
      <button onClick={increment}>Increment</button>
    </div>
  );
}
```

## Creating a Query

```typescript
// app/actions/products.ts
import { query } from "@helix/server";

export const getProduct = query<{id: string}, Product>(
  async ({ input, ctx }) => {
    // Your data fetching logic
    return await fetchProduct(input.id);
  },
  {
    cache: "user",
    ttlMs: 10_000,
    tags: (input) => [`product:${input.id}`]
  }
);
```

## Using a Query in a Component

```typescript
// app/routes/products/[id]/+page.tsx
"use helix";

import { resource } from "@helix/runtime";
import { getProduct } from "../../../actions/products";

export default function ProductPage({ params }: { params: { id: string } }) {
  const product = resource(
    () => params.id,
    async (id) => {
      const response = await fetch(`/_hx/rpc`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          v: 1,
          kind: "query",
          id: "products:getProduct",
          input: { id }
        })
      });
      const data = await response.json();
      return data.data;
    }
  );

  return (
    <div>
      <h1>{product().name}</h1>
      <p>{product().description}</p>
    </div>
  );
}
```

## Creating an Action

```typescript
// app/actions/cart.ts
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
      { tags: [`cart:${ctx.session.userId}`, `product:${input.productId}`] }
    ]
  }
);
```

## Layouts

```typescript
// app/routes/+layout.tsx
"use helix";

export default function Layout() {
  return (
    <html>
      <head>
        <meta charSet="utf-8" />
        <title>My App</title>
      </head>
      <body>
        <Header />
        <Outlet />
        <Footer />
      </body>
    </html>
  );
}
```

## Key Concepts

### Signals
- Reactive values that track dependencies
- Read with `signal()`, write with `signal.set()`
- Updates trigger only dependent bindings

### Resources
- Async data with caching
- Automatically refetch on key change
- Support for stale-while-revalidate

### Queries
- Server-side read operations
- Automatic caching and invalidation
- Tag-based cache management

### Actions
- Server-side mutations
- CSRF protection
- Idempotency support
- Automatic cache invalidation

### Scopes
- Resumability units
- Activation policies: event, visible, eager
- Independent state management

## Next Steps

- Read [ARCHITECTURE.md](./ARCHITECTURE.md) for architecture details
- See [SPEC.md](./SPEC.md) for complete specification
- Check [IMPLEMENTATION.md](./IMPLEMENTATION.md) for implementation status
