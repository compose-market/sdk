# ExecuteRequest

## Example Usage

```typescript
import { ExecuteRequest } from "openapi/models/operations";

let value: ExecuteRequest = {
  body: {
    payload: {
      walletAddress: "<value>",
    },
  },
};
```

## Fields

| Field                                                                            | Type                                                                             | Required                                                                         | Description                                                                      |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `xSessionUserAddress`                                                            | *string*                                                                         | :heavy_minus_sign:                                                               | N/A                                                                              |
| `xSessionActive`                                                                 | [models.SessionActiveHeader](../../models/session-active-header.md)              | :heavy_minus_sign:                                                               | N/A                                                                              |
| `xSessionBudgetRemaining`                                                        | *string*                                                                         | :heavy_minus_sign:                                                               | N/A                                                                              |
| `body`                                                                           | [operations.ExecuteRequestBody](../../models/operations/execute-request-body.md) | :heavy_check_mark:                                                               | N/A                                                                              |