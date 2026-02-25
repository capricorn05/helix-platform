import { createCodec, type Codec } from "./codec";

export const stringCodec: Codec<string> = createCodec({
  id: "string",
  privacy: "public",
  encode: (value: string) => value,
  decode: (raw: unknown) => {
    if (typeof raw !== "string") {
      throw new Error("Expected string");
    }
    return raw;
  }
});
