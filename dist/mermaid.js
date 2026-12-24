// Mermaid flowchart of a workflow's nodes and connections.
import { isTriggerNode } from "./describe.js";
import { isStickyNote, shortType } from "./workflow.js";
/** Mermaid entity codes, so any node name is a safe label. */
export function mermaidLabel(text) {
    const label = text
        .replace(/#/g, "#35;")
        .replace(/"/g, "#quot;")
        .replace(/&/g, "#amp;")
        .replace(/</g, "#lt;")
        .replace(/>/g, "#gt;")
        .replace(/`/g, "#96;")
        .replace(/%%/g, "#37;#37;") // %%{init}%% is a directive even inside quotes
        .replace(/[\r\n]+/g, " ");
    return label || " ";
}
/** Connection types come from the file, so only letters, digits, spaces and _ stay. */
function edgeLabel(text) {
    return text.replace(/[^\p{L}\p{N}_ ]+/gu, " ").trim() || "link";
}
function outputLabel(type, version, index, outputs, errorOutput) {
    // Loop Over Items: version 2 has loop first, version 3 has done first. Version 1 has one output.
    if (type === "splitInBatches" && version >= 2 && index < 2)
        return (index === 0) === (version >= 3) ? "done" : "loop";
    if (errorOutput && index === outputs - 1)
        return "error";
    if (type === "if")
        return index === 0 ? "true" : index === 1 ? "false" : String(index);
    if (type === "filter")
        return index === 0 ? "kept" : "discarded";
    if (outputs > 1)
        return String(index);
    return "";
}
export function mermaid(wf) {
    const nodes = wf.nodes.filter((n) => !isStickyNote(n));
    const ids = new Map();
    nodes.forEach((n, i) => ids.set(n.name, `n${i + 1}`));
    const lines = ["flowchart LR"];
    for (const n of nodes) {
        const id = ids.get(n.name);
        const label = `"${mermaidLabel(n.name)}"`;
        lines.push(isTriggerNode(n) ? `  ${id}([${label}])` : `  ${id}[${label}]`);
    }
    for (const n of nodes) {
        const from = ids.get(n.name);
        const byType = wf.connections[n.name] ?? {};
        const type = shortType(n.type);
        for (const connType of Object.keys(byType).sort((a, b) => (a === "main" ? -1 : b === "main" ? 1 : a.localeCompare(b)))) {
            const outputs = byType[connType] ?? [];
            outputs.forEach((targets, index) => {
                for (const target of targets ?? []) {
                    const to = ids.get(target?.node);
                    if (!to)
                        continue;
                    if (connType === "main") {
                        const label = outputLabel(type, n.typeVersion ?? 1, index, outputs.length, n.onError === "continueErrorOutput");
                        lines.push(label ? `  ${from} -->|${label}| ${to}` : `  ${from} --> ${to}`);
                    }
                    else {
                        // AI sub-nodes (model, memory, tools) plug into their parent node.
                        const label = edgeLabel(connType.replace(/^ai_/, "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase());
                        lines.push(`  ${from} -. ${label} .-> ${to}`);
                    }
                }
            });
        }
    }
    const disabled = nodes.filter((n) => n.disabled).map((n) => ids.get(n.name));
    if (disabled.length > 0) {
        lines.push("  classDef disabled stroke-dasharray: 5 5,opacity:0.5");
        lines.push(`  class ${disabled.join(",")} disabled`);
    }
    return lines.join("\n");
}
