<!-- n8n-docgen:start (generated: edits between these markers are replaced) -->
# Error alert

Source: `examples/workflows/error-alert.json`

| | |
| --- | --- |
| Active | Yes |
| Nodes | 2 |
| Tags | monitoring |
| Error workflow | **Not set** |

## Flow

```mermaid
flowchart LR
  n1(["Error Trigger"])
  n2["Send alert"]
  n1 --> n2
```

## Triggers

- **Error Trigger** (`errorTrigger`): Runs when a workflow that names this one as its Error Workflow fails

## Credentials

| Credential | Type | Used by |
| --- | --- | --- |
| Alerts bot | `telegramApi` | Send alert |

## Execution data

| Setting | Value |
| --- | --- |
| Successful runs | Saved |
| Failed runs | Saved |
| Manual runs | Instance default |
| Progress of each node | Instance default |
| Timeout | None |
| Timezone | Instance default |
| Can be called by | Instance default |

## Nodes

| Node | Type | Notes |
| --- | --- | --- |
| Error Trigger | `errorTrigger` |  |
| Send alert | `telegram` |  |
<!-- n8n-docgen:end -->
