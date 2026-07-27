# ChannelRoute

## Example Usage

```typescript
import { ChannelRoute } from "openapi/models";

let value: ChannelRoute = {
  id: "<id>",
  channel: "whatsapp",
  userAddress: "<value>",
  agentWallet: "<value>",
  scope: "local",
  accountId: "<id>",
  threadId: "<id>",
  createdAt: 1584.8,
  updatedAt: 655.05,
};
```

## Fields

| Field                                                            | Type                                                             | Required                                                         | Description                                                      |
| ---------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| `id`                                                             | *string*                                                         | :heavy_check_mark:                                               | N/A                                                              |
| `channel`                                                        | [models.ChannelName](../models/channel-name.md)                  | :heavy_check_mark:                                               | N/A                                                              |
| `userAddress`                                                    | *string*                                                         | :heavy_check_mark:                                               | N/A                                                              |
| `agentWallet`                                                    | *string*                                                         | :heavy_check_mark:                                               | N/A                                                              |
| `scope`                                                          | [models.ChannelScope](../models/channel-scope.md)                | :heavy_check_mark:                                               | Channel route scope. Local scope requires haiId.                 |
| `haiId`                                                          | *string*                                                         | :heavy_minus_sign:                                               | N/A                                                              |
| `accountId`                                                      | *string*                                                         | :heavy_check_mark:                                               | Platform-specific account identifier (chat ID, channel ID, etc.) |
| `threadId`                                                       | *string*                                                         | :heavy_check_mark:                                               | Platform-specific thread/conversation identifier                 |
| `label`                                                          | *string*                                                         | :heavy_minus_sign:                                               | N/A                                                              |
| `metadata`                                                       | Record<string, *any*>                                            | :heavy_minus_sign:                                               | N/A                                                              |
| `createdAt`                                                      | *number*                                                         | :heavy_check_mark:                                               | N/A                                                              |
| `updatedAt`                                                      | *number*                                                         | :heavy_check_mark:                                               | N/A                                                              |