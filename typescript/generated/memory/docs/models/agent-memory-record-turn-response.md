# AgentMemoryRecordTurnResponse

## Example Usage

```typescript
import { AgentMemoryRecordTurnResponse } from "openapi/models";

let value: AgentMemoryRecordTurnResponse = {
  loop: {
    v: "compose.agent_memory_loop.v1",
    step: "post_turn",
    next: [
      "post_turn",
    ],
  },
  success: true,
  sessionId: "<id>",
  threadId: "<id>",
  turnId: "<id>",
  stored: {
    transcript: false,
    working: true,
    vector: true,
    graph: true,
  },
};
```

## Fields

| Field                                                                     | Type                                                                      | Required                                                                  | Description                                                               |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `loop`                                                                    | [models.AgentMemoryLoopEnvelope](../models/agent-memory-loop-envelope.md) | :heavy_check_mark:                                                        | N/A                                                                       |
| `success`                                                                 | *true*                                                                    | :heavy_check_mark:                                                        | N/A                                                                       |
| `sessionId`                                                               | *string*                                                                  | :heavy_check_mark:                                                        | N/A                                                                       |
| `threadId`                                                                | *string*                                                                  | :heavy_check_mark:                                                        | N/A                                                                       |
| `turnId`                                                                  | *string*                                                                  | :heavy_check_mark:                                                        | N/A                                                                       |
| `vectorId`                                                                | *string*                                                                  | :heavy_minus_sign:                                                        | N/A                                                                       |
| `stored`                                                                  | [models.Stored](../models/stored.md)                                      | :heavy_check_mark:                                                        | N/A                                                                       |