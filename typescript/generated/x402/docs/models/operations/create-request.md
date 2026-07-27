# CreateRequest

## Example Usage

```typescript
import { CreateRequest } from "openapi/models/operations";

let value: CreateRequest = {
  xSessionUserAddress: "0x1111111111111111111111111111111111111111",
  xNetworkId: "<id>",
  body: {
    budgetLimit: "1000000",
    expiresAt: 451242,
    purpose: "api",
    network: "<value>",
  },
};
```

## Fields

| Field                                                         | Type                                                          | Required                                                      | Description                                                   | Example                                                       |
| ------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------- |
| `xSessionUserAddress`                                         | *string*                                                      | :heavy_check_mark:                                            | N/A                                                           | 0x1111111111111111111111111111111111111111                    |
| `xNetworkId`                                                  | *string*                                                      | :heavy_check_mark:                                            | N/A                                                           |                                                               |
| `body`                                                        | [models.KeyCreateRequest](../../models/key-create-request.md) | :heavy_check_mark:                                            | N/A                                                           |                                                               |