# StatusRequest

## Example Usage

```typescript
import { StatusRequest } from "openapi/models/operations";

let value: StatusRequest = {
  channel: "slack",
  userAddress: "<value>",
  agentWallet: "<value>",
};
```

## Fields

| Field                                                                                                  | Type                                                                                                   | Required                                                                                               | Description                                                                                            |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `channel`                                                                                              | [models.ChannelName](../../models/channel-name.md)                                                     | :heavy_check_mark:                                                                                     | N/A                                                                                                    |
| `userAddress`                                                                                          | *string*                                                                                               | :heavy_check_mark:                                                                                     | N/A                                                                                                    |
| `agentWallet`                                                                                          | *string*                                                                                               | :heavy_check_mark:                                                                                     | N/A                                                                                                    |
| `scope`                                                                                                | [models.ChannelScope](../../models/channel-scope.md)                                                   | :heavy_minus_sign:                                                                                     | Route scope. Omit or use global for hosted/global ties; use local with haiId for HAI-bound local ties. |
| `haiId`                                                                                                | *string*                                                                                               | :heavy_minus_sign:                                                                                     | Required when scope is local.                                                                          |
| `accountId`                                                                                            | *string*                                                                                               | :heavy_minus_sign:                                                                                     | N/A                                                                                                    |
| `threadId`                                                                                             | *string*                                                                                               | :heavy_minus_sign:                                                                                     | N/A                                                                                                    |