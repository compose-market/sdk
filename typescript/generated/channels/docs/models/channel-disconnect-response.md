# ChannelDisconnectResponse

## Example Usage

```typescript
import { ChannelDisconnectResponse } from "openapi/models";

let value: ChannelDisconnectResponse = {
  channel: "discord",
  disconnected: 2798.24,
};
```

## Fields

| Field                                           | Type                                            | Required                                        | Description                                     |
| ----------------------------------------------- | ----------------------------------------------- | ----------------------------------------------- | ----------------------------------------------- |
| `channel`                                       | [models.ChannelName](../models/channel-name.md) | :heavy_check_mark:                              | N/A                                             |
| `disconnected`                                  | *number*                                        | :heavy_check_mark:                              | Number of routes disconnected                   |