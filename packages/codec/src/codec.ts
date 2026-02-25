export type PrivacyClass = "public" | "pii" | "secret";

export interface Codec<T> {
  id: string;
  privacy: PrivacyClass;
  maxBytes?: number;
  encode(value: T): unknown;
  decode(raw: unknown): T;
  hash?(value: T): string;
  redact?(value: T): unknown;
}

export function createCodec<T>(options: {
  id: string;
  privacy?: PrivacyClass;
  maxBytes?: number;
  encode: (value: T) => unknown;
  decode: (raw: unknown) => T;
  hash?: (value: T) => string;
  redact?: (value: T) => unknown;
}): Codec<T> {
  return {
    id: options.id,
    privacy: options.privacy || "public",
    maxBytes: options.maxBytes,
    encode: options.encode,
    decode: options.decode,
    hash: options.hash,
    redact: options.redact
  };
}
