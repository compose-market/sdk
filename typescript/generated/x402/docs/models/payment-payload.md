# PaymentPayload

## Example Usage

```typescript
import { PaymentPayload } from "openapi/models";

let value: PaymentPayload = {
  x402Version: 2,
  accepted: {
    scheme: "batch-settlement",
    network: "eip155:43113",
    amount: "1000000",
    asset: "<value>",
    payTo: "<value>",
    maxTimeoutSeconds: 143115,
  },
  payload: "<value>",
};
```

## Fields

| Field                                                           | Type                                                            | Required                                                        | Description                                                     |
| --------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------- |
| `x402Version`                                                   | *2*                                                             | :heavy_check_mark:                                              | N/A                                                             |
| `accepted`                                                      | [models.PaymentRequirements](../models/payment-requirements.md) | :heavy_check_mark:                                              | N/A                                                             |
| `payload`                                                       | *any*                                                           | :heavy_check_mark:                                              | Scheme-specific signed authorization payload.                   |
| `resource`                                                      | [models.ResourceProperties](../models/resource-properties.md)   | :heavy_minus_sign:                                              | N/A                                                             |
| `extensions`                                                    | Record<string, *any*>                                           | :heavy_minus_sign:                                              | N/A                                                             |