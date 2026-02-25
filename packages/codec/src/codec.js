export function createCodec(options) {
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
//# sourceMappingURL=codec.js.map