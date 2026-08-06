# KeyRecord

## Example Usage

```typescript
import { KeyRecord } from "openapi/models";

let value: KeyRecord = {
  keyId: "<id>",
  purpose: "api",
  budgetLimit: "1000000",
  budgetUsed: "1000000",
  budgetReserved: "1000000",
  budgetRemaining: "1000000",
  createdAt: 350552,
  expiresAt: 189156,
  network: "eip155:43114",
};
```

## Fields

| Field                                             | Type                                              | Required                                          | Description                                       | Example                                           |
| ------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- |
| `keyId`                                           | *string*                                          | :heavy_check_mark:                                | N/A                                               |                                                   |
| `purpose`                                         | [models.KeyPurpose](../models/key-purpose.md)     | :heavy_check_mark:                                | N/A                                               |                                                   |
| `budgetLimit`                                     | *string*                                          | :heavy_check_mark:                                | Non-negative integer amount in USDC atomic units. | 1000000                                           |
| `budgetUsed`                                      | *string*                                          | :heavy_check_mark:                                | Non-negative integer amount in USDC atomic units. | 1000000                                           |
| `budgetReserved`                                  | *string*                                          | :heavy_minus_sign:                                | Non-negative integer amount in USDC atomic units. | 1000000                                           |
| `budgetRemaining`                                 | *string*                                          | :heavy_check_mark:                                | Non-negative integer amount in USDC atomic units. | 1000000                                           |
| `createdAt`                                       | *number*                                          | :heavy_check_mark:                                | N/A                                               |                                                   |
| `expiresAt`                                       | *number*                                          | :heavy_check_mark:                                | N/A                                               |                                                   |
| `revokedAt`                                       | *number*                                          | :heavy_minus_sign:                                | N/A                                               |                                                   |
| `lastUsedAt`                                      | *number*                                          | :heavy_minus_sign:                                | N/A                                               |                                                   |
| `name`                                            | *string*                                          | :heavy_minus_sign:                                | N/A                                               |                                                   |
| `network`                                         | *string*                                          | :heavy_check_mark:                                | N/A                                               |                                                   |
