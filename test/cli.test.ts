import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const EXAMPLES = fileURLToPath(new URL("../examples/workflows", import.meta.url));

function sandbox(): string {
  const dir = mkdtempSync(join(tmpdir(), "n8n-docgen-test-"));
  cpSync(EXAMPLES, join(dir, "workflows"), { recursive: true });
  return dir;
}

function run(cwd: string, args: string[]) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env: { ...process.env, N8N_DOCGEN_DENY: "" } });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

test("writes a page per workflow and an index", () => {
  const dir = sandbox();
  const r = run(dir, ["workflows"]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.err, /4 workflows, 5 pages written/);
  for (const p of ["README.md", "daily-sales-report.md", "order-webhook.md", "error-alert.md", "support-agent.md"]) {
    assert.ok(existsSync(join(dir, "docs/workflows", p)), p);
  }
  const page = readFileSync(join(dir, "docs/workflows/daily-sales-report.md"), "utf8");
  assert.match(page, /```mermaid\nflowchart LR/);
  assert.match(page, /\| Error workflow \| \[Error alert\]\(error-alert\.md\) \|/);
  assert.ok(!page.includes("cred-000"), "credential IDs never appear");
});

test("--check passes when up to date and fails after a change", () => {
  const dir = sandbox();
  assert.equal(run(dir, ["workflows"]).code, 0);
  const ok = run(dir, ["workflows", "--check"]);
  assert.equal(ok.code, 0, ok.out + ok.err);
  assert.match(ok.err, /docs up to date/);

  const file = join(dir, "workflows/error-alert.json");
  writeFileSync(file, readFileSync(file, "utf8").replace('"name": "Error alert"', '"name": "Error alert v2"'));
  const stale = run(dir, ["workflows", "--check"]);
  assert.equal(stale.code, 1);
  assert.match(stale.out, /docs\/workflows\/error-alert\.md: out of date/);
  assert.match(stale.out, /docs\/workflows\/README\.md: out of date/);

  const gh = run(dir, ["workflows", "--check", "--format", "github"]);
  assert.match(gh.out, /^::error file=docs\/workflows\/error-alert\.md,title=n8n-docgen::out of date/m);
});

test("--check writes nothing and reports missing pages", () => {
  const dir = sandbox();
  const r = run(dir, ["workflows", "--check"]);
  assert.equal(r.code, 1);
  assert.match(r.out, /docs\/workflows\/order-webhook\.md: missing/);
  assert.ok(!existsSync(join(dir, "docs")));
});

test("hand-written text survives a rerun", () => {
  const dir = sandbox();
  run(dir, ["workflows"]);
  const page = join(dir, "docs/workflows/order-webhook.md");
  writeFileSync(page, `${readFileSync(page, "utf8")}\n## Runbook\nRestart the shop sync first.\n`);
  const file = join(dir, "workflows/order-webhook.json");
  writeFileSync(file, readFileSync(file, "utf8").replace('"active": true', '"active": false'));
  assert.equal(run(dir, ["workflows"]).code, 0);
  const after = readFileSync(page, "utf8");
  assert.match(after, /\| Active \| No \|/);
  assert.match(after, /## Runbook\nRestart the shop sync first\.\n$/);
});

test("--scrub replaces webhook paths, hostnames and deny-list words", () => {
  const dir = sandbox();
  const file = join(dir, "workflows/daily-sales-report.json");
  writeFileSync(file, readFileSync(file, "utf8").replace("Owner: the sales ops team.", "Docs at wiki.acme-corp.io, ask Bob.")); // pasteproof-ignore (sample host on purpose)
  const r = run(dir, ["workflows", "--scrub", "--deny", "Bob"]);
  assert.equal(r.code, 0, r.err);
  const hook = readFileSync(join(dir, "docs/workflows/order-webhook.md"), "utf8");
  assert.ok(!hook.includes("shop-orders-in"));
  assert.match(hook, /POST `PRIVATE_\d+`/);
  const daily = readFileSync(join(dir, "docs/workflows/daily-sales-report.md"), "utf8");
  assert.ok(!daily.includes("acme-corp"));
  assert.ok(!daily.includes("Bob"));
  assert.match(daily, /`scheduleTrigger`/, "node types stay readable");
  assert.equal(run(dir, ["workflows", "--scrub", "--deny", "Bob", "--check"]).code, 0, "scrubbed output is stable");
});

test("usage errors exit 2", () => {
  const dir = sandbox();
  assert.equal(run(dir, ["--nope"]).code, 2);
  assert.equal(run(dir, ["missing-folder"]).code, 2);
  writeFileSync(join(dir, "workflows/package.json"), '{"name":"x"}');
  const empty = mkdtempSync(join(tmpdir(), "n8n-docgen-empty-"));
  assert.match(run(empty, ["."]).err, /no workflow JSON found/);
  assert.equal(run(empty, ["."]).code, 2);
});

test("broken JSON is reported and exits 2, other pages still written", () => {
  const dir = sandbox();
  writeFileSync(join(dir, "workflows/broken.json"), "{ nope");
  const r = run(dir, ["workflows"]);
  assert.equal(r.code, 2);
  assert.match(r.err, /cannot read workflows\/broken\.json/);
  assert.ok(existsSync(join(dir, "docs/workflows/error-alert.md")));
});

test("--help and --version", () => {
  const dir = sandbox();
  assert.match(run(dir, ["--help"]).out, /Usage:/);
  assert.match(run(dir, ["--version"]).out, /^\d+\.\d+\.\d+\n$/);
});
