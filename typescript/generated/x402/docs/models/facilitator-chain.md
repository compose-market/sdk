# FacilitatorChain

## Example Usage

```typescript
import { FacilitatorChain } from "openapi/models";

let value: FacilitatorChain = {
  network: "eip155:43113",
  name: "<value>",
  namespace: "solana",
  isTestnet: false,
  explorer: "<value>",
  rpcUrl: "https://unfortunate-fundraising.biz/",
  assetAddress: "<value>",
  schemes: [],
  asset: "USDC",
  decimals: 6,
};
```

## Fields

| Field                                                                                  | Type                                                                                   | Required                                                                               | Description                                                                            | Example                                                                                |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `network`                                                                              | *string*                                                                               | :heavy_check_mark:                                                                     | N/A                                                                                    | **Example 1:** eip155:43113<br/>**Example 2:** solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1 |
| `name`                                                                                 | *string*                                                                               | :heavy_check_mark:                                                                     | N/A                                                                                    |                                                                                        |
| `namespace`                                                                            | [models.Namespace](../models/namespace.md)                                             | :heavy_check_mark:                                                                     | N/A                                                                                    |                                                                                        |
| `shortName`                                                                            | *string*                                                                               | :heavy_minus_sign:                                                                     | N/A                                                                                    |                                                                                        |
| `isTestnet`                                                                            | *boolean*                                                                              | :heavy_check_mark:                                                                     | N/A                                                                                    |                                                                                        |
| `explorer`                                                                             | *string*                                                                               | :heavy_check_mark:                                                                     | N/A                                                                                    |                                                                                        |
| `explorerQuery`                                                                        | *string*                                                                               | :heavy_minus_sign:                                                                     | N/A                                                                                    |                                                                                        |
| `rpcUrl`                                                                               | *string*                                                                               | :heavy_check_mark:                                                                     | N/A                                                                                    |                                                                                        |
| `assetAddress`                                                                         | *string*                                                                               | :heavy_check_mark:                                                                     | N/A                                                                                    |                                                                                        |
| `schemes`                                                                              | [models.FacilitatorChainScheme](../models/facilitator-chain-scheme.md)[]               | :heavy_check_mark:                                                                     | N/A                                                                                    |                                                                                        |
| `asset`                                                                                | *"USDC"*                                                                               | :heavy_check_mark:                                                                     | N/A                                                                                    |                                                                                        |
| `decimals`                                                                             | *6*                                                                                    | :heavy_check_mark:                                                                     | N/A                                                                                    |                                                                                        |