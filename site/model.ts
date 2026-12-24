// What the page shows, as plain data. No DOM here, so the tests run it in Node.

import { describe, disabledInActive, ownerFields, pinnedNodes, type CredentialInfo } from "../src/describe.ts";
import { mermaid } from "../src/mermaid.ts";
import { renderPage } from "../src/render.ts";
import { isStickyNote, workflowsIn, type N8nWorkflow } from "../src/workflow.ts";

export const MAX_BYTES = 25 * 1024 * 1024;

/** A problem to show to the person using the page, in plain words. */
export class InputError extends Error {}

/** Workflows in a pasted or dropped export. Throws an InputError with a message to show. */
export function readExport(text: string): N8nWorkflow[] {
  if (text.length > MAX_BYTES) throw new InputError("This file is larger than 25 MB. Export one workflow at a time.");
  const clean = text.replace(/^\uFEFF/, "").trim();
  if (!clean) throw new InputError("The file is empty.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(clean);
  } catch {
    throw new InputError("This is not valid JSON. In n8n, open the workflow menu, choose Download, and use that file.");
  }
  const found = workflowsIn(parsed);
  if (found.length === 0) {
    throw new InputError("No n8n workflow in this JSON. In n8n, open the workflow menu, choose Download, and use that file.");
  }
  return found;
}

export interface Text {
  text: string;
  code: boolean;
}

/** Splits "POST `orders`" into plain and code parts. */
export function parts(text: string): Text[] {
  return text
    .split(/(`[^`]+`)/)
    .filter(Boolean)
    .map((t) => (t.length > 2 && t.startsWith("`") && t.endsWith("`") ? { text: t.slice(1, -1), code: true } : { text: t, code: false }));
}

export interface Warning {
  title: string;
  detail: string;
}

export interface View {
  name: string;
  /** Mermaid source, left to right. */
  flow: string;
  nodes: number;
  triggers: Array<{ node: string; type: string; details: string }>;
  credentials: CredentialInfo[];
  warnings: Warning[];
  /** The same page the CLI writes. */
  markdown: string;
}

function handoverWarnings(wf: N8nWorkflow, handlesErrors: boolean, hasErrorWorkflow: boolean): Warning[] {
  const out: Warning[] = [];
  const pinned = pinnedNodes(wf);
  if (pinned.length > 0) {
    out.push({
      title: `Pinned data on ${pinned.length === 1 ? "1 node" : `${pinned.length} nodes`}`,
      detail: `The export carries the test records pinned on ${pinned.join(", ")}. Unpin them and export again before you send the file.`,
    });
  }
  const owner = ownerFields(wf);
  if (owner.length > 0) {
    out.push({
      title: "Owner data in the export",
      detail: `${owner.map((k) => `\`${k}\``).join(", ")} can hold user names and emails. Remove ${owner.length === 1 ? "it" : "them"} before you send the file.`,
    });
  }
  const disabled = disabledInActive(wf);
  if (disabled.length > 0) {
    out.push({
      title: `${disabled.length === 1 ? "1 disabled node" : `${disabled.length} disabled nodes`} in an active workflow`,
      detail: `Runs skip ${disabled.join(", ")} without an error. Turn ${disabled.length === 1 ? "it" : "them"} on, or delete ${disabled.length === 1 ? "it" : "them"} if no longer needed.`,
    });
  }
  if (!hasErrorWorkflow && !handlesErrors) {
    out.push({
      title: "No error workflow",
      detail: "When a run fails, no workflow picks it up. Choose an Error Workflow in the workflow settings.",
    });
  }
  return out;
}

/** Everything the page shows for one workflow. `source` is the file name. */
export function viewOf(wf: N8nWorkflow, source: string): View {
  try {
    const d = describe(wf);
    return {
      name: wf.name,
      flow: mermaid(wf),
      nodes: wf.nodes.filter((n) => !isStickyNote(n)).length,
      triggers: d.triggers.map((t) => ({ node: t.node, type: t.type, details: t.details.join("; ") || (t.kind === "manual" ? "Started by hand" : "") })),
      credentials: d.credentials,
      warnings: handoverWarnings(wf, d.triggers.some((t) => t.kind === "error"), d.errorWorkflowId !== undefined),
      markdown: `${renderPage(wf, { source: source.replace(/[`\r\n]/g, " "), page: "page.md", byId: new Map() }, d)}\n`,
    };
  } catch {
    throw new InputError(`"${wf.name}" does not look like an export from n8n: some of its fields have an unexpected shape.`);
  }
}
