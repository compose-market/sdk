# RequestBody2

## Example Usage

```typescript
import { RequestBody2 } from "openapi/models/operations";

let value: RequestBody2 = {
  paymentIntentId: "<id>",
  finalAmountWei: "1000000",
  meter: {
    subject: "<value>",
    lineItems: [],
  },
};
```

## Fields

| Field                                                | Type                                                 | Required                                             | Description                                          | Example                                              |
| ---------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- |
| `paymentIntentId`                                    | *string*                                             | :heavy_check_mark:                                   | N/A                                                  |                                                      |
| `finalAmountWei`                                     | *string*                                             | :heavy_minus_sign:                                   | Non-negative integer amount in USDC atomic units.    | 1000000                                              |
| `meter`                                              | [models.MeteredInput](../../models/metered-input.md) | :heavy_check_mark:                                   | N/A                                                  |                                                      |