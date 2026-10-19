# ApprovalDecideRequest

## Example Usage

```typescript
import { ApprovalDecideRequest } from "openapi/models/operations";

let value: ApprovalDecideRequest = {
  walletAddress: "<value>",
  runId: "<id>",
  body: {
    proposalId: "<id>",
    proposalVersion: 411646,
    decision: "changes_requested",
  },
};
```

## Fields

| Field                                                                 | Type                                                                  | Required                                                              | Description                                                           |
| --------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `walletAddress`                                                       | *string*                                                              | :heavy_check_mark:                                                    | N/A                                                                   |
| `runId`                                                               | *string*                                                              | :heavy_check_mark:                                                    | N/A                                                                   |
| `body`                                                                | [models.AgentApprovalRequest](../../models/agent-approval-request.md) | :heavy_check_mark:                                                    | N/A                                                                   |