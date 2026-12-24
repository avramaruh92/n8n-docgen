<!-- n8n-docgen:start (generated: edits between these markers are replaced) -->
# Daily sales report

Source: `examples/workflows/daily-sales-report.json`

| | |
| --- | --- |
| Active | Yes |
| Nodes | 7 |
| Tags | reports, sales |
| Error workflow | [Error alert](error-alert.md) |

> [!WARNING]
> Disabled node in an active workflow (Old email report). Runs skip it without an error. Turn it on, or delete it if no longer needed.

## Flow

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

## Triggers

- **Every morning** (`scheduleTrigger`): Every day at 07:30; Cron `0 18 * * 5`

## Credentials

| Credential | Type | Used by |
| --- | --- | --- |
| Mail relay | `smtp` | Old email report |
| Shop API | `httpHeaderAuth` | Get yesterday's orders |
| Team Slack | `slackApi` | Post to #sales, Post "no sales" |

## Execution data

| Setting | Value |
| --- | --- |
| Successful runs | Not saved |
| Failed runs | Saved |
| Manual runs | Saved |
| Progress of each node | Instance default |
| Timeout | None |
| Timezone | America/New_York |
| Can be called by | Workflows from the same owner |

## Nodes

| Node | Type | Notes |
| --- | --- | --- |
| Every morning | `scheduleTrigger` |  |
| Get yesterday's orders | `httpRequest` |  |
| Any orders? | `if` |  |
| Sum by product | `code` |  |
| Post to #sales | `slack` |  |
| Post "no sales" | `slack` |  |
| Old email report | `emailSend` | Disabled. Replaced by Slack, kept for a month. |

## Sticky notes

> ## Daily sales report
> Runs at 07:30, plus a weekly summary on Friday evening.
> Owner: the sales ops team.
<!-- n8n-docgen:end -->
