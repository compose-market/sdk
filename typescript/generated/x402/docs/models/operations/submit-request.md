# SubmitRequest

## Example Usage

```typescript
import { SubmitRequest } from "openapi/models/operations";

let value: SubmitRequest = {
  xSessionUserAddress: "0x1111111111111111111111111111111111111111",
  body: {
    target: {
      type: "agent",
      id: "<id>",
    },
    message: "<value>",
    context: {
      agentWallet: "0x1111111111111111111111111111111111111111",
      workflowWallet: "0x1111111111111111111111111111111111111111",
      receipt: {
        network: "eip155:43113",
        finalAmountWei: "1000000",
      },
    },
  },
};
```

## Fields

| Field                                      | Type                                       | Required                                   | Description                                | Example                                    |
| ------------------------------------------ | ------------------------------------------ | ------------------------------------------ | ------------------------------------------ | ------------------------------------------ |
| `xSessionUserAddress`                      | *string*                                   | :heavy_minus_sign:                         | N/A                                        | 0x1111111111111111111111111111111111111111 |
| `xNetworkId`                               | *string*                                   | :heavy_minus_sign:                         | N/A                                        |                                            |
| `body`                                     | *models.FeedbackSubmitRequestUnion*        | :heavy_check_mark:                         | N/A                                        |                                            |