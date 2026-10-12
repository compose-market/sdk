# AgentApprovalRequest

## Example Usage

```typescript
import { AgentApprovalRequest } from "openapi/models";

let value: AgentApprovalRequest = {
  proposalId: "<id>",
  proposalVersion: 789347,
  decision: "rejected",
};
```

## Fields

| Field                                    | Type                                     | Required                                 | Description                              |
| ---------------------------------------- | ---------------------------------------- | ---------------------------------------- | ---------------------------------------- |
| `approvalId`                             | *string*                                 | :heavy_minus_sign:                       | N/A                                      |
| `proposalId`                             | *string*                                 | :heavy_check_mark:                       | N/A                                      |
| `proposalVersion`                        | *number*                                 | :heavy_check_mark:                       | N/A                                      |
| `decision`                               | [models.Decision](../models/decision.md) | :heavy_check_mark:                       | N/A                                      |
| `approver`                               | *string*                                 | :heavy_minus_sign:                       | N/A                                      |
| `reason`                                 | *string*                                 | :heavy_minus_sign:                       | N/A                                      |
| `feedback`                               | *string*                                 | :heavy_minus_sign:                       | N/A                                      |