# openapi

Developer-friendly & type-safe Typescript SDK specifically catered to leverage *openapi* API.

[![Built by Speakeasy](https://img.shields.io/badge/Built_by-SPEAKEASY-374151?style=for-the-badge&labelColor=f3f4f6)](https://www.speakeasy.com/?utm_source=openapi&utm_campaign=typescript)
[![License: MIT](https://img.shields.io/badge/LICENSE_//_MIT-3b5bdb?style=for-the-badge&labelColor=eff6ff)](https://opensource.org/licenses/MIT)


<br /><br />
> [!IMPORTANT]
> This SDK is not yet ready for production use. To complete setup please follow the steps outlined in your [workspace](https://app.speakeasy.com/org/compose-market/compose-market). Delete this section before > publishing to a package manager.

<!-- Start Summary [summary] -->
## Summary

Compose Manowar: Agent, workflow, workspace, connector, and MCP execution contracts.

Canonical contract for Compose manowar loops: agents, workflows, workspace
indexing, and MCP/onchain connector execution.
<!-- End Summary [summary] -->

<!-- Start Table of Contents [toc] -->
## Table of Contents
<!-- $toc-max-depth=2 -->
* [openapi](#openapi)
  * [SDK Installation](#sdk-installation)
  * [Requirements](#requirements)
  * [SDK Example Usage](#sdk-example-usage)
  * [Authentication](#authentication)
  * [Available Resources and Operations](#available-resources-and-operations)
  * [Standalone functions](#standalone-functions)
  * [Retries](#retries)
  * [Error Handling](#error-handling)
  * [Server Selection](#server-selection)
  * [Custom HTTP Client](#custom-http-client)
  * [Debugging](#debugging)
* [Development](#development)
  * [Maturity](#maturity)
  * [Contributions](#contributions)

<!-- End Table of Contents [toc] -->

<!-- Start SDK Installation [installation] -->
## SDK Installation

> [!TIP]
> To finish publishing your SDK to npm and others you must [run your first generation action](https://www.speakeasy.com/docs/github-setup#step-by-step-guide).


The SDK can be installed with either [npm](https://www.npmjs.com/), [pnpm](https://pnpm.io/), [bun](https://bun.sh/) or [yarn](https://classic.yarnpkg.com/en/) package managers.

### NPM

```bash
npm add <UNSET>
```

### PNPM

```bash
pnpm add <UNSET>
```

### Bun

```bash
bun add <UNSET>
```

### Yarn

```bash
yarn add <UNSET>
```

> [!NOTE]
> This package is published as an ES Module (ESM) only. For applications using
> CommonJS, use `await import()` to import and use this package.
<!-- End SDK Installation [installation] -->

<!-- Start Requirements [requirements] -->
## Requirements

For supported JavaScript runtimes, please consult [RUNTIMES.md](RUNTIMES.md).
<!-- End Requirements [requirements] -->

<!-- Start SDK Example Usage [usage] -->
## SDK Example Usage

### Example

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

<!-- Start Authentication [security] -->
## Authentication

### Per-Client Security Schemes

This SDK supports the following security scheme globally:

| Name      | Type | Scheme      |
| --------- | ---- | ----------- |
| `keyAuth` | http | HTTP Bearer |

To authenticate with the API the `keyAuth` parameter must be set when initializing the SDK client instance. For example:
```typescript
import { SDK } from "openapi";

const sdk = new SDK({
  keyAuth: "<YOUR_BEARER_TOKEN_HERE>",
});

async function run() {
  const result = await sdk.agents.responsesCreate({
    walletAddress: "<value>",
    body: {
      "key": "<value>",
      "key1": "<value>",
    },
  });

  console.log(result);
}

run();

```

### Per-Operation Security Schemes

Some operations in this SDK require the security scheme to be specified at the request level. For example:
```typescript
import { SDK } from "openapi";

const sdk = new SDK();

async function run() {
  const result = await sdk.agents.streamCreate({}, {
    walletAddress: "<value>",
    body: {
      message: "<value>",
    },
  });

  console.log(result);
}

run();

```
<!-- End Authentication [security] -->

<!-- Start Available Resources and Operations [operations] -->
## Available Resources and Operations

<details open>
<summary>Available methods</summary>

### [Agents](docs/sdks/agents/README.md)

* [streamCreate](docs/sdks/agents/README.md#streamcreate)
* [responsesCreate](docs/sdks/agents/README.md#responsescreate)
* [runsStateGet](docs/sdks/agents/README.md#runsstateget)
* [approvalDecide](docs/sdks/agents/README.md#approvaldecide)
* [runStop](docs/sdks/agents/README.md#runstop)

### [Connectors](docs/sdks/connectors/README.md)

* [catalogGet](docs/sdks/connectors/README.md#catalogget)
* [onchainList](docs/sdks/connectors/README.md#onchainlist)
* [onchainGet](docs/sdks/connectors/README.md#onchainget)
* [onchainActionGet](docs/sdks/connectors/README.md#onchainactionget)
* [onchainActionExecute](docs/sdks/connectors/README.md#onchainactionexecute)
* [mcpList](docs/sdks/connectors/README.md#mcplist)
* [mcpSearch](docs/sdks/connectors/README.md#mcpsearch)
* [mcpCategoriesList](docs/sdks/connectors/README.md#mcpcategorieslist)
* [mcpTagsList](docs/sdks/connectors/README.md#mcptagslist)
* [mcpMetaGet](docs/sdks/connectors/README.md#mcpmetaget)
* [mcpGet](docs/sdks/connectors/README.md#mcpget)
* [mcpActionsList](docs/sdks/connectors/README.md#mcpactionslist)
* [mcpSpawnGet](docs/sdks/connectors/README.md#mcpspawnget)
* [mcpActionExecute](docs/sdks/connectors/README.md#mcpactionexecute)
* [mcpInspect](docs/sdks/connectors/README.md#mcpinspect)
* [accountsCatalogGet](docs/sdks/connectors/README.md#accountscatalogget)
* [accountsToolkitsList](docs/sdks/connectors/README.md#accountstoolkitslist)
* [accountsToolkitActionsList](docs/sdks/connectors/README.md#accountstoolkitactionslist)
* [accountsList](docs/sdks/connectors/README.md#accountslist)
* [accountsDisconnect](docs/sdks/connectors/README.md#accountsdisconnect)
* [accountsStatusGet](docs/sdks/connectors/README.md#accountsstatusget)
* [accountsConnect](docs/sdks/connectors/README.md#accountsconnect)
* [accountsGrant](docs/sdks/connectors/README.md#accountsgrant)
* [accountsRevoke](docs/sdks/connectors/README.md#accountsrevoke)
* [accountsExecute](docs/sdks/connectors/README.md#accountsexecute)

### [Workflows](docs/sdks/workflows/README.md)

* [execute](docs/sdks/workflows/README.md#execute)
* [streamCreate](docs/sdks/workflows/README.md#streamcreate)
* [stop](docs/sdks/workflows/README.md#stop)
* [runsStateGet](docs/sdks/workflows/README.md#runsstateget)
* [runsApprovalSignal](docs/sdks/workflows/README.md#runsapprovalsignal)
* [runAlias](docs/sdks/workflows/README.md#runalias)

### [Workspace](docs/sdks/workspace/README.md)

* [index](docs/sdks/workspace/README.md#index)
* [search](docs/sdks/workspace/README.md#search)

</details>
<!-- End Available Resources and Operations [operations] -->

<!-- Start Standalone functions [standalone-funcs] -->
## Standalone functions

All the methods listed above are available as standalone functions. These
functions are ideal for use in applications running in the browser, serverless
runtimes or other environments where application bundle size is a primary
concern. When using a bundler to build your application, all unused
functionality will be either excluded from the final bundle or tree-shaken away.

To read more about standalone functions, check [FUNCTIONS.md](./FUNCTIONS.md).

<details>

<summary>Available standalone functions</summary>

- [`agentsApprovalDecide`](docs/sdks/agents/README.md#approvaldecide)
- [`agentsResponsesCreate`](docs/sdks/agents/README.md#responsescreate)
- [`agentsRunsStateGet`](docs/sdks/agents/README.md#runsstateget)
- [`agentsRunStop`](docs/sdks/agents/README.md#runstop)
- [`agentsStreamCreate`](docs/sdks/agents/README.md#streamcreate)
- [`connectorsAccountsCatalogGet`](docs/sdks/connectors/README.md#accountscatalogget)
- [`connectorsAccountsConnect`](docs/sdks/connectors/README.md#accountsconnect)
- [`connectorsAccountsDisconnect`](docs/sdks/connectors/README.md#accountsdisconnect)
- [`connectorsAccountsExecute`](docs/sdks/connectors/README.md#accountsexecute)
- [`connectorsAccountsGrant`](docs/sdks/connectors/README.md#accountsgrant)
- [`connectorsAccountsList`](docs/sdks/connectors/README.md#accountslist)
- [`connectorsAccountsRevoke`](docs/sdks/connectors/README.md#accountsrevoke)
- [`connectorsAccountsStatusGet`](docs/sdks/connectors/README.md#accountsstatusget)
- [`connectorsAccountsToolkitActionsList`](docs/sdks/connectors/README.md#accountstoolkitactionslist)
- [`connectorsAccountsToolkitsList`](docs/sdks/connectors/README.md#accountstoolkitslist)
- [`connectorsCatalogGet`](docs/sdks/connectors/README.md#catalogget)
- [`connectorsMcpActionExecute`](docs/sdks/connectors/README.md#mcpactionexecute)
- [`connectorsMcpActionsList`](docs/sdks/connectors/README.md#mcpactionslist)
- [`connectorsMcpCategoriesList`](docs/sdks/connectors/README.md#mcpcategorieslist)
- [`connectorsMcpGet`](docs/sdks/connectors/README.md#mcpget)
- [`connectorsMcpInspect`](docs/sdks/connectors/README.md#mcpinspect)
- [`connectorsMcpList`](docs/sdks/connectors/README.md#mcplist)
- [`connectorsMcpMetaGet`](docs/sdks/connectors/README.md#mcpmetaget)
- [`connectorsMcpSearch`](docs/sdks/connectors/README.md#mcpsearch)
- [`connectorsMcpSpawnGet`](docs/sdks/connectors/README.md#mcpspawnget)
- [`connectorsMcpTagsList`](docs/sdks/connectors/README.md#mcptagslist)
- [`connectorsOnchainActionExecute`](docs/sdks/connectors/README.md#onchainactionexecute)
- [`connectorsOnchainActionGet`](docs/sdks/connectors/README.md#onchainactionget)
- [`connectorsOnchainGet`](docs/sdks/connectors/README.md#onchainget)
- [`connectorsOnchainList`](docs/sdks/connectors/README.md#onchainlist)
- [`workflowsExecute`](docs/sdks/workflows/README.md#execute)
- [`workflowsRunAlias`](docs/sdks/workflows/README.md#runalias)
- [`workflowsRunsApprovalSignal`](docs/sdks/workflows/README.md#runsapprovalsignal)
- [`workflowsRunsStateGet`](docs/sdks/workflows/README.md#runsstateget)
- [`workflowsStop`](docs/sdks/workflows/README.md#stop)
- [`workflowsStreamCreate`](docs/sdks/workflows/README.md#streamcreate)
- [`workspaceIndex`](docs/sdks/workspace/README.md#index)
- [`workspaceSearch`](docs/sdks/workspace/README.md#search)

</details>
<!-- End Standalone functions [standalone-funcs] -->

<!-- Start Retries [retries] -->
## Retries

Some of the endpoints in this SDK support retries.  If you use the SDK without any configuration, it will fall back to the default retry strategy provided by the API.  However, the default retry strategy can be overridden on a per-operation basis, or across the entire SDK.

To change the default retry strategy for a single API call, simply provide a retryConfig object to the call:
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
  }, {
    retries: {
      strategy: "backoff",
      backoff: {
        initialInterval: 1,
        maxInterval: 50,
        exponent: 1.1,
        maxElapsedTime: 100,
      },
      retryConnectionErrors: false,
    },
  });

  console.log(result);
}

run();

```

If you'd like to override the default retry strategy for all operations that support retries, you can provide a retryConfig at SDK initialization:
```typescript
import { SDK } from "openapi";

const sdk = new SDK({
  retryConfig: {
    strategy: "backoff",
    backoff: {
      initialInterval: 1,
      maxInterval: 50,
      exponent: 1.1,
      maxElapsedTime: 100,
    },
    retryConnectionErrors: false,
  },
});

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
<!-- End Retries [retries] -->

<!-- Start Error Handling [errors] -->
## Error Handling

[`SDKError`](./src/models/errors/sdk-error.ts) is the base class for all HTTP error responses. It has the following properties:

| Property            | Type       | Description                                                                             |
| ------------------- | ---------- | --------------------------------------------------------------------------------------- |
| `error.message`     | `string`   | Error message                                                                           |
| `error.statusCode`  | `number`   | HTTP response status code eg `404`                                                      |
| `error.headers`     | `Headers`  | HTTP response headers                                                                   |
| `error.body`        | `string`   | HTTP body. Can be empty string if no body is returned.                                  |
| `error.rawResponse` | `Response` | Raw HTTP response                                                                       |
| `error.data$`       |            | Optional. Some errors may contain structured data. [See Error Classes](#error-classes). |

### Example
```typescript
import { SDK } from "openapi";
import * as errors from "openapi/models/errors";

const sdk = new SDK();

async function run() {
  try {
    const result = await sdk.agents.streamCreate({
      keyAuth: "<YOUR_BEARER_TOKEN_HERE>",
    }, {
      walletAddress: "<value>",
      body: {
        message: "<value>",
      },
    });

    console.log(result);
  } catch (error) {
    // The base class for HTTP error responses
    if (error instanceof errors.SDKError) {
      console.log(error.message);
      console.log(error.statusCode);
      console.log(error.body);
      console.log(error.headers);

      // Depending on the method different errors may be thrown
      if (error instanceof errors.PaymentRequiredError) {
        console.log(error.data$.x402Version); // number
        console.log(error.data$.error); // string
        console.log(error.data$.resource); // models.Resource
        console.log(error.data$.accepts); // PaymentRequirements[]
        console.log(error.data$.extensions); // { [k: string]: any }
      }
    }
  }
}

run();

```

### Error Classes
**Primary error:**
* [`SDKError`](./src/models/errors/sdk-error.ts): The base class for HTTP error responses.

<details><summary>Less common errors (8)</summary>

<br />

**Network errors:**
* [`ConnectionError`](./src/models/errors/http-client-errors.ts): HTTP client was unable to make a request to a server.
* [`RequestTimeoutError`](./src/models/errors/http-client-errors.ts): HTTP request timed out due to an AbortSignal signal.
* [`RequestAbortedError`](./src/models/errors/http-client-errors.ts): HTTP request was aborted by the client.
* [`InvalidRequestError`](./src/models/errors/http-client-errors.ts): Any input used to create a request is invalid.
* [`UnexpectedClientError`](./src/models/errors/http-client-errors.ts): Unrecognised or unexpected error.


**Inherit from [`SDKError`](./src/models/errors/sdk-error.ts)**:
* [`ErrorResponse`](./src/models/errors/error-response.ts): Runtime error response. Status code `404`. Applicable to 6 of 38 methods.*
* [`PaymentRequiredError`](./src/models/errors/payment-required-error.ts): x402 payment challenge. Status code `402`. Applicable to 1 of 38 methods.*
* [`ResponseValidationError`](./src/models/errors/response-validation-error.ts): Type mismatch between the data returned from the server and the structure expected by the SDK. See `error.rawValue` for the raw value and `error.pretty()` for a nicely formatted multi-line string.

</details>

\* Check [the method documentation](#available-resources-and-operations) to see if the error is applicable.
<!-- End Error Handling [errors] -->

<!-- Start Server Selection [server] -->
## Server Selection

### Select Server by Name

You can override the default server globally by passing a server name to the `server: keyof typeof ServerList` optional parameter when initializing the SDK client instance. The selected server will then be used as the default on the operations that use it. This table lists the names associated with the available servers:

| Name          | Server                              | Description                                                                   |
| ------------- | ----------------------------------- | ----------------------------------------------------------------------------- |
| `compose-api` | `https://runtime.compose.market`    | Production Runtime service for public agent and workflow execution endpoints  |
| `connectors`  | `https://connectors.compose.market` | Production Connectors Worker endpoint (`/`, `/mcps`, `/accounts`, `/onchain`) |
| `local`       | `http://127.0.0.1:8787`             | Local manowar development endpoint                                            |

#### Example

```typescript
import { SDK } from "openapi";

const sdk = new SDK({
  server: "compose-api",
  keyAuth: "<YOUR_BEARER_TOKEN_HERE>",
});

async function run() {
  const result = await sdk.workspace.index({
    body: {
      agentWallet: "<value>",
      documents: [
        {
          "key": "<value>",
          "key1": "<value>",
          "key2": "<value>",
        },
        {},
        {
          "key": "<value>",
        },
      ],
    },
  });

  console.log(result);
}

run();

```

### Override Server URL Per-Client

The default server can also be overridden globally by passing a URL to the `serverURL: string` optional parameter when initializing the SDK client instance. For example:
```typescript
import { SDK } from "openapi";

const sdk = new SDK({
  serverURL: "https://runtime.compose.market",
  keyAuth: "<YOUR_BEARER_TOKEN_HERE>",
});

async function run() {
  const result = await sdk.workspace.index({
    body: {
      agentWallet: "<value>",
      documents: [
        {
          "key": "<value>",
          "key1": "<value>",
          "key2": "<value>",
        },
        {},
        {
          "key": "<value>",
        },
      ],
    },
  });

  console.log(result);
}

run();

```

### Override Server URL Per-Operation

The server URL can also be overridden on a per-operation basis, provided a server list was specified for the operation. For example:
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
  }, {
    serverURL: "https://runtime.compose.market",
  });

  console.log(result);
}

run();

```
<!-- End Server Selection [server] -->

<!-- Start Custom HTTP Client [http-client] -->
## Custom HTTP Client

The TypeScript SDK makes API calls using an `HTTPClient` that wraps the native
[Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API). This
client is a thin wrapper around `fetch` and provides the ability to attach hooks
around the request lifecycle that can be used to modify the request or handle
errors and response.

The `HTTPClient` constructor takes an optional `fetcher` argument that can be
used to integrate a third-party HTTP client or when writing tests to mock out
the HTTP client and feed in fixtures.

The following example shows how to:
- route requests through a proxy server using [undici](https://www.npmjs.com/package/undici)'s ProxyAgent
- use the `"beforeRequest"` hook to add a custom header and a timeout to requests
- use the `"requestError"` hook to log errors

```typescript
import { SDK } from "openapi";
import { ProxyAgent } from "undici";
import { HTTPClient } from "openapi/lib/http";

const dispatcher = new ProxyAgent("http://proxy.example.com:8080");

const httpClient = new HTTPClient({
  // 'fetcher' takes a function that has the same signature as native 'fetch'.
  fetcher: (input, init) =>
    // 'dispatcher' is specific to undici and not part of the standard Fetch API.
    fetch(input, { ...init, dispatcher } as RequestInit),
});

httpClient.addHook("beforeRequest", (request) => {
  const nextRequest = new Request(request, {
    signal: request.signal || AbortSignal.timeout(5000)
  });

  nextRequest.headers.set("x-custom-header", "custom value");

  return nextRequest;
});

httpClient.addHook("requestError", (error, request) => {
  console.group("Request Error");
  console.log("Reason:", `${error}`);
  console.log("Endpoint:", `${request.method} ${request.url}`);
  console.groupEnd();
});

const sdk = new SDK({ httpClient: httpClient });
```
<!-- End Custom HTTP Client [http-client] -->

<!-- Start Debugging [debug] -->
## Debugging

You can setup your SDK to emit debug logs for SDK requests and responses.

You can pass a logger that matches `console`'s interface as an SDK option.

> [!WARNING]
> Beware that debug logging will reveal secrets, like API tokens in headers, in log messages printed to a console or files. It's recommended to use this feature only during local development and not in production.

```typescript
import { SDK } from "openapi";

const sdk = new SDK({ debugLogger: console });
```
<!-- End Debugging [debug] -->

<!-- Placeholder for Future Speakeasy SDK Sections -->

# Development

## Maturity

This SDK is in beta, and there may be breaking changes between versions without a major version update. Therefore, we recommend pinning usage
to a specific package version. This way, you can install the same version each time without breaking changes unless you are intentionally
looking for the latest version.

## Contributions

While we value open-source contributions to this SDK, this library is generated programmatically. Any manual changes added to internal files will be overwritten on the next generation. 
We look forward to hearing your feedback. Feel free to open a PR or an issue with a proof of concept and we'll do our best to include it in a future release. 

### SDK Created by [Speakeasy](https://www.speakeasy.com/?utm_source=openapi&utm_campaign=typescript)
