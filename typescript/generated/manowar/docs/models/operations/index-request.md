# IndexRequest

## Example Usage

```typescript
import { IndexRequest } from "openapi/models/operations";

let value: IndexRequest = {
  body: {
    agentWallet: "<value>",
    documents: [
      {
        "key": "<value>",
        "key1": "<value>",
        "key2": "<value>",
      },
    ],
  },
};
```

## Fields

| Field                                                                        | Type                                                                         | Required                                                                     | Description                                                                  |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `xSessionUserAddress`                                                        | *string*                                                                     | :heavy_minus_sign:                                                           | N/A                                                                          |
| `xSessionActive`                                                             | [models.SessionActiveHeader](../../models/session-active-header.md)          | :heavy_minus_sign:                                                           | N/A                                                                          |
| `body`                                                                       | [operations.IndexRequestBody](../../models/operations/index-request-body.md) | :heavy_check_mark:                                                           | N/A                                                                          |