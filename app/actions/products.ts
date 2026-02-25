import { query, action } from "@helix/server";

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
}

export const getProduct = query<{ id: string }, Product>(
  async ({ input, ctx }) => {
    // Mock implementation
    return {
      id: input.id,
      name: "Example Product",
      description: "This is an example product",
      price: 29.99
    };
  },
  {
    cache: "user",
    ttlMs: 10_000,
    tags: (input) => [`product:${input.id}`]
  }
);

export const addToCart = action<{ productId: string; qty: number }, { ok: boolean }>(
  async ({ input, ctx }) => {
    // Mock implementation
    return { ok: true };
  },
  {
    idempotency: "required",
    csrf: true,
    invalidates: (input, ctx) => [
      { tags: [`cart:${ctx.session.userId || "anonymous"}`, `product:${input.productId}`] }
    ]
  }
);
