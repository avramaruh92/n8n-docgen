// The parts of an exported n8n workflow that n8n-docgen reads. Exports carry
// more fields; anything not listed here is ignored.
export function isWorkflow(value) {
    if (typeof value !== "object" || value === null || Array.isArray(value))
        return false;
    const v = value;
    return (Array.isArray(v.nodes) &&
        v.nodes.every((n) => typeof n === "object" &&
            n !== null &&
            typeof n.name === "string" &&
            typeof n.type === "string") &&
        (v.connections === undefined || (typeof v.connections === "object" && v.connections !== null)));
}
/**
 * Workflows in a parsed JSON file. A file holds one workflow (the editor's
 * download, `n8n export:workflow --separate`) or an array of them
 * (`n8n export:workflow --all` without `--separate`). Anything else is not a
 * workflow file and gives an empty list.
 */
export function workflowsIn(parsed) {
    const items = Array.isArray(parsed) ? parsed : [parsed];
    const out = [];
    for (const item of items) {
        if (!isWorkflow(item))
            continue;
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
export function shortType(type) {
    for (const p of PREFIXES)
        if (type.startsWith(p))
            return type.slice(p.length);
    return type;
}
export function isStickyNote(node) {
    return shortType(node.type) === "stickyNote";
}
export function tagNames(wf) {
    return (wf.tags ?? [])
        .map((t) => (typeof t === "string" ? t : t?.name))
        .filter((t) => typeof t === "string" && t.length > 0);
}
