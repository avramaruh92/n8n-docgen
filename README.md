# n8n-docgen

**Hand over an n8n workflow your client can understand.** Turn the export into one clear page: the flow diagram, what starts it, and the credentials to create.

**[Open it in your browser](https://avramaruh92.github.io/n8n-docgen/)**: drop the export, print the page or save it as a PDF. Your workflow never leaves the page. <!-- pasteproof-ignore -->

![Dropping an n8n export on the page: warnings to fix, the flow, the credentials to create, then the printed page for the client](assets/handover.gif)

[![ci](https://github.com/avramaruh92/n8n-docgen/actions/workflows/ci.yml/badge.svg)](https://github.com/avramaruh92/n8n-docgen/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## Hand over a workflow

1. In n8n, open the workflow menu and choose **Download**.
2. Drop the file on [the page](https://avramaruh92.github.io/n8n-docgen/). <!-- pasteproof-ignore -->
3. Fix what it flags: pinned test data, owner names and emails in the export, disabled nodes in an active workflow, no error workflow.
4. Print it or save it as a PDF for your client. The warnings stay out of the printed page. **Copy Markdown** gives you the full page for a wiki or a repo.

A file from `n8n export:workflow --all` works too: pick a workflow from the list.

## What you get

One page per workflow ([see the examples](examples/docs/README.md)). Here is the top of [`daily-sales-report.md`](examples/docs/daily-sales-report.md):

> # Daily sales report
>
> | | |
> | --- | --- |
> | Active | Yes |
> | Nodes | 7 |
> | Tags | reports, sales |
> | Error workflow | [Error alert](examples/docs/error-alert.md) |
>
> **Warning:** Disabled node in an active workflow (Old email report). Runs skip it without an error. Turn it on, or delete it if no longer needed.

```mermaid
flowchart LR
  n1(["Every morning"])
  n2["Get yesterday's orders"]
  n3["Any orders?"]
  n4["Sum by product"]
  n5["Post to #35;sales"]
  n6["Post #quot;no sales#quot;"]
  n7["Old email report"]
  n1 --> n2
  n2 --> n3
  n3 -->|true| n4
  n3 -->|false| n6
  n4 --> n5
  n6 --> n7
  classDef disabled stroke-dasharray: 5 5,opacity:0.5
  class n7 disabled
```

> **Triggers:** Every morning (`scheduleTrigger`): Every day at 07:30; Cron `0 18 * * 5`
>
> | Credential | Type | Used by |
> | --- | --- | --- |
> | Shop API | `httpHeaderAuth` | Get yesterday's orders |
> | Team Slack | `slackApi` | Post to #sales, Post "no sales" |

Each page has:

- **Flow**: a Mermaid diagram GitHub and GitLab render in place. Triggers are rounded, IF branches say true and false, loops say loop and done, error outputs say error, AI models, memory and tools hang off their agent with dotted lines, disabled nodes are dashed.
- **Triggers**: schedules in plain words (`Every week on Mon, Thu at 09:00`), cron expressions, webhook methods and paths, polling intervals, chat, form, error and sub-workflow triggers.
- **Credentials**: name, type and the nodes that use them. Credential IDs are never read.
- **Error workflow**: set or not, linked to its page when it lives in the same folder.
- **Execution data**: saved successful, failed and manual runs, progress, timeout, timezone, who can call it.
- **Warnings**: pinned data and owner data in the export, both of which can carry real records and emails into git, and disabled nodes in an active workflow, which runs skip without an error.
- **Nodes** with their types and notes, and the canvas's **sticky notes**.

## Keep the docs in git

The same pages from the command line, for every workflow in a folder:

```bash
# Pages for every workflow JSON under workflows/, written to docs/workflows/
npx n8n-docgen workflows

# In CI: exit 1 when a page is missing or out of date
npx n8n-docgen workflows --check
```

![n8n-docgen writing pages for four workflows, then catching a changed schedule with --check](assets/demo.gif)

Needs Node 22.18 or newer. Runs locally and in GitHub Actions: no network, no telemetry, no n8n instance needed.

### Your text stays

Generated text sits between two marker comments. Write above or below them: a runbook, links, who owns the workflow. Every run replaces only what is between the markers.

```markdown
## Runbook
Restart the shop sync first.

<!-- n8n-docgen:start (generated: edits between these markers are replaced) -->
...
<!-- n8n-docgen:end -->
```

### GitHub Action

Fail the pull request when someone exports a workflow and forgets the docs:

```yaml
- uses: actions/checkout@v5
- uses: avramaruh92/n8n-docgen@v1.1.0
  with:
    path: workflows          # where the JSON files are
    out: docs/workflows      # where the pages go
```

Or write the pages in CI and commit them with the step of your choice:

```yaml
- uses: avramaruh92/n8n-docgen@v1.1.0
  with:
    path: workflows
    mode: write
- uses: stefanzweifel/git-auto-commit-action@v5
  with:
    commit_message: "docs: update n8n workflow pages"
```

Inputs: `path`, `out`, `mode` (`check` or `write`), `scrub`, `deny`, `keep`, `title`.

### Scrub before you publish

Public repo, private infrastructure? `--scrub` runs every page through [pasteproof](https://github.com/avramaruh92/pasteproof) and swaps hostnames, IPs, emails, URL tokens and webhook paths for consistent placeholders (`HOST_1`, `PRIVATE_2`). Add your own names and domains with `--deny`.

<!-- pasteproof-ignore-start -->
```bash
npx n8n-docgen workflows --scrub --deny mycompany,mydomain.com
```
<!-- pasteproof-ignore-end -->

In the Action, pass the deny list as a secret: `scrub: "true"` and `deny: ${{ secrets.DOCGEN_DENY }}`.

### Options

| Option | Default | |
| --- | --- | --- |
| `[folder]` | `.` | Folder with workflow JSON files, searched recursively. Other JSON files are skipped. |
| `-o, --out` | `docs/workflows` | Where the pages go. Subfolders are mirrored. |
| `--check` | | Write nothing; exit 1 when a page is missing or out of date. |
| `--format github` | | With `--check`: GitHub annotations. |
| `--scrub` | | Replace private identifiers (see above). |
| `--deny`, `--keep` | | With `--scrub`: words to replace, values to leave alone. |
| `--index` | `README.md` | Index page name, so GitHub shows it when you open the folder. |
| `--title` | `n8n workflows` | Index page title. |

Exit codes: 0 ok, 1 docs out of date, 2 usage or input error.

## Versions

Patch releases fix output, minor releases add sections, and only a major release changes flags, exit codes or the marker format. Pin a version in CI and update on your own schedule.

## Licence

MIT. n8n-docgen is an independent project, not affiliated with or endorsed by n8n GmbH.
