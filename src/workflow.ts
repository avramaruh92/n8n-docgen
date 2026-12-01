// The parts of an exported n8n workflow that n8n-docgen reads. Exports carry
// more fields; anything not listed here is ignored.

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
export type N8nConnections = Record<
  string,
  Record<string, Array<N8nConnectionTarget[] | null> | undefined>
>;

export interface N8nWorkflow {
  id?: string;
  name: string;
  active?: boolean;
  nodes: N8nNode[];
  connections: N8nConnections;
  settings?: Record<string, unknown>;
  pinData?: Record<string, unknown>;
  tags?: Array<string | { name?: string }>;
  [key: string]: unknown;
}

export function isWorkflow(value: unknown): value is N8nWorkflow {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return (
    Array.isArray(v.nodes) &&
    v.nodes.every(
      (n) =>
        typeof n === "object" &&
        n !== null &&
        typeof (n as Record<string, unknown>).name === "string" &&
        typeof (n as Record<string, unknown>).type === "string",
    ) &&
    (v.connections === undefined || (typeof v.connections === "object" && v.connections !== null))
  );
}

/**
 * Workflows in a parsed JSON file. A file holds one workflow (the editor's
 * download, `n8n export:workflow --separate`) or an array of them
 * (`n8n export:workflow --all` without `--separate`). Anything else is not a
 * workflow file and gives an empty list.
 */
export function workflowsIn(parsed: unknown): N8nWorkflow[] {
  const items = Array.isArray(parsed) ? parsed : [parsed];
  const out: N8nWorkflow[] = [];
  for (const item of items) {
    if (!isWorkflow(item)) continue;
    out.push({
      ...item,
      name: typeof item.name === "string" && item.name.trim() ? item.name : "Untitled workflow",
      connections: item.connections ?? {},
    });
  }
  return out;
}

const PREFIXES = ["n8n-nodes-base.", "@n8n/n8n-nodes-langchain.", "n8n-nodes-langchain."];

/** `n8n-nodes-base.httpRequest` -> `httpRequest`; community nodes keep their package. */
export function shortType(type: string): string {
  for (const p of PREFIXES) if (type.startsWith(p)) return type.slice(p.length);
  return type;
}

export function isStickyNote(node: N8nNode): boolean {
  return shortType(node.type) === "stickyNote";
}

export function tagNames(wf: N8nWorkflow): string[] {
  return (wf.tags ?? [])
    .map((t) => (typeof t === "string" ? t : t?.name))
    .filter((t): t is string => typeof t === "string" && t.length > 0);
}
