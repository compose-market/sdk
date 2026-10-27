# StreamCreateRequest

## Example Usage

```typescript
import { StreamCreateRequest } from "openapi/models/operations";

let value: StreamCreateRequest = {
  walletAddress: "<value>",
  body: {
    message: "<value>",
  },
};
```

## Fields

| Field                                                               | Type                                                                | Required                                                            | Description                                                         |
| ------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `walletAddress`                                                     | *string*                                                            | :heavy_check_mark:                                                  | N/A                                                                 |
| `xSessionUserAddress`                                               | *string*                                                            | :heavy_minus_sign:                                                  | N/A                                                                 |
| `xSessionActive`                                                    | [models.SessionActiveHeader](../../models/session-active-header.md) | :heavy_minus_sign:                                                  | N/A                                                                 |
| `xSessionBudgetRemaining`                                           | *string*                                                            | :heavy_minus_sign:                                                  | N/A                                                                 |
| `xNetworkId`                                                        | *string*                                                            | :heavy_minus_sign:                                                  | N/A                                                                 |
| `xRunId`                                                            | *string*                                                            | :heavy_minus_sign:                                                  | N/A                                                                 |
| `body`                                                              | [models.AgentStreamRequest](../../models/agent-stream-request.md)   | :heavy_check_mark:                                                  | N/A                                                                 |