# ChannelLinkResponse

## Example Usage

```typescript
import { ChannelLinkResponse } from "openapi/models";

let value: ChannelLinkResponse = {
  code: "<value>",
  channel: "discord",
  userAddress: "<value>",
  agentWallet: "<value>",
  scope: "global",
  createdAt: 6996.3,
  expiresAt: 6234.62,
};
```

## Fields

| Field                                                                           | Type                                                                            | Required                                                                        | Description                                                                     |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `code`                                                                          | *string*                                                                        | :heavy_check_mark:                                                              | Short-lived linking code (10 min TTL)                                           |
| `channel`                                                                       | [models.ChannelName](../models/channel-name.md)                                 | :heavy_check_mark:                                                              | N/A                                                                             |
| `userAddress`                                                                   | *string*                                                                        | :heavy_check_mark:                                                              | N/A                                                                             |
| `agentWallet`                                                                   | *string*                                                                        | :heavy_check_mark:                                                              | N/A                                                                             |
| `scope`                                                                         | [models.ChannelScope](../models/channel-scope.md)                               | :heavy_check_mark:                                                              | Channel route scope. Local scope requires haiId.                                |
| `haiId`                                                                         | *string*                                                                        | :heavy_minus_sign:                                                              | N/A                                                                             |
| `agentName`                                                                     | *string*                                                                        | :heavy_minus_sign:                                                              | N/A                                                                             |
| `mode`                                                                          | [models.ChannelLinkResponseMode](../models/channel-link-response-mode.md)       | :heavy_minus_sign:                                                              | N/A                                                                             |
| `privacy`                                                                       | [models.ChannelLinkResponsePrivacy](../models/channel-link-response-privacy.md) | :heavy_minus_sign:                                                              | N/A                                                                             |
| `createdAt`                                                                     | *number*                                                                        | :heavy_check_mark:                                                              | Unix timestamp (ms)                                                             |
| `expiresAt`                                                                     | *number*                                                                        | :heavy_check_mark:                                                              | Unix timestamp (ms)                                                             |
| `url`                                                                           | *string*                                                                        | :heavy_minus_sign:                                                              | URL the user should visit to complete linking                                   |
| `action`                                                                        | [models.Action](../models/action.md)                                            | :heavy_minus_sign:                                                              | N/A                                                                             |