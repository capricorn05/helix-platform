import type { HRP } from "./template";
import type { RIR } from "./rir";
import type { ParsedComponent } from "./ast-parser";
export declare function serializeHRP(hrp: HRP): string;
export declare function deserializeHRP(json: string): HRP;
export declare function embedHRP(hrp: HRP): string;
export declare function extractHRP(html: string): HRP | null;
/**
 * Create HRP (Helix Resume Payload) from parsed component and RIR
 */
export declare function createHRP(parsed: ParsedComponent, rir: RIR, buildId: string): HRP;
//# sourceMappingURL=hrp.d.ts.map