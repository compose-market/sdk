# IndexRequestBody

## Example Usage

```typescript
import { IndexRequestBody } from "openapi/models/operations";

let value: IndexRequestBody = {
  agentWallet: "<value>",
  documents: [
    {
      "key": "<value>",
      "key1": "<value>",
      "key2": "<value>",
    },
  ],
};
```

## Fields

| Field                   | Type                    | Required                | Description             |
| ----------------------- | ----------------------- | ----------------------- | ----------------------- |
| `agentWallet`           | *string*                | :heavy_check_mark:      | N/A                     |
| `documents`             | Record<string, *any*>[] | :heavy_check_mark:      | N/A                     |