# ResponsesFunctionCallInputItem

## Example Usage

```typescript
import { ResponsesFunctionCallInputItem } from "openapi/models";

let value: ResponsesFunctionCallInputItem = {
  id: "<id>",
  type: "function_call",
  callId: "<id>",
  name: "<value>",
  arguments: "<value>",
};
```

## Fields

| Field                  | Type                   | Required               | Description            |
| ---------------------- | ---------------------- | ---------------------- | ---------------------- |
| `id`                   | *string*               | :heavy_check_mark:     | N/A                    |
| `type`                 | *"function_call"*      | :heavy_check_mark:     | N/A                    |
| `callId`               | *string*               | :heavy_check_mark:     | N/A                    |
| `name`                 | *string*               | :heavy_check_mark:     | N/A                    |
| `arguments`            | *string*               | :heavy_check_mark:     | N/A                    |
| `status`               | *string*               | :heavy_minus_sign:     | N/A                    |
| `additionalProperties` | Record<string, *any*>  | :heavy_minus_sign:     | N/A                    |