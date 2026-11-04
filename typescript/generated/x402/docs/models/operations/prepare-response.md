# PrepareResponse

## Example Usage

```typescript
import { PrepareResponse } from "openapi/models/operations";

let value: PrepareResponse = {
  headers: {
    "key": [],
    "key1": [
      "<value 1>",
      "<value 2>",
    ],
    "key2": [
      "<value 1>",
    ],
  },
  result: {
    paymentIntentId: "<id>",
    maxAmountWei: "1000000",
    status: "queued",
  },
};
```

## Fields

| Field                                                                     | Type                                                                      | Required                                                                  | Description                                                               |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `headers`                                                                 | Record<string, *string*[]>                                                | :heavy_check_mark:                                                        | N/A                                                                       |
| `result`                                                                  | [models.PaymentPrepareResponse](../../models/payment-prepare-response.md) | :heavy_check_mark:                                                        | N/A                                                                       |