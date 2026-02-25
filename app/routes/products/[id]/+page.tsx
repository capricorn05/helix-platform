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
      <p>Price: ${product().price}</p>
    </div>
  );
}
