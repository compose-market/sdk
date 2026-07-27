# MemoryLoopManifest

## Example Usage

```typescript
import { MemoryLoopManifest } from "openapi/models";

let value: MemoryLoopManifest = {
  id: "<id>",
  version: "compose.agent_memory_loop.v1",
  description: "far shrill lest liberalize conservation or abaft",
  loop: "durable",
  tokenPolicy: "returns compact prompt only",
  steps: [
    {
      operationId: "<id>",
      method: "DELETE",
      path: "/private/var",
      purpose: "<value>",
    },
  ],
};
```

## Fields

| Field                                                                     | Type                                                                      | Required                                                                  | Description                                                               |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `id`                                                                      | *string*                                                                  | :heavy_check_mark:                                                        | N/A                                                                       |
| `version`                                                                 | *"compose.agent_memory_loop.v1"*                                          | :heavy_check_mark:                                                        | N/A                                                                       |
| `description`                                                             | *string*                                                                  | :heavy_check_mark:                                                        | N/A                                                                       |
| `loop`                                                                    | [models.Loop](../models/loop.md)                                          | :heavy_check_mark:                                                        | N/A                                                                       |
| `tokenPolicy`                                                             | [models.TokenPolicy](../models/token-policy.md)                           | :heavy_check_mark:                                                        | N/A                                                                       |
| `steps`                                                                   | [models.MemoryLoopStepManifest](../models/memory-loop-step-manifest.md)[] | :heavy_check_mark:                                                        | N/A                                                                       |