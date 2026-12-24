// The page runs the same code as the CLI, in the browser. The
// Content-Security-Policy in index.html blocks every network request. Text from
// a workflow only ever goes in through textContent, never as HTML.

import { diagrams, imageUrl, MIN_SCALE, type Diagram } from "./diagram.ts";
import { InputError, MAX_BYTES, parts, readExport, viewOf, type View } from "./model.ts";
import type { N8nWorkflow } from "../src/workflow.ts";
import order from "../examples/workflows/order-webhook.json" with { type: "json" };
import report from "../examples/workflows/daily-sales-report.json" with { type: "json" };
import support from "../examples/workflows/support-agent.json" with { type: "json" };
import alert from "../examples/workflows/error-alert.json" with { type: "json" };

function $<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

const els = {
  start: $("start"),
  drop: $("drop"),
  choose: $<HTMLButtonElement>("choose"),
  example: $<HTMLButtonElement>("example"),
  file: $<HTMLInputElement>("file"),
  paste: $<HTMLTextAreaElement>("paste"),
  error: $("error"),
  result: $("result"),
  pickLabel: $("pick-label"),
  pick: $<HTMLSelectElement>("pick"),
  print: $<HTMLButtonElement>("print"),
  copy: $<HTMLButtonElement>("copy"),
  again: $<HTMLButtonElement>("again"),
  name: $("name"),
  warnings: $("warnings"),
  warningsTitle: $("warnings-title"),
  warningList: $("warning-list"),
  flow: $("flow"),
  triggers: $("triggers"),
  credentials: $("credentials"),
};

let workflows: N8nWorkflow[] = [];
let source = "";
let view: View | undefined;
/** Goes up with every load, so a slow one cannot overwrite a newer one. */
let turn = 0;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", className = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (className) e.className = className;
  return e;
}

function rich(text: string): Node[] {
  return parts(text).map((p) => (p.code ? el("code", p.text) : document.createTextNode(p.text)));
}

function showError(message: string): void {
  els.error.textContent = message;
  els.error.hidden = !message;
}

function image(d: Diagram, className: string, alt: string): HTMLImageElement {
  const img = el("img", "", className);
  img.width = Math.round(d.width);
  img.height = Math.round(d.height);
  img.alt = alt;
  // Shrinks to fit, but not past what is readable; then the box scrolls.
  img.style.minWidth = `${Math.round(d.width * MIN_SCALE)}px`;
  img.src = imageUrl(d);
  return img;
}

function showWarnings(v: View): void {
  const n = v.warnings.length;
  els.warnings.classList.toggle("ok", n === 0);
  els.warningsTitle.textContent = n === 0 ? "Nothing to fix: no pinned data, no owner data, no missing error workflow" : `Fix before you hand it over (${n})`;
  els.warningList.replaceChildren(
    ...v.warnings.map((w) => {
      const li = el("li");
      li.append(el("strong", w.title), el("br"), ...rich(w.detail));
      return li;
    }),
  );
}

function showTriggers(v: View): void {
  if (v.triggers.length === 0) {
    els.triggers.replaceChildren(el("li", "Nothing starts it on its own. It runs by hand or from another workflow."));
    return;
  }
  els.triggers.replaceChildren(
    ...v.triggers.map((t) => {
      const li = el("li");
      li.append(el("strong", t.node), t.details && ": ", ...rich(t.details));
      return li;
    }),
  );
}

function showCredentials(v: View): void {
  if (v.credentials.length === 0) {
    els.credentials.replaceChildren(el("p", "None. This workflow uses no credentials."));
    return;
  }
  const table = el("table");
  const head = table.createTHead().insertRow();
  for (const h of ["Credential", "Type", "Used by"]) {
    const th = el("th", h);
    th.scope = "col";
    head.append(th);
  }
  const body = table.createTBody();
  for (const c of v.credentials) {
    const row = body.insertRow();
    const cells: Array<[string, Node]> = [
      ["Credential", el("strong", c.name)],
      ["Type", el("code", c.type)],
      ["Used by", document.createTextNode(c.nodes.join(", "))],
    ];
    for (const [label, node] of cells) {
      const td = row.insertCell();
      td.dataset.label = label;
      td.append(node);
    }
  }
  els.credentials.replaceChildren(table);
}

