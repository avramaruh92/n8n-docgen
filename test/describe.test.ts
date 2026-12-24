import { test } from "node:test";
import assert from "node:assert/strict";
import {
  credentials,
  describeScheduleRules,
  describeTimeItems,
  mermaid,
  merge,
  renderPage,
  settings,
  triggers,
  warnings,
  workflowsIn,
  type N8nWorkflow,
} from "../src/index.ts";

function wf(partial: Partial<N8nWorkflow>): N8nWorkflow {
  return { name: "Test", nodes: [], connections: {}, ...partial };
}

test("schedule rules read like a sentence", () => {
  assert.deepEqual(
    describeScheduleRules({
      rule: {
        interval: [
          { field: "days", triggerAtHour: 7, triggerAtMinute: 5 },
          { field: "hours", hoursInterval: 2, triggerAtMinute: 15 },
          { field: "minutes", minutesInterval: 10 },
          { field: "weeks", triggerAtDay: [1, 4], triggerAtHour: 9 },
          { field: "months", monthsInterval: 3, triggerAtDayOfMonth: 15, triggerAtHour: 6 },
          { field: "cronExpression", expression: "0 9 * * 1-5" },
        ],
      },
    }),
    [
      "Every day at 07:05",
      "Every 2 hours at minute 15",
      "Every 10 minutes",
      "Every week on Mon, Thu at 09:00",
      "Every 3 months on day 15 at 06:00",
      "Cron `0 9 * * 1-5`",
    ],
  );
});

test("an empty schedule rule is n8n's default: every day at midnight", () => {
  assert.deepEqual(describeScheduleRules({}), ["Every day at 00:00"]);
  assert.deepEqual(describeScheduleRules({ rule: { interval: [{}] } }), ["Every day at 00:00"]);
});

test("legacy Cron node and polling triggers", () => {
  assert.deepEqual(
    describeTimeItems({
      item: [
        { mode: "everyMinute" },
        { mode: "everyHour", minute: 30 },
        { mode: "everyWeek", weekday: 5, hour: 18 },
        { mode: "everyX", value: 15, unit: "minutes" },
        { mode: "custom", cronExpression: "*/5 * * * *" },
      ],
    }),
    ["Every minute", "Every hour at minute 30", "Every week on Fri at 18:00", "Every 15 minutes", "Cron `*/5 * * * *`"],
  );
  const t = triggers(
    wf({
      nodes: [
        { name: "Inbox", type: "n8n-nodes-base.gmailTrigger", parameters: { pollTimes: { item: [{ mode: "everyMinute" }] } } },
      ],
    }),
  );
  assert.deepEqual(t[0]?.details, ["Polls: Every minute"]);
  assert.equal(t[0]?.kind, "poll");
});

test("webhook, manual, error and sub-workflow triggers", () => {
  const t = triggers(
    wf({
      nodes: [
        { name: "Hook", type: "n8n-nodes-base.webhook", parameters: { httpMethod: "POST", path: "in" } },
        { name: "Hook2", type: "n8n-nodes-base.webhook", parameters: {} },
        { name: "Click", type: "n8n-nodes-base.manualTrigger" },
        { name: "Err", type: "n8n-nodes-base.errorTrigger" },
        { name: "Sub", type: "n8n-nodes-base.executeWorkflowTrigger" },
        { name: "Not a trigger", type: "n8n-nodes-base.set" },
      ],
    }),
  );
  assert.deepEqual(
    t.map((x) => [x.node, x.kind, x.details[0]]),
    [
      ["Hook", "webhook", "POST `in`"],
      ["Hook2", "webhook", "GET"],
      ["Click", "manual", undefined],
      ["Err", "error", "Runs when a workflow that names this one as its Error Workflow fails"],
      ["Sub", "workflow", "Called by another workflow"],
    ],
  );
});

test("credentials: names and types, grouped, never IDs", () => {
  const w = wf({
    nodes: [
      { name: "A", type: "x.a", credentials: { slackApi: { id: "secret-id-1", name: "Team Slack" } } },
      { name: "B", type: "x.b", credentials: { slackApi: { id: "secret-id-1", name: "Team Slack" }, smtp: { id: "secret-id-2", name: "Mail" } } },
    ],
  });
  assert.deepEqual(credentials(w), [
    { name: "Mail", type: "smtp", nodes: ["B"] },
    { name: "Team Slack", type: "slackApi", nodes: ["A", "B"] },
  ]);
  const page = renderPage(w, { source: "w.json", page: "w.md", byId: new Map() });
  assert.ok(!page.includes("secret-id"));
});

test("execution settings fall back to the instance default", () => {
  const s = Object.fromEntries(settings(wf({})).map((x) => [x.label, x.value]));
  assert.equal(s["Successful runs"], "Instance default");
  assert.equal(s["Timeout"], "None");
  const t = Object.fromEntries(
    settings(wf({ settings: { saveDataSuccessExecution: "none", saveManualExecutions: true, executionTimeout: 60, timezone: "Europe/Berlin" } })).map((x) => [x.label, x.value]),
  );
  assert.equal(t["Successful runs"], "Not saved");
  assert.equal(t["Manual runs"], "Saved");
  assert.equal(t["Timeout"], "60 s");
  assert.equal(t["Timezone"], "Europe/Berlin");
});

