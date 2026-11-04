# RequestBody1

## Example Usage

```typescript
import { RequestBody1 } from "openapi/models/operations";

let value: RequestBody1 = {
  paymentIntentId: "<id>",
  finalAmountWei: "1000000",
};
```

## Fields

| Field                                                | Type                                                 | Required                                             | Description                                          | Example                                              |
| ---------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- |
| `paymentIntentId`                                    | *string*                                             | :heavy_check_mark:                                   | N/A                                                  |                                                      |
| `finalAmountWei`                                     | *string*                                             | :heavy_check_mark:                                   | Non-negative integer amount in USDC atomic units.    | 1000000                                              |
| `meter`                                              | [models.MeteredInput](../../models/metered-input.md) | :heavy_minus_sign:                                   | N/A                                                  |                                                      |