async function showFlow(v: View, mine: number): Promise<void> {
  try {
    const { across, down, paper } = await diagrams(v.flow);
    if (mine !== turn) return;
    const alt = `Flow diagram of ${v.name}, ${v.nodes} node${v.nodes === 1 ? "" : "s"}`;
    els.flow.replaceChildren(
      image(across, "across", alt),
      image(down, "down", alt),
      ...paper.map((d, i) => image(d, "paper", paper.length > 1 ? `${alt}, part ${i + 1} of ${paper.length}` : alt)),
    );
  } catch {
    if (mine !== turn) return;
    els.flow.replaceChildren(el("p", "This flow could not be drawn. The rest of the page is complete."));
  }
}

async function show(index: number): Promise<void> {
  const mine = ++turn;
  const wf = workflows[index];
  if (!wf) return;
  let next: View;
  try {
    next = viewOf(wf, source);
  } catch (e) {
    view = undefined;
    els.result.hidden = true;
    els.start.hidden = false;
    showError(e instanceof InputError ? e.message : "This file could not be read.");
    return;
  }
  showError("");
  view = next;
  els.name.textContent = next.name;
  showWarnings(next);
  showTriggers(next);
  showCredentials(next);
  els.flow.replaceChildren();
  els.start.hidden = true;
  els.result.hidden = false;
  await showFlow(next, mine);
}

async function load(text: string, from: string): Promise<void> {
  turn++;
  try {
    workflows = readExport(text);
  } catch (e) {
    showError(e instanceof InputError ? e.message : "This file could not be read.");
    return;
  }
  source = from;
  els.pick.replaceChildren(
    ...workflows.map((w, i) => {
      const o = el("option", w.name);
      o.value = String(i);
      return o;
    }),
  );
  els.pickLabel.hidden = workflows.length < 2;
  await show(0);
  if (view) els.name.focus();
}

async function loadFiles(files: FileList | null | undefined): Promise<void> {
  const file = files?.[0];
  if (!file) return;
  if (files.length > 1) return showError("One file at a time, please.");
  if (file.size > MAX_BYTES) return showError("This file is larger than 25 MB. Export one workflow at a time.");
  let text: string;
  try {
    text = await file.text();
  } catch {
    return showError("This file could not be read.");
  }
  await load(text, file.name);
}

function reset(): void {
  turn++;
  workflows = [];
  view = undefined;
  els.paste.value = "";
  els.file.value = "";
  els.flow.replaceChildren();
  els.result.hidden = true;
  els.start.hidden = false;
  showError("");
  els.choose.focus();
}

els.choose.addEventListener("click", () => els.file.click());
els.file.addEventListener("change", async () => {
  await loadFiles(els.file.files);
  els.file.value = "";
});
els.example.addEventListener("click", () => void load(JSON.stringify([order, report, support, alert]), "example.json"));

let timer = 0;
els.paste.addEventListener("input", () => {
  clearTimeout(timer);
  const text = els.paste.value;
  if (!text.trim()) {
    showError("");
    return;
  }
  timer = window.setTimeout(() => void load(text, "pasted JSON"), 250);
});

// Anywhere on the page: a missed drop must not make the browser open the file.
let depth = 0;
const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files") ?? false;
window.addEventListener("dragenter", (e) => {
  if (hasFiles(e) && depth++ === 0) document.body.classList.add("dragging");
});
window.addEventListener("dragleave", (e) => {
  if (hasFiles(e) && --depth <= 0) {
    depth = 0;
    document.body.classList.remove("dragging");
  }
});
window.addEventListener("dragover", (e) => {
  if (hasFiles(e)) e.preventDefault();
});
window.addEventListener("drop", (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  depth = 0;
  document.body.classList.remove("dragging");
  void loadFiles(e.dataTransfer?.files);
});

els.pick.addEventListener("change", () => void show(Number(els.pick.value)));
els.again.addEventListener("click", reset);
els.print.addEventListener("click", () => window.print());

// The document title becomes the PDF's file name.
const title = document.title;
window.addEventListener("beforeprint", () => {
  if (view) document.title = view.name;
});
window.addEventListener("afterprint", () => {
  document.title = title;
});

els.copy.addEventListener("click", async () => {
  if (!view) return;
  let label = "Copied";
  try {
    await navigator.clipboard.writeText(view.markdown);
  } catch {
    label = "Copy failed";
  }
  els.copy.textContent = label;
  setTimeout(() => (els.copy.textContent = "Copy Markdown"), 1500);
});
