import { createCodec } from "./codec";
export const stringCodec = createCodec({
    id: "string",
    privacy: "public",
    encode: (value) => value,
    decode: (raw) => {
        if (typeof raw !== "string") {
            throw new Error("Expected string");
        }
        return raw;
    }
});
//# sourceMappingURL=string.js.map