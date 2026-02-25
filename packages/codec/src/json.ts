import { createCodec, type Codec } from "./codec";

export const jsonCodec: Codec<any> = createCodec({
  id: "json",
  privacy: "public",
  encode: (value: any) => {
    const json = JSON.stringify(value);
    if (json.length > 10_000_000) {
      throw new Error("JSON payload too large");
    }
    return JSON.parse(json);
  },
  decode: (raw: unknown) => raw,
  hash: (value: any) => {
    return JSON.stringify(value);
  }
});
