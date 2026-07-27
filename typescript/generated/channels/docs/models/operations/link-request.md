# LinkRequest

## Example Usage

```typescript
import { LinkRequest } from "openapi/models/operations";

let value: LinkRequest = {
  channel: "telegram",
  body: {
    agentWallet: "<value>",
  },
};
```

## Fields

| Field                                                             | Type                                                              | Required                                                          | Description                                                       |
| ----------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------- |
| `channel`                                                         | [models.ChannelName](../../models/channel-name.md)                | :heavy_check_mark:                                                | N/A                                                               |
| `body`                                                            | [models.ChannelLinkRequest](../../models/channel-link-request.md) | :heavy_check_mark:                                                | N/A                                                               |