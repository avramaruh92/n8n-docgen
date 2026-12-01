<!-- n8n-docgen:start (generated: edits between these markers are replaced) -->
# New order webhook

Source: `examples/workflows/order-webhook.json`

| | |
| --- | --- |
| Active | Yes |
| Nodes | 4 |
| Error workflow | **Not set** |

> [!WARNING]
> Pinned data on 1 node (Order received). Pinned test data is exported with the workflow and can hold real records. Unpin it before you commit.
>
> Owner data in the export (`shared`). It can hold user names and emails. Export without it or strip it before you commit.

## Flow

```mermaid
flowchart LR
  n1(["Order received"])
  n2["Keep the fields we need"]
  n3["Save order"]
  n4["Tell the team"]
  n1 --> n2
  n2 --> n3
  n3 -->|error| n4
```

## Triggers

- **Order received** (`webhook`): POST `shop-orders-in`

## Credentials

| Credential | Type | Used by |
| --- | --- | --- |
| Alerts bot | `telegramApi` | Tell the team |
| Orders DB | `postgres` | Save order |

## Execution data

| Setting | Value |
| --- | --- |
| Successful runs | Instance default |
| Failed runs | Instance default |
| Manual runs | Instance default |
| Progress of each node | Not saved |
| Timeout | 120 s |
| Timezone | Instance default |
| Can be called by | Instance default |

## Nodes

| Node | Type | Notes |
| --- | --- | --- |
| Order received | `webhook` |  |
| Keep the fields we need | `set` |  |
| Save order | `postgres` |  |
| Tell the team | `telegram` |  |
<!-- n8n-docgen:end -->
