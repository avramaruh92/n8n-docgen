import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { diagrams, imageUrl, MIN_SCALE, paperScale } from "../site/diagram.ts";
import { InputError, parts, readExport, viewOf } from "../site/model.ts";
import { mermaid, type N8nWorkflow } from "../src/index.ts";

const at = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const read = (p: string) => readFileSync(at(p), "utf8");
const example = (name: string) => readExport(read(`examples/workflows/${name}.json`))[0]!;

function wf(partial: Partial<N8nWorkflow>): N8nWorkflow {
  return { name: "Test", nodes: [], connections: {}, ...partial };
}

test("page input: one workflow, an --all array, a BOM, nodes copied from the editor", () => {
  const one = read("examples/workflows/order-webhook.json");
  assert.equal(readExport(one)[0]?.name, "New order webhook");
  assert.equal(readExport(`\uFEFF${one}\n`).length, 1);
  assert.deepEqual(
    readExport(`[${one},${read("examples/workflows/error-alert.json")}]`).map((w) => w.name),
    ["New order webhook", "Error alert"],
  );
  assert.equal(readExport('{"nodes":[{"name":"A","type":"x.a"}],"connections":{}}')[0]?.name, "Untitled workflow");
});

test("page input: anything else gets a message that says what to do", () => {
  const message = (text: string) => {
    try {
      readExport(text);
    } catch (e) {
      assert.ok(e instanceof InputError);
      return e.message;
    }
    return assert.fail("no error");
  };
  assert.match(message(" \n"), /empty/);
  assert.match(message("{oops"), /not valid JSON.*Download/);
  for (const other of ["null", "3", '"text"', "[]", "{}", '{"name":"package","version":"1.0.0"}', '{"nodes":[{"foo":1}]}']) {
    assert.match(message(other), /No n8n workflow.*Download/, other);
  }
  assert.match(message(" ".repeat(25 * 1024 * 1024 + 1)), /25 MB/);
});

test("page input: fields of the wrong shape give a message, not a crash", () => {
  const node = { name: "A", type: "x.a" };
  for (const bad of [
    { nodes: [node], tags: 5 },
    { nodes: [node], connections: { A: { main: 7 } } },
    { nodes: [node], connections: { A: { main: ["x"] } } },
    { nodes: [{ ...node, notes: { a: 1 } }] },
  ]) {
    const w = readExport(JSON.stringify(bad))[0]!;
    try {
      viewOf(w, "x.json");
    } catch (e) {
      assert.ok(e instanceof InputError, String(e));
    }
  }
});

test("page view: triggers, credentials and Markdown match the CLI", () => {
  const v = viewOf(example("daily-sales-report"), "examples/workflows/daily-sales-report.json");
  assert.deepEqual(v.triggers, [
    { node: "Every morning", type: "scheduleTrigger", details: "Every day at 07:30; Cron `0 18 * * 5`" },
  ]);
  assert.deepEqual(v.credentials, [
    { name: "Mail relay", type: "smtp", nodes: ["Old email report"] },
    { name: "Shop API", type: "httpHeaderAuth", nodes: ["Get yesterday's orders"] },
    { name: "Team Slack", type: "slackApi", nodes: ["Post to #sales", 'Post "no sales"'] },
  ]);
  for (const f of readdirSync(at("examples/workflows"))) {
    const page = read(`examples/docs/${f.replace(".json", ".md")}`);
    // Alone on the page there is no other page to link an error workflow to.
    const cli = page.replace(/^<!--.*\n/, "").replace(/<!-- n8n-docgen:end -->\n$/, "").replace(/\[Error alert\]\(error-alert\.md\)/, "Set");
    assert.equal(viewOf(example(f.replace(".json", "")), `examples/workflows/${f}`).markdown, cli, f);
  }
});

test("page warnings: pinned data, owner data and no error workflow, never their content", () => {
  const v = viewOf(example("order-webhook"), "order.json");
  assert.deepEqual(v.warnings.map((w) => w.title), ["Pinned data on 1 node", "Owner data in the export", "No error workflow"]);
  assert.match(v.warnings[0]!.detail, /Order received/);
  assert.ok(!JSON.stringify(v).includes("@example.com"));
  assert.deepEqual(viewOf(example("daily-sales-report"), "x.json").warnings.map((w) => w.title), ["1 disabled node in an active workflow"]);
  // A workflow that handles errors for others does not need one itself.
  assert.deepEqual(viewOf(example("error-alert"), "x.json").warnings, []);
});

