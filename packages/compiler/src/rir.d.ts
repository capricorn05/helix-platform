export type RIRNode = {
    type: "element";
    tag: string;
    attrs: Record<string, any>;
    children: RIRNode[];
} | {
    type: "text";
    value: string;
} | {
    type: "binding";
    exprId: number;
} | {
    type: "scope";
    sid: number;
    policy: "event" | "visible" | "eager";
    children: RIRNode[];
} | {
    type: "if";
    exprId: number;
    then: RIRNode[];
    else?: RIRNode[];
} | {
    type: "for";
    listId: number;
    keyExprId: number;
    item: RIRNode[];
};
export interface RIR {
    scopes: Map<number, RIRScope>;
    expressions: Map<number, RIRExpression>;
    bindings: Map<number, BindingOp[]>;
    handlers: Map<number, RIRHandler>;
}
export interface RIRScope {
    sid: number;
    policy: "event" | "visible" | "eager";
    root: RIRNode;
    signalCount: number;
    resourceCount: number;
}
export interface RIRExpression {
    id: number;
    type: "signal" | "memo" | "resource" | "literal" | "call";
    deps: number[];
    code: string;
}
export interface RIRHandler {
    id: number;
    name: string;
    args: string[];
    code: string;
}
export type BindingOp = {
    op: "TEXT";
    nodeIndex: number;
    exprId: number;
} | {
    op: "ATTR";
    nodeIndex: number;
    name: string;
    exprId: number;
} | {
    op: "PROP";
    nodeIndex: number;
    name: string;
    exprId: number;
} | {
    op: "CLASS_TOGGLE";
    nodeIndex: number;
    className: string;
    exprId: number;
} | {
    op: "STYLE";
    nodeIndex: number;
    propName: string;
    exprId: number;
} | {
    op: "SET_HTML";
    nodeIndex: number;
    exprId: number;
} | {
    op: "IF_START";
    anchorNodeIndex: number;
    blockId: number;
} | {
    op: "IF_UPDATE";
    blockId: number;
    exprId: number;
} | {
    op: "FOR_START";
    anchorNodeIndex: number;
    listId: number;
    keyMode: "key" | "index";
} | {
    op: "FOR_UPDATE";
    listId: number;
    exprId: number;
} | {
    op: "SUSPENSE";
    anchorNodeIndex: number;
    resourceId: number;
    templateReadyId: number;
    templateLoadingId: number;
    templateErrorId: number;
};
//# sourceMappingURL=rir.d.ts.map