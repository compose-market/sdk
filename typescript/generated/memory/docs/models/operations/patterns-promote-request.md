# PatternsPromoteRequest

## Example Usage

```typescript
import { PatternsPromoteRequest } from "openapi/models/operations";

let value: PatternsPromoteRequest = {
  patternId: "<id>",
  body: {
    skillName: "<value>",
    validationData: {
      valid: true,
      confidence: 9216.16,
      occurrences: 250017,
      successRate: 8729.38,
      toolSequence: [
        "<value 1>",
      ],
    },
  },
};
```

## Fields

| Field                                                                                | Type                                                                                 | Required                                                                             | Description                                                                          |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `patternId`                                                                          | *string*                                                                             | :heavy_check_mark:                                                                   | N/A                                                                                  |
| `body`                                                                               | [models.MemoryPatternPromoteRequest](../../models/memory-pattern-promote-request.md) | :heavy_check_mark:                                                                   | N/A                                                                                  |