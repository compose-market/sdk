# DisconnectRequest

## Example Usage

```typescript
import { DisconnectRequest } from "openapi/models/operations";

let value: DisconnectRequest = {
  channel: "slack",
  body: {
    agentWallet: "<value>",
  },
};
```

## Fields

| Field                                                                         | Type                                                                          | Required                                                                      | Description                                                                   |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `channel`                                                                     | [models.ChannelName](../../models/channel-name.md)                            | :heavy_check_mark:                                                            | N/A                                                                           |
| `body`                                                                        | [models.ChannelDisconnectRequest](../../models/channel-disconnect-request.md) | :heavy_check_mark:                                                            | N/A                                                                           |