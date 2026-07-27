# SettleRequest

## Example Usage

```typescript
import { SettleRequest } from "openapi/models/operations";

let value: SettleRequest = {
  paymentIntentId: "<id>",
  finalAmountWei: "1000000",
};
```

## Fields

| Field                                                | Type                                                 | Required                                             | Description                                          | Example                                              |
| ---------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- |
| `paymentIntentId`                                    | *string*                                             | :heavy_check_mark:                                   | N/A                                                  |                                                      |
| `finalAmountWei`                                     | *string*                                             | :heavy_minus_sign:                                   | Non-negative integer amount in USDC atomic units.    | 1000000                                              |
| `meter`                                              | [models.MeteredInput](../../models/metered-input.md) | :heavy_minus_sign:                                   | N/A                                                  |                                                      |