# AbortResponse

Payment intent abort result.

## Example Usage

```typescript
import { AbortResponse } from "openapi/models/operations";

let value: AbortResponse = {
  success: false,
  paymentIntentId: "<id>",
};
```

## Fields

| Field              | Type               | Required           | Description        |
| ------------------ | ------------------ | ------------------ | ------------------ |
| `success`          | *boolean*          | :heavy_check_mark: | N/A                |
| `paymentIntentId`  | *string*           | :heavy_check_mark: | N/A                |