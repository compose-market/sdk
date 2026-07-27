<!-- Start SDK Example Usage [usage] -->
```typescript
import { SDK } from "openapi";

const sdk = new SDK();

async function run() {
  const result = await sdk.memory.contextAssemble({
    agentWallet: "<value>",
    query: "<value>",
  });

  console.log(result);
}

run();

```
<!-- End SDK Example Usage [usage] -->