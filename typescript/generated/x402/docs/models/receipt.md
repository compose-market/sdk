# Receipt

## Example Usage

```typescript
import { Receipt } from "openapi/models";

let value: Receipt = {
  network: "eip155:43113",
  finalAmountWei: "1000000",
};
```

## Fields

| Field                                                                                  | Type                                                                                   | Required                                                                               | Description                                                                            | Example                                                                                |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `network`                                                                              | *string*                                                                               | :heavy_minus_sign:                                                                     | N/A                                                                                    | **Example 1:** eip155:43113<br/>**Example 2:** solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1 |
| `txHash`                                                                               | *string*                                                                               | :heavy_minus_sign:                                                                     | N/A                                                                                    |                                                                                        |
| `finalAmountWei`                                                                       | *string*                                                                               | :heavy_minus_sign:                                                                     | Non-negative integer amount in USDC atomic units.                                      | 1000000                                                                                |