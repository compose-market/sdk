# MemoryLoopResponse

## Example Usage

```typescript
import { MemoryLoopResponse } from "openapi/models";

let value: MemoryLoopResponse = {
  loop: {
    id: "<id>",
    version: "compose.agent_memory_loop.v1",
    description: "instead beautifully filthy middle",
    loop: "hot",
    tokenPolicy: "returns metadata only",
    steps: [],
  },
};
```

## Fields

| Field                                                          | Type                                                           | Required                                                       | Description                                                    |
| -------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------- |
| `loop`                                                         | [models.MemoryLoopManifest](../models/memory-loop-manifest.md) | :heavy_check_mark:                                             | N/A                                                            |