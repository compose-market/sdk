# AgentMemoryRememberResponse

## Example Usage

```typescript
import { AgentMemoryRememberResponse } from "openapi/models";

let value: AgentMemoryRememberResponse = {
  loop: {
    v: "compose.agent_memory_loop.v1",
    step: "post_turn",
    next: [
      "post_turn",
    ],
  },
  success: true,
  graphSaved: false,
  vectorSaved: true,
};
```

## Fields

| Field                                                                     | Type                                                                      | Required                                                                  | Description                                                               |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `loop`                                                                    | [models.AgentMemoryLoopEnvelope](../models/agent-memory-loop-envelope.md) | :heavy_check_mark:                                                        | N/A                                                                       |
| `success`                                                                 | *boolean*                                                                 | :heavy_check_mark:                                                        | N/A                                                                       |
| `graphSaved`                                                              | *boolean*                                                                 | :heavy_check_mark:                                                        | N/A                                                                       |
| `vectorSaved`                                                             | *boolean*                                                                 | :heavy_check_mark:                                                        | N/A                                                                       |
| `vectorId`                                                                | *string*                                                                  | :heavy_minus_sign:                                                        | N/A                                                                       |
| `memory`                                                                  | [models.MemoryRememberedItem](../models/memory-remembered-item.md)        | :heavy_minus_sign:                                                        | N/A                                                                       |