# FeedbackSubmitResponse

## Example Usage

```typescript
import { FeedbackSubmitResponse } from "openapi/models";

let value: FeedbackSubmitResponse = {
  feedbackId: "<id>",
  target: {
    type: "agent",
    id: "<id>",
  },
  verification: "wallet_header",
  createdAt: 332993,
};
```

## Fields

| Field                                                                      | Type                                                                       | Required                                                                   | Description                                                                |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `feedbackId`                                                               | *string*                                                                   | :heavy_check_mark:                                                         | N/A                                                                        |
| `target`                                                                   | [models.FeedbackTarget](../models/feedback-target.md)                      | :heavy_check_mark:                                                         | N/A                                                                        |
| `verification`                                                             | [models.FeedbackVerificationKind](../models/feedback-verification-kind.md) | :heavy_check_mark:                                                         | N/A                                                                        |
| `createdAt`                                                                | *number*                                                                   | :heavy_check_mark:                                                         | N/A                                                                        |