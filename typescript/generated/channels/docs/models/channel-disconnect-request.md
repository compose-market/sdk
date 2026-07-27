# ChannelDisconnectRequest

## Example Usage

```typescript
import { ChannelDisconnectRequest } from "openapi/models";

let value: ChannelDisconnectRequest = {
  agentWallet: "<value>",
};
```

## Fields

| Field                                             | Type                                              | Required                                          | Description                                       |
| ------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- |
| `userAddress`                                     | *string*                                          | :heavy_minus_sign:                                | N/A                                               |
| `agentWallet`                                     | *string*                                          | :heavy_check_mark:                                | N/A                                               |
| `scope`                                           | [models.ChannelScope](../models/channel-scope.md) | :heavy_minus_sign:                                | Channel route scope. Local scope requires haiId.  |
| `haiId`                                           | *string*                                          | :heavy_minus_sign:                                | N/A                                               |
| `accountId`                                       | *string*                                          | :heavy_minus_sign:                                | N/A                                               |
| `threadId`                                        | *string*                                          | :heavy_minus_sign:                                | N/A                                               |