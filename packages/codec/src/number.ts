import { createCodec, type Codec } from "./codec";

export const numberCodec: Codec<number> = createCodec({
  id: "number",
  privacy: "public",
  encode: (value: number) => value,
  decode: (raw: unknown) => {
    if (typeof raw !== "number") {
      throw new Error("Expected number");
    }
    return raw;
  }
});
