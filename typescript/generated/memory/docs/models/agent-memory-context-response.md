# AgentMemoryContextResponse

## Example Usage

```typescript
import { AgentMemoryContextResponse } from "openapi/models";

let value: AgentMemoryContextResponse = {
  loop: {
    v: "compose.agent_memory_loop.v1",
    step: "post_turn",
    next: [
      "post_turn",
    ],
  },
  contextId: "<id>",
  prompt: "<value>",
  items: [
    {
      layer: "<value>",
      text: "<value>",
    },
  ],
  totals: {},
  contextUsage: {
    characters: 731084,
    rawCharacters: 726499,
    savedCharactersVsRaw: 928848,
    items: 38200,
  },
  omitted: {
    "key": 735406,
    "key1": 220338,
    "key2": 315004,
  },
};
```

## Fields

| Field                                                                     | Type                                                                      | Required                                                                  | Description                                                               |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `loop`                                                                    | [models.AgentMemoryLoopEnvelope](../models/agent-memory-loop-envelope.md) | :heavy_check_mark:                                                        | N/A                                                                       |
| `contextId`                                                               | *string*                                                                  | :heavy_check_mark:                                                        | N/A                                                                       |
| `prompt`                                                                  | *string*                                                                  | :heavy_check_mark:                                                        | N/A                                                                       |
| `items`                                                                   | [models.AgentMemoryCompactItem](../models/agent-memory-compact-item.md)[] | :heavy_check_mark:                                                        | N/A                                                                       |
| `totals`                                                                  | Record<string, *number*>                                                  | :heavy_check_mark:                                                        | N/A                                                                       |
| `contextUsage`                                                            | [models.AgentMemoryContextUsage](../models/agent-memory-context-usage.md) | :heavy_check_mark:                                                        | N/A                                                                       |
| `omitted`                                                                 | Record<string, *number*>                                                  | :heavy_check_mark:                                                        | N/A                                                                       |
| `raw`                                                                     | Record<string, *any*[]>                                                   | :heavy_minus_sign:                                                        | N/A                                                                       |