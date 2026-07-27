# ResponsesCreateRequest

## Example Usage

```typescript
import { ResponsesCreateRequest } from "openapi/models/operations";

let value: ResponsesCreateRequest = {
  xSessionUserAddress: "0x1111111111111111111111111111111111111111",
  xX402MaxAmountWei: "1000000",
  body: {
    model: "Model T",
    input: "<value>",
  },
};
```

## Fields

| Field                                                                     | Type                                                                      | Required                                                                  | Description                                                               | Example                                                                   |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `xSessionUserAddress`                                                     | *string*                                                                  | :heavy_minus_sign:                                                        | N/A                                                                       | 0x1111111111111111111111111111111111111111                                |
| `xNetworkId`                                                              | *string*                                                                  | :heavy_minus_sign:                                                        | N/A                                                                       |                                                                           |
| `xX402MaxAmountWei`                                                       | *string*                                                                  | :heavy_minus_sign:                                                        | N/A                                                                       | 1000000                                                                   |
| `xIdempotencyKey`                                                         | *string*                                                                  | :heavy_minus_sign:                                                        | N/A                                                                       |                                                                           |
| `body`                                                                    | [models.ResponsesCreateRequest](../../models/responses-create-request.md) | :heavy_check_mark:                                                        | N/A                                                                       |                                                                           |