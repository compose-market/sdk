# ResponsesCreateResponseResult


## Supported Types

### `models.ResponseObject`

```typescript
const value: models.ResponseObject = {
  id: "<id>",
  object: "response",
  createdAt: 608039,
  status: "completed",
  model: "Sentra",
  output: [
    {
      type: "<value>",
    },
  ],
  receipt: {
    lineItems: [
      {
        key: "<key>",
        unit: "ampere",
        quantity: 463.56,
        amountWei: "1000000",
      },
    ],
    providerAmountWei: "1000000",
    platformFeeWei: "1000000",
    finalAmountWei: "1000000",
    network: "eip155:43113",
  },
};
```

### `string`

```typescript
const value: string = "<value>";
```

