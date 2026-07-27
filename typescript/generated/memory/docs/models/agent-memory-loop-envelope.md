# AgentMemoryLoopEnvelope

## Example Usage

```typescript
import { AgentMemoryLoopEnvelope } from "openapi/models";

let value: AgentMemoryLoopEnvelope = {
  v: "compose.agent_memory_loop.v1",
  step: "pre_turn",
  next: [],
};
```

## Fields

| Field                                                               | Type                                                                | Required                                                            | Description                                                         |
| ------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `v`                                                                 | *"compose.agent_memory_loop.v1"*                                    | :heavy_check_mark:                                                  | N/A                                                                 |
| `step`                                                              | [models.AgentMemoryLoopStep](../models/agent-memory-loop-step.md)   | :heavy_check_mark:                                                  | N/A                                                                 |
| `next`                                                              | [models.AgentMemoryLoopStep](../models/agent-memory-loop-step.md)[] | :heavy_check_mark:                                                  | N/A                                                                 |