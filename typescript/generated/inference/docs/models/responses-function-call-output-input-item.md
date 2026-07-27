# ResponsesFunctionCallOutputInputItem

## Example Usage

```typescript
import { ResponsesFunctionCallOutputInputItem } from "openapi/models";

let value: ResponsesFunctionCallOutputInputItem = {
  type: "function_call_output",
  callId: "<id>",
  output: "<value>",
};
```

## Fields

| Field                    | Type                     | Required                 | Description              |
| ------------------------ | ------------------------ | ------------------------ | ------------------------ |
| `type`                   | *"function_call_output"* | :heavy_check_mark:       | N/A                      |
| `callId`                 | *string*                 | :heavy_check_mark:       | N/A                      |
| `output`                 | *any*                    | :heavy_check_mark:       | N/A                      |
| `additionalProperties`   | Record<string, *any*>    | :heavy_minus_sign:       | N/A                      |