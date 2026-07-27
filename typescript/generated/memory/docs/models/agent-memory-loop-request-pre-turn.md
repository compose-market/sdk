# AgentMemoryLoopRequestPreTurn

## Example Usage

```typescript
import { AgentMemoryLoopRequestPreTurn } from "openapi/models";

let value: AgentMemoryLoopRequestPreTurn = {
  agentWallet: "<value>",
  query: "<value>",
  step: "pre_turn",
};
```

## Fields

| Field                                                                                | Type                                                                                 | Required                                                                             | Description                                                                          |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `agentWallet`                                                                        | *string*                                                                             | :heavy_check_mark:                                                                   | N/A                                                                                  |
| `userAddress`                                                                        | *string*                                                                             | :heavy_minus_sign:                                                                   | N/A                                                                                  |
| `threadId`                                                                           | *string*                                                                             | :heavy_minus_sign:                                                                   | N/A                                                                                  |
| `scope`                                                                              | [models.AgentMemoryLoopRequestScope1](../models/agent-memory-loop-request-scope1.md) | :heavy_minus_sign:                                                                   | N/A                                                                                  |
| `haiId`                                                                              | *string*                                                                             | :heavy_minus_sign:                                                                   | N/A                                                                                  |
| `filters`                                                                            | Record<string, *any*>                                                                | :heavy_minus_sign:                                                                   | N/A                                                                                  |
| `metadata`                                                                           | Record<string, *any*>                                                                | :heavy_minus_sign:                                                                   | N/A                                                                                  |
| `query`                                                                              | *string*                                                                             | :heavy_check_mark:                                                                   | N/A                                                                                  |
| `layers`                                                                             | [models.AgentMemoryLayer](../models/agent-memory-layer.md)[]                         | :heavy_minus_sign:                                                                   | N/A                                                                                  |
| `limit`                                                                              | *number*                                                                             | :heavy_minus_sign:                                                                   | N/A                                                                                  |
| `maxItems`                                                                           | *number*                                                                             | :heavy_minus_sign:                                                                   | N/A                                                                                  |
| `maxItemChars`                                                                       | *number*                                                                             | :heavy_minus_sign:                                                                   | N/A                                                                                  |
| `budget`                                                                             | [models.AgentMemoryBudget](../models/agent-memory-budget.md)                         | :heavy_minus_sign:                                                                   | N/A                                                                                  |
| `includeRaw`                                                                         | *boolean*                                                                            | :heavy_minus_sign:                                                                   | N/A                                                                                  |
| `step`                                                                               | *"pre_turn"*                                                                         | :heavy_check_mark:                                                                   | N/A                                                                                  |