export interface N8nCredentialRef {
    id?: string;
    name?: string;
}
export interface N8nNode {
    id?: string;
    name: string;
    type: string;
    typeVersion?: number;
    parameters?: Record<string, unknown>;
    credentials?: Record<string, N8nCredentialRef>;
    disabled?: boolean;
    notes?: string;
    onError?: string;
}
export interface N8nConnectionTarget {
    node: string;
    type?: string;
    index?: number;
}
/** source node name -> connection type (main, ai_tool, ...) -> output index -> targets */
export type N8nConnections = Record<string, Record<string, Array<N8nConnectionTarget[] | null> | undefined>>;
export interface N8nWorkflow {
    id?: string;
    name: string;
    active?: boolean;
    nodes: N8nNode[];
    connections: N8nConnections;
    settings?: Record<string, unknown>;
    pinData?: Record<string, unknown>;
    tags?: Array<string | {
        name?: string;
    }>;
    [key: string]: unknown;
}
export declare function isWorkflow(value: unknown): value is N8nWorkflow;
/**
 * Workflows in a parsed JSON file. A file holds one workflow (the editor's
 * download, `n8n export:workflow --separate`) or an array of them
 * (`n8n export:workflow --all` without `--separate`). Anything else is not a
 * workflow file and gives an empty list.
 */
export declare function workflowsIn(parsed: unknown): N8nWorkflow[];
/** `n8n-nodes-base.httpRequest` -> `httpRequest`; community nodes keep their package. */
export declare function shortType(type: string): string;
export declare function isStickyNote(node: N8nNode): boolean;
export declare function tagNames(wf: N8nWorkflow): string[];
