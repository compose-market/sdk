# ChannelGetResponse

## Example Usage

```typescript
import { ChannelGetResponse } from "openapi/models";

let value: ChannelGetResponse = {
  channel: "slack",
  link: "<value>",
  status: "<value>",
  disconnect: "<value>",
};
```

## Fields

| Field                                                       | Type                                                        | Required                                                    | Description                                                 |
| ----------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------- |
| `channel`                                                   | [models.ChannelName](../models/channel-name.md)             | :heavy_check_mark:                                          | N/A                                                         |
| `link`                                                      | *string*                                                    | :heavy_check_mark:                                          | URL for creating a link                                     |
| `status`                                                    | *string*                                                    | :heavy_check_mark:                                          | URL for checking status                                     |
| `disconnect`                                                | *string*                                                    | :heavy_check_mark:                                          | URL for disconnecting                                       |
| `webhook`                                                   | *string*                                                    | :heavy_minus_sign:                                          | Webhook URL for platform callbacks (Telegram/Slack/Discord) |
| `socket`                                                    | *string*                                                    | :heavy_minus_sign:                                          | WebSocket URL for pairing (WhatsApp)                        |