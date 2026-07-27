# FacilitatorNetwork

## Example Usage

```typescript
import { FacilitatorNetwork } from "openapi/models";

let value: FacilitatorNetwork = {
  network: "<value>",
  name: "<value>",
  isTestnet: false,
  usdcAddress: "0x1111111111111111111111111111111111111111",
  x402UptoPermit2Proxy: "0x1111111111111111111111111111111111111111",
  schemes: [],
  asset: "USDC",
  decimals: 6,
};
```

## Fields

| Field                                                                        | Type                                                                         | Required                                                                     | Description                                                                  | Example                                                                      |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `network`                                                                    | *string*                                                                     | :heavy_check_mark:                                                           | N/A                                                                          |                                                                              |
| `name`                                                                       | *string*                                                                     | :heavy_check_mark:                                                           | N/A                                                                          |                                                                              |
| `shortName`                                                                  | *string*                                                                     | :heavy_minus_sign:                                                           | N/A                                                                          |                                                                              |
| `isTestnet`                                                                  | *boolean*                                                                    | :heavy_check_mark:                                                           | N/A                                                                          |                                                                              |
| `explorer`                                                                   | *string*                                                                     | :heavy_minus_sign:                                                           | N/A                                                                          |                                                                              |
| `usdcAddress`                                                                | *string*                                                                     | :heavy_check_mark:                                                           | N/A                                                                          | 0x1111111111111111111111111111111111111111                                   |
| `x402UptoPermit2Proxy`                                                       | *string*                                                                     | :heavy_minus_sign:                                                           | N/A                                                                          | 0x1111111111111111111111111111111111111111                                   |
| `schemes`                                                                    | [models.FacilitatorNetworkScheme](../models/facilitator-network-scheme.md)[] | :heavy_check_mark:                                                           | N/A                                                                          |                                                                              |
| `asset`                                                                      | *"USDC"*                                                                     | :heavy_check_mark:                                                           | N/A                                                                          |                                                                              |
| `decimals`                                                                   | *6*                                                                          | :heavy_check_mark:                                                           | N/A                                                                          |                                                                              |