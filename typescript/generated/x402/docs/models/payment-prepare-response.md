# PaymentPrepareResponse

## Example Usage

```typescript
import { PaymentPrepareResponse } from "openapi/models";

let value: PaymentPrepareResponse = {
  paymentIntentId: "<id>",
  maxAmountWei: "1000000",
  status: "failed",
};
```

## Fields

| Field                                                            | Type                                                             | Required                                                         | Description                                                      | Example                                                          |
| ---------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| `paymentIntentId`                                                | *string*                                                         | :heavy_check_mark:                                               | N/A                                                              |                                                                  |
| `maxAmountWei`                                                   | *string*                                                         | :heavy_check_mark:                                               | Non-negative integer amount in USDC atomic units.                | 1000000                                                          |
| `status`                                                         | [models.PaymentIntentStatus](../models/payment-intent-status.md) | :heavy_check_mark:                                               | N/A                                                              |                                                                  |
| `additionalProperties`                                           | Record<string, *any*>                                            | :heavy_minus_sign:                                               | N/A                                                              |                                                                  |