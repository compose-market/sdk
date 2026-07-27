# ChannelStatusResponse

## Example Usage

```typescript
import { ChannelStatusResponse } from "openapi/models";

let value: ChannelStatusResponse = {
  channel: "slack",
  connected: true,
  routes: [
    {
      id: "<id>",
      channel: "telegram",
      userAddress: "<value>",
      agentWallet: "<value>",
      scope: "local",
      accountId: "<id>",
      threadId: "<id>",
      createdAt: 2134.72,
      updatedAt: 397.3,
    },
  ],
};
```

## Fields

| Field                                               | Type                                                | Required                                            | Description                                         |
| --------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------- |
| `channel`                                           | [models.ChannelName](../models/channel-name.md)     | :heavy_check_mark:                                  | N/A                                                 |
| `connected`                                         | *boolean*                                           | :heavy_check_mark:                                  | N/A                                                 |
| `routes`                                            | [models.ChannelRoute](../models/channel-route.md)[] | :heavy_check_mark:                                  | N/A                                                 |