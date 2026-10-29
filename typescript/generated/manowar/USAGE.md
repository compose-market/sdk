<!-- Start SDK Example Usage [usage] -->
```typescript
import { SDK } from "openapi";

const sdk = new SDK();

async function run() {
  const result = await sdk.agents.streamCreate({
    keyAuth: "<YOUR_BEARER_TOKEN_HERE>",
  }, {
    walletAddress: "<value>",
    body: {
      message: "<value>",
    },
  });

  console.log(result);
}

run();

```
<!-- End SDK Example Usage [usage] -->