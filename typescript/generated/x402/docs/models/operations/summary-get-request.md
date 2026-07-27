# SummaryGetRequest

## Example Usage

```typescript
import { SummaryGetRequest } from "openapi/models/operations";

let value: SummaryGetRequest = {
  targetType: "workflow",
  targetId: "<id>",
};
```

## Fields

| Field                                                             | Type                                                              | Required                                                          | Description                                                       |
| ----------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------- |
| `targetType`                                                      | [models.FeedbackTargetType](../../models/feedback-target-type.md) | :heavy_check_mark:                                                | N/A                                                               |
| `targetId`                                                        | *string*                                                          | :heavy_check_mark:                                                | N/A                                                               |
| `recentLimit`                                                     | *number*                                                          | :heavy_minus_sign:                                                | N/A                                                               |