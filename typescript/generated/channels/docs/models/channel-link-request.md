# ChannelLinkRequest

## Example Usage

```typescript
import { ChannelLinkRequest } from "openapi/models";

let value: ChannelLinkRequest = {
  agentWallet: "<value>",
};
```

## Fields

| Field                                                                         | Type                                                                          | Required                                                                      | Description                                                                   |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `userAddress`                                                                 | *string*                                                                      | :heavy_minus_sign:                                                            | User wallet address (inferred from x-session-user-address header if omitted)  |
| `agentWallet`                                                                 | *string*                                                                      | :heavy_check_mark:                                                            | Agent wallet address to link                                                  |
| `scope`                                                                       | [models.ChannelScope](../models/channel-scope.md)                             | :heavy_minus_sign:                                                            | Channel route scope. Local scope requires haiId.                              |
| `haiId`                                                                       | *string*                                                                      | :heavy_minus_sign:                                                            | Required when scope is local.                                                 |
| `agentName`                                                                   | *string*                                                                      | :heavy_minus_sign:                                                            | Display name for the agent on the channel                                     |
| `mode`                                                                        | [models.ChannelLinkRequestMode](../models/channel-link-request-mode.md)       | :heavy_minus_sign:                                                            | Linking mode (guild for Slack/Discord server-level linking)                   |
| `privacy`                                                                     | [models.ChannelLinkRequestPrivacy](../models/channel-link-request-privacy.md) | :heavy_minus_sign:                                                            | N/A                                                                           |