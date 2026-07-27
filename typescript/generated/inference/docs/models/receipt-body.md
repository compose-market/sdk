# ReceiptBody

## Example Usage

```typescript
import { ReceiptBody } from "openapi/models";

let value: ReceiptBody = {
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
};
```

## Fields

| Field                                                                                  | Type                                                                                   | Required                                                                               | Description                                                                            | Example                                                                                |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `subject`                                                                              | *string*                                                                               | :heavy_minus_sign:                                                                     | N/A                                                                                    |                                                                                        |
| `lineItems`                                                                            | [models.LineItem](../models/line-item.md)[]                                            | :heavy_minus_sign:                                                                     | N/A                                                                                    |                                                                                        |
| `providerAmountWei`                                                                    | *string*                                                                               | :heavy_minus_sign:                                                                     | Non-negative integer amount in USDC atomic units.                                      | 1000000                                                                                |
| `platformFeeWei`                                                                       | *string*                                                                               | :heavy_minus_sign:                                                                     | Non-negative integer amount in USDC atomic units.                                      | 1000000                                                                                |
| `finalAmountWei`                                                                       | *string*                                                                               | :heavy_minus_sign:                                                                     | Non-negative integer amount in USDC atomic units.                                      | 1000000                                                                                |
| `txHash`                                                                               | *string*                                                                               | :heavy_minus_sign:                                                                     | N/A                                                                                    |                                                                                        |
| `network`                                                                              | *string*                                                                               | :heavy_minus_sign:                                                                     | N/A                                                                                    | **Example 1:** eip155:43113<br/>**Example 2:** solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1 |
| `settledAt`                                                                            | *number*                                                                               | :heavy_minus_sign:                                                                     | N/A                                                                                    |                                                                                        |
| `additionalProperties`                                                                 | Record<string, *any*>                                                                  | :heavy_minus_sign:                                                                     | N/A                                                                                    |                                                                                        |