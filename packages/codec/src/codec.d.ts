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
export declare function createCodec<T>(options: {
    id: string;
    privacy?: PrivacyClass;
    maxBytes?: number;
    encode: (value: T) => unknown;
    decode: (raw: unknown) => T;
    hash?: (value: T) => string;
    redact?: (value: T) => unknown;
}): Codec<T>;
//# sourceMappingURL=codec.d.ts.map