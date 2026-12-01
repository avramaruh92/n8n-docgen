<!-- n8n-docgen:start (generated: edits between these markers are replaced) -->
# Support chat agent

Source: `examples/workflows/support-agent.json`

| | |
| --- | --- |
| Active | No |
| Nodes | 6 |
| Error workflow | **Not set** |

## Flow

```mermaid
flowchart LR
  n1(["When chat message received"])
  n2["AI Agent"]
  n3["Chat model"]
  n4["Memory"]
  n5["Look up order"]
  n6["Help center search"]
  n1 --> n2
  n3 -. language model .-> n2
  n4 -. memory .-> n2
  n5 -. tool .-> n2
  n6 -. tool .-> n2
```

## Triggers

- **When chat message received** (`chatTrigger`): Chat message

## Credentials

| Credential | Type | Used by |
| --- | --- | --- |
| OpenAI | `openAiApi` | Chat model |
| Shop API | `httpHeaderAuth` | Look up order |

## Execution data

| Setting | Value |
| --- | --- |
| Successful runs | Instance default |
| Failed runs | Instance default |
| Manual runs | Instance default |
| Progress of each node | Instance default |
| Timeout | None |
| Timezone | Instance default |
| Can be called by | Instance default |

## Nodes

| Node | Type | Notes |
| --- | --- | --- |
| When chat message received | `chatTrigger` |  |
| AI Agent | `agent` |  |
| Chat model | `lmChatOpenAi` |  |
| Memory | `memoryBufferWindow` |  |
| Look up order | `toolHttpRequest` |  |
| Help center search | `toolWorkflow` |  |
<!-- n8n-docgen:end -->
