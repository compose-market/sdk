# ResponsesMessageInputItem

## Example Usage

```typescript
import { ResponsesMessageInputItem } from "openapi/models";

let value: ResponsesMessageInputItem = {
  role: "system",
  content: [],
};
```

## Fields

| Field                                                                                  | Type                                                                                   | Required                                                                               | Description                                                                            |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `type`                                                                                 | *"message"*                                                                            | :heavy_minus_sign:                                                                     | N/A                                                                                    |
| `role`                                                                                 | [models.ResponsesMessageInputItemRole](../models/responses-message-input-item-role.md) | :heavy_check_mark:                                                                     | N/A                                                                                    |
| `content`                                                                              | *models.Content*                                                                       | :heavy_check_mark:                                                                     | N/A                                                                                    |
| `additionalProperties`                                                                 | Record<string, *any*>                                                                  | :heavy_minus_sign:                                                                     | N/A                                                                                    |