# KeyCreateRequest

## Example Usage

```typescript
import { KeyCreateRequest } from "openapi/models";

let value: KeyCreateRequest = {
  budgetLimit: "1000000",
  expiresAt: 895972,
  purpose: "api",
  network: "<value>",
};
```

## Fields

| Field                                             | Type                                              | Required                                          | Description                                       | Example                                           |
| ------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- |
| `budgetLimit`                                     | *string*                                          | :heavy_check_mark:                                | Non-negative integer amount in USDC atomic units. | 1000000                                           |
| `expiresAt`                                       | *number*                                          | :heavy_check_mark:                                | N/A                                               |                                                   |
| `purpose`                                         | [models.KeyPurpose](../models/key-purpose.md)     | :heavy_check_mark:                                | N/A                                               |                                                   |
| `network`                                         | *string*                                          | :heavy_check_mark:                                | N/A                                               |                                                   |
| `name`                                            | *string*                                          | :heavy_minus_sign:                                | N/A                                               |                                                   |