# X402

## Overview

### Available Operations

* [supported](#supported)
* [chainsList](#chainslist)
* [paymentVerify](#paymentverify)
* [paymentSettle](#paymentsettle)

## supported

### Example Usage

<!-- UsageSnippet language="typescript" operationID="supported" method="get" path="/api/x402/facilitator/supported" -->
```typescript
import { SDK } from "openapi";

const sdk = new SDK({
  keyAuth: "<YOUR_BEARER_TOKEN_HERE>",
});

async function run() {
  const result = await sdk.x402.supported();

  console.log(result);
}

run();
```

### Standalone function

The standalone function version of this method:

```typescript
import { SDKCore } from "openapi/core.js";
import { x402Supported } from "openapi/funcs/x402-supported.js";

// Use `SDKCore` for best tree-shaking performance.
// You can create one instance of it to use across an application.
const sdk = new SDKCore({
  keyAuth: "<YOUR_BEARER_TOKEN_HERE>",
});

async function run() {
  const res = await x402Supported(sdk);
  if (res.ok) {
    const { value: result } = res;
    console.log(result);
  } else {
    console.log("x402Supported failed:", res.error);
  }
}

run();
```

### Parameters

| Parameter                                                                                                                                                                      | Type                                                                                                                                                                           | Required                                                                                                                                                                       | Description                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `options`                                                                                                                                                                      | RequestOptions                                                                                                                                                                 | :heavy_minus_sign:                                                                                                                                                             | Used to set various options for making HTTP requests.                                                                                                                          |
| `options.fetchOptions`                                                                                                                                                         | [RequestInit](https://developer.mozilla.org/en-US/docs/Web/API/Request/Request#options)                                                                                        | :heavy_minus_sign:                                                                                                                                                             | Options that are passed to the underlying HTTP request. This can be used to inject extra headers for examples. All `Request` options, except `method` and `body`, are allowed. |
| `options.retries`                                                                                                                                                              | [RetryConfig](../../lib/utils/retryconfig.md)                                                                                                                                  | :heavy_minus_sign:                                                                                                                                                             | Enables retrying HTTP requests under certain failure conditions.                                                                                                               |

### Response

**Promise\<[models.FacilitatorSupportedResponse](../../models/facilitator-supported-response.md)\>**

### Errors

| Error Type             | Status Code            | Content Type           |
| ---------------------- | ---------------------- | ---------------------- |
| errors.SDKDefaultError | 4XX, 5XX               | \*/\*                  |

## chainsList

### Example Usage

<!-- UsageSnippet language="typescript" operationID="chains_list" method="get" path="/api/x402/facilitator/chains" -->
```typescript
import { SDK } from "openapi";

const sdk = new SDK({
  keyAuth: "<YOUR_BEARER_TOKEN_HERE>",
});

async function run() {
  const result = await sdk.x402.chainsList();

  console.log(result);
}

run();
```

### Standalone function

The standalone function version of this method:

```typescript
import { SDKCore } from "openapi/core.js";
import { x402ChainsList } from "openapi/funcs/x402-chains-list.js";

// Use `SDKCore` for best tree-shaking performance.
// You can create one instance of it to use across an application.
const sdk = new SDKCore({
  keyAuth: "<YOUR_BEARER_TOKEN_HERE>",
});

async function run() {
  const res = await x402ChainsList(sdk);
  if (res.ok) {
    const { value: result } = res;
    console.log(result);
  } else {
    console.log("x402ChainsList failed:", res.error);
  }
}

run();
```

### Parameters

| Parameter                                                                                                                                                                      | Type                                                                                                                                                                           | Required                                                                                                                                                                       | Description                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `options`                                                                                                                                                                      | RequestOptions                                                                                                                                                                 | :heavy_minus_sign:                                                                                                                                                             | Used to set various options for making HTTP requests.                                                                                                                          |
| `options.fetchOptions`                                                                                                                                                         | [RequestInit](https://developer.mozilla.org/en-US/docs/Web/API/Request/Request#options)                                                                                        | :heavy_minus_sign:                                                                                                                                                             | Options that are passed to the underlying HTTP request. This can be used to inject extra headers for examples. All `Request` options, except `method` and `body`, are allowed. |
| `options.retries`                                                                                                                                                              | [RetryConfig](../../lib/utils/retryconfig.md)                                                                                                                                  | :heavy_minus_sign:                                                                                                                                                             | Enables retrying HTTP requests under certain failure conditions.                                                                                                               |

### Response

**Promise\<[models.FacilitatorNetworksResponse](../../models/facilitator-networks-response.md)\>**

### Errors

| Error Type             | Status Code            | Content Type           |
| ---------------------- | ---------------------- | ---------------------- |
| errors.SDKDefaultError | 4XX, 5XX               | \*/\*                  |

## paymentVerify

### Example Usage

<!-- UsageSnippet language="typescript" operationID="payment_verify" method="post" path="/api/x402/facilitator/verify" -->
```typescript
import { SDK } from "openapi";

const sdk = new SDK({
  keyAuth: "<YOUR_BEARER_TOKEN_HERE>",
});

async function run() {
  const result = await sdk.x402.paymentVerify({
    x402Version: 2,
    paymentPayload: {
      x402Version: 2,
      accepted: {
        scheme: "upto",
        network: "eip155:43113",
        amount: "1000000",
        asset: "0x1111111111111111111111111111111111111111",
        payTo: "0x1111111111111111111111111111111111111111",
        maxTimeoutSeconds: 940188,
      },
      payload: "<value>",
    },
    paymentRequirements: {
      scheme: "upto",
      network: "eip155:43113",
      amount: "1000000",
      asset: "0x1111111111111111111111111111111111111111",
      payTo: "0x1111111111111111111111111111111111111111",
      maxTimeoutSeconds: 4913,
    },
  });

  console.log(result);
}

run();
```

### Standalone function

The standalone function version of this method:

```typescript
import { SDKCore } from "openapi/core.js";
import { x402PaymentVerify } from "openapi/funcs/x402-payment-verify.js";

// Use `SDKCore` for best tree-shaking performance.
// You can create one instance of it to use across an application.
const sdk = new SDKCore({
  keyAuth: "<YOUR_BEARER_TOKEN_HERE>",
});

async function run() {
  const res = await x402PaymentVerify(sdk, {
    x402Version: 2,
    paymentPayload: {
      x402Version: 2,
      accepted: {
        scheme: "upto",
        network: "eip155:43113",
        amount: "1000000",
        asset: "0x1111111111111111111111111111111111111111",
        payTo: "0x1111111111111111111111111111111111111111",
        maxTimeoutSeconds: 940188,
      },
      payload: "<value>",
    },
    paymentRequirements: {
      scheme: "upto",
      network: "eip155:43113",
      amount: "1000000",
      asset: "0x1111111111111111111111111111111111111111",
      payTo: "0x1111111111111111111111111111111111111111",
      maxTimeoutSeconds: 4913,
    },
  });
  if (res.ok) {
    const { value: result } = res;
    console.log(result);
  } else {
    console.log("x402PaymentVerify failed:", res.error);
  }
}

run();
```

### Parameters

| Parameter                                                                                                                                                                      | Type                                                                                                                                                                           | Required                                                                                                                                                                       | Description                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `request`                                                                                                                                                                      | [models.FacilitatorPaymentRequest](../../models/facilitator-payment-request.md)                                                                                                | :heavy_check_mark:                                                                                                                                                             | The request object to use for the request.                                                                                                                                     |
| `options`                                                                                                                                                                      | RequestOptions                                                                                                                                                                 | :heavy_minus_sign:                                                                                                                                                             | Used to set various options for making HTTP requests.                                                                                                                          |
| `options.fetchOptions`                                                                                                                                                         | [RequestInit](https://developer.mozilla.org/en-US/docs/Web/API/Request/Request#options)                                                                                        | :heavy_minus_sign:                                                                                                                                                             | Options that are passed to the underlying HTTP request. This can be used to inject extra headers for examples. All `Request` options, except `method` and `body`, are allowed. |
| `options.retries`                                                                                                                                                              | [RetryConfig](../../lib/utils/retryconfig.md)                                                                                                                                  | :heavy_minus_sign:                                                                                                                                                             | Enables retrying HTTP requests under certain failure conditions.                                                                                                               |

### Response

**Promise\<[models.VerifyResponse](../../models/verify-response.md)\>**

### Errors

| Error Type             | Status Code            | Content Type           |
| ---------------------- | ---------------------- | ---------------------- |
| errors.ErrorEnvelope   | 400                    | application/json       |
| errors.LegacyError     | 400                    | application/json       |
| errors.SDKDefaultError | 4XX, 5XX               | \*/\*                  |

## paymentSettle

### Example Usage

<!-- UsageSnippet language="typescript" operationID="payment_settle" method="post" path="/api/x402/facilitator/settle" -->
```typescript
import { SDK } from "openapi";

const sdk = new SDK({
  keyAuth: "<YOUR_BEARER_TOKEN_HERE>",
});

async function run() {
  const result = await sdk.x402.paymentSettle({
    x402Version: 2,
    paymentPayload: {
      x402Version: 2,
      accepted: {
        scheme: "exact",
        network: "eip155:43113",
        amount: "1000000",
        asset: "0x1111111111111111111111111111111111111111",
        payTo: "0x1111111111111111111111111111111111111111",
        maxTimeoutSeconds: 934810,
      },
      payload: "<value>",
    },
    paymentRequirements: {
      scheme: "upto",
      network: "eip155:43113",
      amount: "1000000",
      asset: "0x1111111111111111111111111111111111111111",
      payTo: "0x1111111111111111111111111111111111111111",
      maxTimeoutSeconds: 235277,
    },
  });

  console.log(result);
}

run();
```

### Standalone function

The standalone function version of this method:

```typescript
import { SDKCore } from "openapi/core.js";
import { x402PaymentSettle } from "openapi/funcs/x402-payment-settle.js";

// Use `SDKCore` for best tree-shaking performance.
// You can create one instance of it to use across an application.
const sdk = new SDKCore({
  keyAuth: "<YOUR_BEARER_TOKEN_HERE>",
});

async function run() {
  const res = await x402PaymentSettle(sdk, {
    x402Version: 2,
    paymentPayload: {
      x402Version: 2,
      accepted: {
        scheme: "exact",
        network: "eip155:43113",
        amount: "1000000",
        asset: "0x1111111111111111111111111111111111111111",
        payTo: "0x1111111111111111111111111111111111111111",
        maxTimeoutSeconds: 934810,
      },
      payload: "<value>",
    },
    paymentRequirements: {
      scheme: "upto",
      network: "eip155:43113",
      amount: "1000000",
      asset: "0x1111111111111111111111111111111111111111",
      payTo: "0x1111111111111111111111111111111111111111",
      maxTimeoutSeconds: 235277,
    },
  });
  if (res.ok) {
    const { value: result } = res;
    console.log(result);
  } else {
    console.log("x402PaymentSettle failed:", res.error);
  }
}

run();
```

### Parameters

| Parameter                                                                                                                                                                      | Type                                                                                                                                                                           | Required                                                                                                                                                                       | Description                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `request`                                                                                                                                                                      | [models.FacilitatorPaymentRequest](../../models/facilitator-payment-request.md)                                                                                                | :heavy_check_mark:                                                                                                                                                             | The request object to use for the request.                                                                                                                                     |
| `options`                                                                                                                                                                      | RequestOptions                                                                                                                                                                 | :heavy_minus_sign:                                                                                                                                                             | Used to set various options for making HTTP requests.                                                                                                                          |
| `options.fetchOptions`                                                                                                                                                         | [RequestInit](https://developer.mozilla.org/en-US/docs/Web/API/Request/Request#options)                                                                                        | :heavy_minus_sign:                                                                                                                                                             | Options that are passed to the underlying HTTP request. This can be used to inject extra headers for examples. All `Request` options, except `method` and `body`, are allowed. |
| `options.retries`                                                                                                                                                              | [RetryConfig](../../lib/utils/retryconfig.md)                                                                                                                                  | :heavy_minus_sign:                                                                                                                                                             | Enables retrying HTTP requests under certain failure conditions.                                                                                                               |

### Response

**Promise\<[operations.PaymentSettleResponse](../../models/operations/payment-settle-response.md)\>**

### Errors

| Error Type             | Status Code            | Content Type           |
| ---------------------- | ---------------------- | ---------------------- |
| errors.ErrorEnvelope   | 400                    | application/json       |
| errors.LegacyError     | 400                    | application/json       |
| errors.SDKDefaultError | 4XX, 5XX               | \*/\*                  |