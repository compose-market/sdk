# MemorySearchRequest

## Example Usage

```typescript
import { MemorySearchRequest } from "openapi/models";

let value: MemorySearchRequest = {
  query: "<value>",
};
```

## Fields

| Field                                                                       | Type                                                                        | Required                                                                    | Description                                                                 |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `query`                                                                     | *string*                                                                    | :heavy_check_mark:                                                          | N/A                                                                         |
| `agentWallet`                                                               | *string*                                                                    | :heavy_minus_sign:                                                          | N/A                                                                         |
| `agentId`                                                                   | *string*                                                                    | :heavy_minus_sign:                                                          | N/A                                                                         |
| `userAddress`                                                               | *string*                                                                    | :heavy_minus_sign:                                                          | N/A                                                                         |
| `userId`                                                                    | *string*                                                                    | :heavy_minus_sign:                                                          | N/A                                                                         |
| `threadId`                                                                  | *string*                                                                    | :heavy_minus_sign:                                                          | N/A                                                                         |
| `runId`                                                                     | *string*                                                                    | :heavy_minus_sign:                                                          | N/A                                                                         |
| `scope`                                                                     | [models.MemorySearchRequestScope](../models/memory-search-request-scope.md) | :heavy_minus_sign:                                                          | N/A                                                                         |
| `haiId`                                                                     | *string*                                                                    | :heavy_minus_sign:                                                          | N/A                                                                         |
| `limit`                                                                     | *number*                                                                    | :heavy_minus_sign:                                                          | N/A                                                                         |
| `layers`                                                                    | [models.AgentMemoryLayer](../models/agent-memory-layer.md)[]                | :heavy_minus_sign:                                                          | N/A                                                                         |
| `filters`                                                                   | Record<string, *any*>                                                       | :heavy_minus_sign:                                                          | N/A                                                                         |
| `rerank`                                                                    | *boolean*                                                                   | :heavy_minus_sign:                                                          | N/A                                                                         |