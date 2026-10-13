# AgentStreamRequest

## Example Usage

```typescript
import { AgentStreamRequest } from "openapi/models";

let value: AgentStreamRequest = {
  message: "<value>",
};
```

## Fields

| Field                                       | Type                                        | Required                                    | Description                                 |
| ------------------------------------------- | ------------------------------------------- | ------------------------------------------- | ------------------------------------------- |
| `message`                                   | *string*                                    | :heavy_check_mark:                          | N/A                                         |
| `threadId`                                  | *string*                                    | :heavy_minus_sign:                          | N/A                                         |
| `runId`                                     | *string*                                    | :heavy_minus_sign:                          | N/A                                         |
| `workflowWallet`                            | *string*                                    | :heavy_minus_sign:                          | N/A                                         |
| `userAddress`                               | *string*                                    | :heavy_minus_sign:                          | N/A                                         |
| `attachment`                                | *models.AttachmentInput*                    | :heavy_minus_sign:                          | N/A                                         |
| `attachments`                               | *models.AttachmentInput*[]                  | :heavy_minus_sign:                          | N/A                                         |
| `sessionGrants`                             | *string*[]                                  | :heavy_minus_sign:                          | N/A                                         |
| `cloudPermissions`                          | *string*[]                                  | :heavy_minus_sign:                          | N/A                                         |
| `backpackAccounts`                          | Record<string, *any*>[]                     | :heavy_minus_sign:                          | N/A                                         |
| `mode`                                      | [models.Mode](../models/mode.md)            | :heavy_minus_sign:                          | N/A                                         |
| `scope`                                     | [models.Scope](../models/scope.md)          | :heavy_minus_sign:                          | N/A                                         |
| `action`                                    | [models.Action](../models/action.md)        | :heavy_minus_sign:                          | N/A                                         |
| `plan`                                      | *boolean*                                   | :heavy_minus_sign:                          | N/A                                         |
| `sandbox`                                   | *boolean*                                   | :heavy_minus_sign:                          | N/A                                         |
| `proof`                                     | *boolean*                                   | :heavy_minus_sign:                          | N/A                                         |
| `constraints`                               | Record<string, *any*>                       | :heavy_minus_sign:                          | N/A                                         |
| `agentCard`                                 | [models.AgentCard](../models/agent-card.md) | :heavy_minus_sign:                          | N/A                                         |
| `additionalProperties`                      | Record<string, *any*>                       | :heavy_minus_sign:                          | N/A                                         |