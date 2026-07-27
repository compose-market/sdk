# ResponseOutputItem

## Example Usage

```typescript
import { ResponseOutputItem } from "openapi/models";

let value: ResponseOutputItem = {
  type: "<value>",
};
```

## Fields

| Field                                                                   | Type                                                                    | Required                                                                | Description                                                             |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `id`                                                                    | *string*                                                                | :heavy_minus_sign:                                                      | N/A                                                                     |
| `type`                                                                  | *string*                                                                | :heavy_check_mark:                                                      | N/A                                                                     |
| `status`                                                                | *string*                                                                | :heavy_minus_sign:                                                      | N/A                                                                     |
| `role`                                                                  | [models.ResponseOutputItemRole](../models/response-output-item-role.md) | :heavy_minus_sign:                                                      | N/A                                                                     |
| `content`                                                               | Record<string, *any*>[]                                                 | :heavy_minus_sign:                                                      | N/A                                                                     |
| `text`                                                                  | *string*                                                                | :heavy_minus_sign:                                                      | N/A                                                                     |
| `callId`                                                                | *string*                                                                | :heavy_minus_sign:                                                      | N/A                                                                     |
| `name`                                                                  | *string*                                                                | :heavy_minus_sign:                                                      | N/A                                                                     |
| `arguments`                                                             | *string*                                                                | :heavy_minus_sign:                                                      | N/A                                                                     |
| `summary`                                                               | Record<string, *any*>[]                                                 | :heavy_minus_sign:                                                      | N/A                                                                     |
| `encryptedContent`                                                      | *string*                                                                | :heavy_minus_sign:                                                      | N/A                                                                     |
| `imageUrl`                                                              | *string*                                                                | :heavy_minus_sign:                                                      | N/A                                                                     |
| `audioUrl`                                                              | *string*                                                                | :heavy_minus_sign:                                                      | N/A                                                                     |
| `videoUrl`                                                              | *string*                                                                | :heavy_minus_sign:                                                      | N/A                                                                     |
| `embedding`                                                             | *number*[]                                                              | :heavy_minus_sign:                                                      | N/A                                                                     |
| `jobId`                                                                 | *string*                                                                | :heavy_minus_sign:                                                      | N/A                                                                     |
| `progress`                                                              | *number*                                                                | :heavy_minus_sign:                                                      | N/A                                                                     |
| `mimeType`                                                              | *string*                                                                | :heavy_minus_sign:                                                      | N/A                                                                     |
| `additionalProperties`                                                  | Record<string, *any*>                                                   | :heavy_minus_sign:                                                      | N/A                                                                     |