# FeedbackSummary

## Example Usage

```typescript
import { FeedbackSummary } from "openapi/models";

let value: FeedbackSummary = {
  target: {
    type: "agent",
    id: "<id>",
  },
  count: 561996,
  ratingCount: 662942,
  ratingAverage: null,
  ratings: {
    one: 731570,
    two: 52798,
    three: 363579,
    four: 580684,
    five: 204425,
  },
  categories: {
    "key": 18991,
  },
  verification: {
    anonymous: 380072,
    walletHeader: 819039,
    composeKey: 120358,
  },
  recent: [],
};
```

## Fields

| Field                                                   | Type                                                    | Required                                                | Description                                             |
| ------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------- |
| `target`                                                | [models.FeedbackTarget](../models/feedback-target.md)   | :heavy_check_mark:                                      | N/A                                                     |
| `count`                                                 | *number*                                                | :heavy_check_mark:                                      | N/A                                                     |
| `ratingCount`                                           | *number*                                                | :heavy_check_mark:                                      | N/A                                                     |
| `ratingAverage`                                         | *number*                                                | :heavy_check_mark:                                      | N/A                                                     |
| `ratings`                                               | [models.Ratings](../models/ratings.md)                  | :heavy_check_mark:                                      | N/A                                                     |
| `categories`                                            | Record<string, *number*>                                | :heavy_check_mark:                                      | N/A                                                     |
| `verification`                                          | [models.Verification](../models/verification.md)        | :heavy_check_mark:                                      | N/A                                                     |
| `recent`                                                | [models.FeedbackRecord](../models/feedback-record.md)[] | :heavy_check_mark:                                      | N/A                                                     |