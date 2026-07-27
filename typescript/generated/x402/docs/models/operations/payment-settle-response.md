# PaymentSettleResponse

## Example Usage

```typescript
import { PaymentSettleResponse } from "openapi/models/operations";

let value: PaymentSettleResponse = {
  headers: {
    "key": [],
  },
  result: {
    success: true,
    network: "eip155:43113",
    amount: "1000000",
  },
};
```

## Fields

| Field                                                    | Type                                                     | Required                                                 | Description                                              |
| -------------------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------- |
| `headers`                                                | Record<string, *string*[]>                               | :heavy_check_mark:                                       | N/A                                                      |
| `result`                                                 | [models.SettleResponse](../../models/settle-response.md) | :heavy_check_mark:                                       | N/A                                                      |