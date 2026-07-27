# OperationModelsListRequest

## Example Usage

```typescript
import { OperationModelsListRequest } from "openapi/models/operations";

let value: OperationModelsListRequest = {
  modality: "realtime",
  operation: "<value>",
};
```

## Fields

| Field                                                          | Type                                                           | Required                                                       | Description                                                    |
| -------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------- |
| `modality`                                                     | [models.CanonicalModality](../../models/canonical-modality.md) | :heavy_check_mark:                                             | N/A                                                            |
| `operation`                                                    | *string*                                                       | :heavy_check_mark:                                             | N/A                                                            |
| `q`                                                            | *string*                                                       | :heavy_minus_sign:                                             | N/A                                                            |
| `provider`                                                     | [models.ModelProvider](../../models/model-provider.md)         | :heavy_minus_sign:                                             | N/A                                                            |
| `streaming`                                                    | *boolean*                                                      | :heavy_minus_sign:                                             | N/A                                                            |
| `cursor`                                                       | *string*                                                       | :heavy_minus_sign:                                             | N/A                                                            |
| `limit`                                                        | *number*                                                       | :heavy_minus_sign:                                             | N/A                                                            |