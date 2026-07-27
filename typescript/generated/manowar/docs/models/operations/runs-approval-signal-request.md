# RunsApprovalSignalRequest

## Example Usage

```typescript
import { RunsApprovalSignalRequest } from "openapi/models/operations";

let value: RunsApprovalSignalRequest = {
  walletAddress: "<value>",
  runId: "<id>",
  body: {
    stepKey: "<value>",
    status: "rejected",
  },
};
```

## Fields

| Field                                                                                                    | Type                                                                                                     | Required                                                                                                 | Description                                                                                              |
| -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `walletAddress`                                                                                          | *string*                                                                                                 | :heavy_check_mark:                                                                                       | N/A                                                                                                      |
| `runId`                                                                                                  | *string*                                                                                                 | :heavy_check_mark:                                                                                       | N/A                                                                                                      |
| `body`                                                                                                   | [operations.RunsApprovalSignalRequestBody](../../models/operations/runs-approval-signal-request-body.md) | :heavy_check_mark:                                                                                       | N/A                                                                                                      |