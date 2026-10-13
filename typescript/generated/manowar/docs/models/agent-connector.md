# AgentConnector

## Example Usage

```typescript
import { AgentConnector } from "openapi/models";

let value: AgentConnector = {
  registryId: "<id>",
};
```

## Fields

| Field                                                            | Type                                                             | Required                                                         | Description                                                      |
| ---------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| `registryId`                                                     | *string*                                                         | :heavy_check_mark:                                               | N/A                                                              |
| `name`                                                           | *string*                                                         | :heavy_minus_sign:                                               | N/A                                                              |
| `origin`                                                         | [models.Origin](../models/origin.md)                             | :heavy_minus_sign:                                               | N/A                                                              |
| `tools`                                                          | [models.AgentConnectorTool](../models/agent-connector-tool.md)[] | :heavy_minus_sign:                                               | N/A                                                              |