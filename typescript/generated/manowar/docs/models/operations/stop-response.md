# StopResponse

Workflow cancellation accepted.

## Example Usage

```typescript
import { StopResponse } from "openapi/models/operations";

let value: StopResponse = {
  success: true,
  runId: "<id>",
};
```

## Fields

| Field              | Type               | Required           | Description        |
| ------------------ | ------------------ | ------------------ | ------------------ |
| `success`          | *boolean*          | :heavy_check_mark: | N/A                |
| `runId`            | *string*           | :heavy_check_mark: | N/A                |