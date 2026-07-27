# FacilitatorNetworksResponse

## Example Usage

```typescript
import { FacilitatorNetworksResponse } from "openapi/models";

let value: FacilitatorNetworksResponse = {
  networks: [
    {
      network: "<value>",
      name: "<value>",
      isTestnet: false,
      usdcAddress: "0x1111111111111111111111111111111111111111",
      x402UptoPermit2Proxy: "0x1111111111111111111111111111111111111111",
      schemes: [
        "exact",
      ],
      asset: "USDC",
      decimals: 6,
    },
  ],
  defaultNetwork: 136473,
};
```

## Fields

| Field                                                           | Type                                                            | Required                                                        | Description                                                     |
| --------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------- |
| `networks`                                                      | [models.FacilitatorNetwork](../models/facilitator-network.md)[] | :heavy_check_mark:                                              | N/A                                                             |
| `defaultNetwork`                                                | *number*                                                        | :heavy_check_mark:                                              | N/A                                                             |