# SearchRequest

## Example Usage

```typescript
import { SearchRequest } from "openapi/models/operations";

let value: SearchRequest = {
  body: {
    agentWallet: "<value>",
    query: "<value>",
  },
};
```

## Fields

| Field                                                                          | Type                                                                           | Required                                                                       | Description                                                                    |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `xSessionUserAddress`                                                          | *string*                                                                       | :heavy_minus_sign:                                                             | N/A                                                                            |
| `xSessionActive`                                                               | [models.SessionActiveHeader](../../models/session-active-header.md)            | :heavy_minus_sign:                                                             | N/A                                                                            |
| `body`                                                                         | [operations.SearchRequestBody](../../models/operations/search-request-body.md) | :heavy_check_mark:                                                             | N/A                                                                            |