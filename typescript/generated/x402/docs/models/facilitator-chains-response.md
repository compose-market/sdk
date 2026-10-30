# FacilitatorChainsResponse

## Example Usage

```typescript
import { FacilitatorChainsResponse } from "openapi/models";

let value: FacilitatorChainsResponse = {
  chains: [],
  defaultNetwork: "eip155:43113",
};
```

## Fields

| Field                                                                                  | Type                                                                                   | Required                                                                               | Description                                                                            | Example                                                                                |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `chains`                                                                               | [models.FacilitatorChain](../models/facilitator-chain.md)[]                            | :heavy_check_mark:                                                                     | N/A                                                                                    |                                                                                        |
| `defaultNetwork`                                                                       | *string*                                                                               | :heavy_check_mark:                                                                     | N/A                                                                                    | **Example 1:** eip155:43113<br/>**Example 2:** solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1 |