test("page text: backticks become code parts, everything stays text", () => {
  assert.deepEqual(parts("POST `in`; <b>"), [
    { text: "POST ", code: false },
    { text: "in", code: true },
    { text: "; <b>", code: false },
  ]);
  assert.deepEqual(parts("a ` b"), [{ text: "a ` b", code: false }]);
});

const HOSTILE = wf({
  name: "<img src=x onerror=alert(1)>",
  nodes: [
    { name: '<img src=x onerror=alert(1)> "]; click n1 "javascript:alert(1)"', type: "x.webhook" },
    { name: '%%{init: {"securityLevel": "loose", "themeCSS": "*{background:url(https://example.com)}"}}%%', type: "x.a" },
    { name: "</text><script>alert(1)</script>\u2028\nend", type: "x.b" },
    { name: "**bold** `md` $$x$$ fa:fa-home", type: "x.c" },
    { name: "__proto__", type: "x.d" },
    { name: "", type: "x.e" },
  ],
  connections: {
    __proto__: {},
    "": { "ai_x .-> n1; click n1 \"javascript:alert(1)\"\n  n9[bad]": [[{ node: "__proto__" }]], "--": [[{ node: "__proto__" }]] },
  },
});

test("hostile names and connection types cannot leave their label", () => {
  const flow = mermaid(HOSTILE);
  assert.equal(flow.split("\n").length, 1 + 6 + 2);
  assert.ok(flow.includes("  n6 -. link .-> n5"));
  assert.doesNotMatch(flow, /^\s*(click|n9)|%%/m);
});

test("the drawn SVG has no script, handler, link, HTML or outside resource", async () => {
  const { across, down, paper } = await diagrams(viewOf(HOSTILE, "x.json").flow);
  for (const { svg } of [across, down, ...paper]) {
    const tags = new Set([...svg.matchAll(/<([a-zA-Z][\w:-]*)/g)].map((m) => m[1]));
    for (const t of tags) assert.ok(["svg", "g", "path", "rect", "text", "tspan", "style", "defs", "marker", "title", "desc", "circle", "polygon", "line"].includes(t!), t);
    const markup = [...svg.matchAll(/<[^>]*>/g)].map((m) => m[0].replace(/"[^"]*"/g, '""')).join("");
    assert.doesNotMatch(markup, /\son\w+=|\shref=/i);
    // Label text may say anything; attributes and style sheets may not load anything.
    const attributes = [...svg.matchAll(/<[^>]*>/g)].join("");
    const styles = [...svg.matchAll(/<style[^>]*>(.*?)<\/style>/gs)].map((m) => m[1]).join("");
    assert.doesNotMatch(attributes + styles, /@import|url\(\s*(&quot;|['"])?(https?:)?\/\//i);
  }
  assert.ok(imageUrl(across).startsWith("data:image/svg+xml;charset=utf-8,%3Csvg"));
});

test("diagrams: real size for <img>, and long flows turn downwards and split on paper", async () => {
  const small = await diagrams(viewOf(example("error-alert"), "x.json").flow);
  assert.deepEqual(small.paper, [small.across]);
  assert.match(small.across.svg, /^<svg[^>]* width="[\d.]+" height="[\d.]+"/);

  const names = Array.from({ length: 300 }, (_, i) => `Step ${i + 1}`);
  const chain = (n: number) =>
    wf({
      nodes: names.slice(0, n).map((name) => ({ name, type: "x.set" })),
      connections: Object.fromEntries(names.slice(0, n - 1).map((name, i) => [name, { main: [[{ node: names[i + 1]! }]] }])),
    });
  const medium = await diagrams(mermaid(chain(8)));
  assert.deepEqual(medium.paper, [medium.down]);

  const long = await diagrams(mermaid(chain(300)));
  assert.ok(long.paper.length > 5);
  for (const part of long.paper) assert.ok(paperScale(part) >= MIN_SCALE);
  assert.ok(Math.abs(long.paper.reduce((sum, d) => sum + d.height, 0) - long.down.height) < 0.01);
});

test("the page keeps everything in the browser", () => {
  const html = read("site/index.html");
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1] ?? "";
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /connect-src 'none'/);
  assert.match(csp, /script-src 'self';/);
  assert.match(csp, /style-src 'self';/);
  assert.match(csp, /img-src data:;/);
  assert.doesNotMatch(html, /(src|<link[^>]*href)="(https?:)?\/\//);
  const app = read("site/app.ts") + read("site/diagram.ts") + read("site/model.ts");
  assert.doesNotMatch(app, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|fetch\(|localStorage/);
});
