# ResponseObject

## Example Usage

```typescript
import { ResponseObject } from "openapi/models";

let value: ResponseObject = {
  id: "<id>",
  object: "response",
  createdAt: 608039,
  status: "completed",
  model: "Sentra",
  output: [
    {
      type: "<value>",
    },
  ],
  receipt: {
    lineItems: [
      {
        key: "<key>",
        unit: "ampere",
        quantity: 463.56,
        amountWei: "1000000",
      },
    ],
    providerAmountWei: "1000000",
    platformFeeWei: "1000000",
    finalAmountWei: "1000000",
    network: "eip155:43113",
  },
};
```

## Fields

| Field                                                            | Type                                                             | Required                                                         | Description                                                      |
| ---------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| `id`                                                             | *string*                                                         | :heavy_check_mark:                                               | N/A                                                              |
| `object`                                                         | *"response"*                                                     | :heavy_check_mark:                                               | N/A                                                              |
| `createdAt`                                                      | *number*                                                         | :heavy_check_mark:                                               | N/A                                                              |
| `status`                                                         | [models.Status](../models/status.md)                             | :heavy_check_mark:                                               | N/A                                                              |
| `model`                                                          | *string*                                                         | :heavy_check_mark:                                               | N/A                                                              |
| `output`                                                         | [models.ResponseOutputItem](../models/response-output-item.md)[] | :heavy_check_mark:                                               | N/A                                                              |
| `usage`                                                          | Record<string, *any*>                                            | :heavy_minus_sign:                                               | N/A                                                              |
| `error`                                                          | Record<string, *any*>                                            | :heavy_minus_sign:                                               | N/A                                                              |
| `previousResponseId`                                             | *string*                                                         | :heavy_minus_sign:                                               | N/A                                                              |
| `jobId`                                                          | *string*                                                         | :heavy_minus_sign:                                               | N/A                                                              |
| `receipt`                                                        | [models.ReceiptBody](../models/receipt-body.md)                  | :heavy_minus_sign:                                               | N/A                                                              |
| `additionalProperties`                                           | Record<string, *any*>                                            | :heavy_minus_sign:                                               | N/A                                                              |