# PaymentRequirements

## Example Usage

```typescript
import { PaymentRequirements } from "openapi/models";

let value: PaymentRequirements = {
  scheme: "upto",
  network: "<value>",
  amount: "101.47",
  asset: "<value>",
  payTo: "<value>",
  maxTimeoutSeconds: 408923,
};
```

## Fields

| Field                                | Type                                 | Required                             | Description                          |
| ------------------------------------ | ------------------------------------ | ------------------------------------ | ------------------------------------ |
| `scheme`                             | [models.Scheme](../models/scheme.md) | :heavy_check_mark:                   | N/A                                  |
| `network`                            | *string*                             | :heavy_check_mark:                   | N/A                                  |
| `amount`                             | *string*                             | :heavy_check_mark:                   | N/A                                  |
| `asset`                              | *string*                             | :heavy_check_mark:                   | N/A                                  |
| `payTo`                              | *string*                             | :heavy_check_mark:                   | N/A                                  |
| `maxTimeoutSeconds`                  | *number*                             | :heavy_check_mark:                   | N/A                                  |
| `extra`                              | Record<string, *any*>                | :heavy_minus_sign:                   | N/A                                  |