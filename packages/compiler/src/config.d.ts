export interface HelixConfig {
    buildId: string;
    publicPath: string;
    staticDir: string;
    outDir: string;
    nodeAdapter?: {
        port?: number;
        trustProxy?: boolean;
    };
    edgeAdapter?: {
        env?: (env: any) => any;
        cache?: (ctx: any) => Cache | undefined;
    };
    pgo?: {
        enabled: boolean;
        profilePath: string;
    };
    chronicle?: {
        enabled: boolean;
        deterministic: boolean;
    };
}
//# sourceMappingURL=config.d.ts.map