test("warnings for pinned data and owner data, without their content", () => {
  const w = wf({
    pinData: { Hook: [{ json: { email: "alice@example.com" } }] },
    shared: [{ project: { name: "Alice <alice@example.com>" } }],
  });
  const ws = warnings(w);
  assert.equal(ws.length, 2);
  assert.match(ws[0]!, /Pinned data on 1 node \(Hook\)/);
  assert.match(ws[1]!, /`shared`/);
  assert.ok(!ws.join(" ").includes("alice"));
  assert.deepEqual(warnings(wf({ pinData: {}, shared: [] })), []);
});

test("warning for disabled nodes, only when the workflow is active", () => {
  const nodes = [
    { name: "Hook", type: "n8n-nodes-base.webhook" },
    { name: "Alert", type: "n8n-nodes-base.slack", disabled: true },
  ];
  const ws = warnings(wf({ active: true, nodes }));
  assert.equal(ws.length, 1);
  assert.match(ws[0]!, /^Disabled node in an active workflow \(Alert\)/);
  assert.deepEqual(warnings(wf({ active: false, nodes })), []);
});

test("mermaid: triggers as stadiums, IF labels, error outputs, AI sub-nodes, disabled nodes", () => {
  const w = wf({
    nodes: [
      { name: "Start", type: "n8n-nodes-base.manualTrigger" },
      { name: "Check", type: "n8n-nodes-base.if" },
      { name: "Save", type: "n8n-nodes-base.postgres", onError: "continueErrorOutput" },
      { name: "Alert", type: "n8n-nodes-base.slack", disabled: true },
      { name: "Agent", type: "@n8n/n8n-nodes-langchain.agent" },
      { name: "Model", type: "@n8n/n8n-nodes-langchain.lmChatOpenAi" },
      { name: "Note", type: "n8n-nodes-base.stickyNote", parameters: { content: "hi" } },
    ],
    connections: {
      Start: { main: [[{ node: "Check" }]] },
      Check: { main: [[{ node: "Save" }], [{ node: "Agent" }]] },
      Save: { main: [[], [{ node: "Alert" }]] },
      Model: { ai_languageModel: [[{ node: "Agent" }]] },
      Ghost: { main: [[{ node: "Nowhere" }]] },
    },
  });
  assert.equal(
    mermaid(w),
    [
      "flowchart LR",
      '  n1(["Start"])',
      '  n2["Check"]',
      '  n3["Save"]',
      '  n4["Alert"]',
      '  n5["Agent"]',
      '  n6["Model"]',
      "  n1 --> n2",
      "  n2 -->|true| n3",
      "  n2 -->|false| n5",
      "  n3 -->|error| n4",
      "  n6 -. language model .-> n5",
      "  classDef disabled stroke-dasharray: 5 5,opacity:0.5",
      "  class n4 disabled",
    ].join("\n"),
  );
});

test("mermaid: Loop Over Items says done and loop, in the order of its version", () => {
  const arrows = (typeVersion: number, onError?: string) =>
    mermaid(
      wf({
        nodes: [
          { name: "Loop", type: "n8n-nodes-base.splitInBatches", typeVersion, onError },
          { name: "A", type: "x.y" },
          { name: "B", type: "x.y" },
          { name: "C", type: "x.y" },
        ],
        connections: { Loop: { main: typeVersion === 1 ? [[{ node: "A" }]] : [[{ node: "A" }], [{ node: "B" }], ...(onError ? [[{ node: "C" }]] : [])] } },
      }),
    ).split("\n").filter((l) => l.includes("-->"));
  assert.deepEqual(arrows(1), ["  n1 --> n2"]);
  assert.deepEqual(arrows(2), ["  n1 -->|loop| n2", "  n1 -->|done| n3"]);
  assert.deepEqual(arrows(3), ["  n1 -->|done| n2", "  n1 -->|loop| n3"]);
  assert.deepEqual(arrows(3, "continueErrorOutput"), ["  n1 -->|done| n2", "  n1 -->|loop| n3", "  n1 -->|error| n4"]);
});

test("mermaid labels survive quotes, brackets and hashes", () => {
  const m = mermaid(wf({ nodes: [{ name: 'Say "hi" <b> #1 & `x`', type: "x.y" }] }));
  assert.ok(m.includes('n1["Say #quot;hi#quot; #lt;b#gt; #35;1 #amp; #96;x#96;"]'));
});

test("files can hold one workflow or an array; other JSON is skipped", () => {
  assert.equal(workflowsIn({ name: "A", nodes: [], connections: {} }).length, 1);
  assert.equal(workflowsIn([{ name: "A", nodes: [] }, { name: "B", nodes: [] }]).length, 2);
  assert.equal(workflowsIn({ name: "package", version: "1.0.0" }).length, 0);
  assert.equal(workflowsIn({ nodes: [{ foo: 1 }] }).length, 0);
  assert.equal(workflowsIn({ nodes: [] })[0]?.name, "Untitled workflow");
});

test("merge keeps text outside the markers", () => {
  const first = merge(undefined, "# Generated v1");
  const edited = `Intro written by hand.\n\n${first}\n## My notes\nKeep me.\n`;
  const second = merge(edited, "# Generated v2");
  assert.ok(second.startsWith("Intro written by hand.\n\n<!-- n8n-docgen:start"));
  assert.ok(second.includes("# Generated v2"));
  assert.ok(!second.includes("v1"));
  assert.ok(second.endsWith("## My notes\nKeep me.\n"));
  assert.equal(merge(second, "# Generated v2"), second);
});

test("merge appends the block to a file without markers", () => {
  const out = merge("# My page\n\nHand-written.\n", "# Generated");
  assert.ok(out.startsWith("# My page\n\nHand-written.\n\n<!-- n8n-docgen:start"));
  assert.ok(out.endsWith("<!-- n8n-docgen:end -->\n"));
});
