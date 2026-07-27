# OnchainActionExecuteRequest

## Example Usage

```typescript
import { OnchainActionExecuteRequest } from "openapi/models/operations";

let value: OnchainActionExecuteRequest = {
  connectorId: "<id>",
  command: "<value>",
  body: {},
};
```

## Fields

| Field                                                                 | Type                                                                  | Required                                                              | Description                                                           |
| --------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `connectorId`                                                         | *string*                                                              | :heavy_check_mark:                                                    | N/A                                                                   |
| `command`                                                             | *string*                                                              | :heavy_check_mark:                                                    | N/A                                                                   |
| `body`                                                                | [models.ActionExecuteRequest](../../models/action-execute-request.md) | :heavy_check_mark:                                                    | N/A                                                                   |