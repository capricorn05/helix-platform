import { createCodec } from "./codec";
export const numberCodec = createCodec({
    id: "number",
    privacy: "public",
    encode: (value) => value,
    decode: (raw) => {
        if (typeof raw !== "number") {
            throw new Error("Expected number");
        }
        return raw;
    }
});
//# sourceMappingURL=number.js.map