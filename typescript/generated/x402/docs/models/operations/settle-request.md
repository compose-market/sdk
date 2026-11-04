# SettleRequest


## Supported Types

### `operations.RequestBody1`

```typescript
const value: operations.RequestBody1 = {
  paymentIntentId: "<id>",
  finalAmountWei: "1000000",
};
```
### `operations.RequestBody2`

```typescript
const value: operations.RequestBody2 = {
  paymentIntentId: "<id>",
  finalAmountWei: "1000000",
  meter: {
    subject: "<value>",
    lineItems: [],
  },
};
```
