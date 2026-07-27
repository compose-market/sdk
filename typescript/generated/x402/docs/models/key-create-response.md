# KeyCreateResponse

## Example Usage

```typescript
import { KeyCreateResponse } from "openapi/models";

let value: KeyCreateResponse = {
  keyId: "<id>",
  token: "<value>",
  purpose: "session",
  budgetLimit: "1000000",
  budgetUsed: "1000000",
  budgetRemaining: "1000000",
  createdAt: 919771,
  expiresAt: 405265,
  network: "<value>",
};
```

## Fields

| Field                                             | Type                                              | Required                                          | Description                                       | Example                                           |
| ------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- |
| `keyId`                                           | *string*                                          | :heavy_check_mark:                                | N/A                                               |                                                   |
| `token`                                           | *string*                                          | :heavy_check_mark:                                | N/A                                               |                                                   |
| `purpose`                                         | [models.KeyPurpose](../models/key-purpose.md)     | :heavy_check_mark:                                | N/A                                               |                                                   |
| `budgetLimit`                                     | *string*                                          | :heavy_check_mark:                                | Non-negative integer amount in USDC atomic units. | 1000000                                           |
| `budgetUsed`                                      | *string*                                          | :heavy_check_mark:                                | Non-negative integer amount in USDC atomic units. | 1000000                                           |
| `budgetRemaining`                                 | *string*                                          | :heavy_check_mark:                                | Non-negative integer amount in USDC atomic units. | 1000000                                           |
| `createdAt`                                       | *number*                                          | :heavy_check_mark:                                | N/A                                               |                                                   |
| `expiresAt`                                       | *number*                                          | :heavy_check_mark:                                | N/A                                               |                                                   |
| `network`                                         | *string*                                          | :heavy_check_mark:                                | N/A                                               |                                                   |
| `name`                                            | *string*                                          | :heavy_minus_sign:                                | N/A                                               |                                                   |