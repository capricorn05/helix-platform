import { createCodec } from "./codec";
export const jsonCodec = createCodec({
    id: "json",
    privacy: "public",
    encode: (value) => {
        const json = JSON.stringify(value);
        if (json.length > 10_000_000) {
            throw new Error("JSON payload too large");
        }
        return JSON.parse(json);
    },
    decode: (raw) => raw,
    hash: (value) => {
        return JSON.stringify(value);
    }
});
//# sourceMappingURL=json.js.map