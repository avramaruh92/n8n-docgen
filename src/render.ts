// Markdown for one workflow page and for the index.

import { describe, type Description } from "./describe.ts";
import { mermaid } from "./mermaid.ts";
import { isStickyNote, shortType, tagNames, type N8nWorkflow } from "./workflow.ts";

export interface PageRef {
  /** Workflow name. */
  name: string;
  /** Page path relative to the output folder, with forward slashes. */
  page: string;
}

export interface RenderContext {
  /** Source file, relative to where the command runs (shown on the page). */
  source: string;
  /** This page's path relative to the output folder. */
  page: string;
  /** Workflow ID -> page, to link Error Workflows found in the same folder. */
  byId: Map<string, PageRef>;
}

/** Table cell text: one line, no pipe that would split the cell. */
export function cell(text: string): string {
  return text.replace(/\r?\n/g, " ").replace(/\|/g, "\\|").trim();
}

/** Relative link from one page to another, both relative to the output folder. */
export function relativeLink(from: string, to: string): string {
  const a = from.split("/").slice(0, -1);
  const b = to.split("/");
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => ".."), ...b.slice(i)].join("/");
}

function linkText(text: string): string {
  return text.replace(/([[\]\\])/g, "\\$1");
}

function errorWorkflowText(d: Description, ctx: RenderContext): string {
  if (!d.errorWorkflowId) return "**Not set**";
  const ref = ctx.byId.get(d.errorWorkflowId);
  if (!ref) return "Set";
  return `[${linkText(ref.name)}](${relativeLink(ctx.page, ref.page)})`;
}

function truncate(text: string, max: number): string {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 3)}...` : one;
}

export function renderPage(wf: N8nWorkflow, ctx: RenderContext, d: Description = describe(wf)): string {
  const nodes = wf.nodes.filter((n) => !isStickyNote(n));
  const tags = tagNames(wf);
  const out: string[] = [];

  out.push(`# ${wf.name}`, "");
  out.push(`Source: \`${ctx.source}\``, "");
  out.push("| | |", "| --- | --- |");
  out.push(`| Active | ${wf.active ? "Yes" : "No"} |`);
  out.push(`| Nodes | ${nodes.length} |`);
  if (tags.length > 0) out.push(`| Tags | ${cell(tags.join(", "))} |`);
  out.push(`| Error workflow | ${errorWorkflowText(d, ctx)} |`);
  out.push("");

  if (d.warnings.length > 0) {
    out.push("> [!WARNING]");
    d.warnings.forEach((w, i) => {
      if (i > 0) out.push(">");
      out.push(`> ${w}`);
    });
    out.push("");
  }

  out.push("## Flow", "", "```mermaid", mermaid(wf), "```", "");

  out.push("## Triggers", "");
  if (d.triggers.length === 0) {
    out.push("None. This workflow only runs when started by hand or by another workflow.", "");
  } else {
    for (const t of d.triggers) {
      const what = t.details.length > 0 ? t.details.join("; ") : "Runs on start";
      out.push(`- **${t.node}** (\`${t.type}\`): ${what}`);
    }
    out.push("");
  }

  out.push("## Credentials", "");
  if (d.credentials.length === 0) {
    out.push("None.", "");
  } else {
    out.push("| Credential | Type | Used by |", "| --- | --- | --- |");
    for (const c of d.credentials) out.push(`| ${cell(c.name)} | \`${c.type}\` | ${cell(c.nodes.join(", "))} |`);
    out.push("");
  }

  out.push("## Execution data", "", "| Setting | Value |", "| --- | --- |");
  for (const s of d.settings) out.push(`| ${s.label} | ${cell(s.value)} |`);
  out.push("");

  out.push("## Nodes", "", "| Node | Type | Notes |", "| --- | --- | --- |");
  for (const n of nodes) {
    const notes = [n.disabled ? "Disabled" : "", n.notes ? truncate(n.notes, 120) : ""].filter(Boolean).join(". ");
    out.push(`| ${cell(n.name)} | \`${shortType(n.type)}\` | ${cell(notes)} |`);
  }
  out.push("");

  const stickies = wf.nodes
    .filter(isStickyNote)
    .map((n) => (typeof n.parameters?.content === "string" ? n.parameters.content.trim() : ""))
    .filter(Boolean);
  if (stickies.length > 0) {
    out.push("## Sticky notes", "");
    for (const s of stickies) {
      out.push(...s.split(/\r?\n/).map((l) => (l ? `> ${l}` : ">")), "");
    }
  }

  return out.join("\n").trimEnd();
}

export interface IndexRow {
  wf: N8nWorkflow;
  page: string;
  d: Description;
}

export function renderIndex(rows: IndexRow[], title: string): string {
  const out: string[] = [`# ${title}`, ""];
  out.push(`${rows.length} workflow${rows.length === 1 ? "" : "s"}.`, "");
  out.push("| Workflow | Active | Triggers | Nodes | Error workflow | Warnings |", "| --- | --- | --- | --- | --- | --- |");
  for (const { wf, page, d } of rows) {
    const nodes = wf.nodes.filter((n) => !isStickyNote(n)).length;
    const triggers = [...new Set(d.triggers.map((t) => t.kind))].join(", ") || "None";
    out.push(
      `| [${linkText(cell(wf.name))}](${page}) | ${wf.active ? "Yes" : "No"} | ${triggers} | ${nodes} | ${d.errorWorkflowId ? "Set" : "**Not set**"} | ${d.warnings.length > 0 ? `**${d.warnings.length}**` : ""} |`,
    );
  }
  return out.join("\n");
}
