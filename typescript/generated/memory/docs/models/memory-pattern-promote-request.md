# MemoryPatternPromoteRequest

## Example Usage

```typescript
import { MemoryPatternPromoteRequest } from "openapi/models";

let value: MemoryPatternPromoteRequest = {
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
};
```

## Fields

| Field                                                                    | Type                                                                     | Required                                                                 | Description                                                              |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| `skillName`                                                              | *string*                                                                 | :heavy_check_mark:                                                       | N/A                                                                      |
| `validationData`                                                         | [models.MemoryPatternValidation](../models/memory-pattern-validation.md) | :heavy_check_mark:                                                       | N/A                                                                      |