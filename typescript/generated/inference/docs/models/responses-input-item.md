# ResponsesInputItem


## Supported Types

### `models.ResponsesMessageInputItem`

```typescript
const value: models.ResponsesMessageInputItem = {
  role: "system",
  content: [],
};
```

### `models.ResponsesFunctionCallInputItem`

```typescript
const value: models.ResponsesFunctionCallInputItem = {
  id: "<id>",
  type: "function_call",
  callId: "<id>",
  name: "<value>",
  arguments: "<value>",
};
```

### `models.ResponsesFunctionCallOutputInputItem`

```typescript
const value: models.ResponsesFunctionCallOutputInputItem = {
  type: "function_call_output",
  callId: "<id>",
  output: "<value>",
};
```

### `models.ResponsesReasoningInputItem`

```typescript
const value: models.ResponsesReasoningInputItem = {
  id: "<id>",
  type: "reasoning",
};
```

