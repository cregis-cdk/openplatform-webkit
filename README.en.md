<p align="center">English | <a href="./README.md">简体中文</a></p>

# Cregis OpenPlatform WebKit SDK

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/cregis-cdk/.github/main/assets/logo-horizontal-white.svg">
    <img src="https://raw.githubusercontent.com/cregis-cdk/.github/main/assets/logo-horizontal.svg" width="320" alt="Cregis CDK">
  </picture>
</p>

<p align="center">
  <a href="https://cregis-cdk.github.io">Official Website</a> ·
  <a href="https://github.com/cregis-cdk">GitHub Organization</a> ·
  <a href="https://github.com/cregis-cdk/openplatform-webkit">WebKit SDK</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License: MIT">
  <img src="https://img.shields.io/badge/browser-ES2020%2B-blue.svg" alt="Browser: ES2020+">
  <img src="https://img.shields.io/badge/npm-%40cregis--cdk%2Fopenplatform--webkit-cb3837.svg" alt="npm: @cregis-cdk/openplatform-webkit">
</p>

**Current version: 1.1.0**

## Introduction

`@cregis-cdk/openplatform-webkit` is the browser-side SDK for the Cregis Custody OpenPlatform. It embeds the Custody authorization page into third-party web applications (iframe modal, new tab, or standalone window), receives authorization results via `postMessage`, and ultimately returns **`authorizationId`** (the authorization record ID, i.e. the `authorizationId` used by business APIs) to the frontend.

**Feature highlights**

- Three opening modes: `popup` (default, iframe modal), `tab` (new tab), `window` (standalone window)
- Event-driven: `onReady` / `onAuthorizationStarted` / `onAuthorizationComplete` / `onAuthorizationError` / `onAuthorizationCancelled`, plus `onEvent` to receive all events
- Message security: each SDK instance generates a unique UUID; the authorization URL is automatically appended with `sdkUuid`; messages whose UUID does not match are discarded; message origins can be restricted via `allowedOrigins`
- Never touches `appSecret`: the authorization URL is obtained by your backend calling OpenPlatform APIs; the frontend only consumes the returned `authorizeUrl`
- Returns only `authorizationId`, not `oauthToken` or `state`; `authorizationId` is generated internally by Custody calling the gateway `oauth/verify`, and developers **do not need to and must not** call `oauth/verify` themselves
- Built-in TypeScript types; additionally exports `TransferTaskDetailDialog` / `openTransferTaskDetailDialog` for displaying transfer approval task details (optionally signing via SealX)

## Access Modes & Vault Environment

The OpenPlatform supports three access modes. **The vault operating environment (TEE) is determined by the creation method and the authorizing entity**:

| Access mode | Identity relationship | Authorization and calls | Who determines the vault environment |
| --- | --- | --- | --- |
| 1. Target enterprise authorizes developer to act on its behalf | The developer has no Custody enterprise identity; the target enterprise does | The target enterprise completes authorization on the authorization page; the developer uses `authorizationId` to create treasury units, initiate withdrawals, etc. on behalf of the target enterprise | The target enterprise (its enterprise environment in Custody) |
| 2. Developer's own enterprise creates treasury units for target customers to use | The developer has a Custody enterprise identity; the target customer does not need one | The developer's enterprise authorizes its own app, then creates treasury units directly for the target customer to use | The developer's enterprise (DEDICATED enterprises use an independent TEE) |
| 3. Developer's own enterprise creates enterprises on behalf of target customers | The developer has a Custody enterprise identity; the customer enterprise is created by the platform on their behalf | The host enterprise (the developer's own enterprise) completes authorization first, then calls `registerMerchant` to create the customer enterprise, vault, and project on its behalf | The host enterprise's authorization determines the sharing scope (see below) |

**Vault operating environment (TEE) notes**

- Enterprises created **directly through the Custody platform** are **DEDICATED enterprises** and have an independent TEE environment.
- Enterprises created through the **third-party platform API** (`merchant/register`) are all of the **SHARED shared TEE type**, with two sharing modes:
  - **Public security domain**: when no independent DEDICATED enterprise provides a TEE environment, the enterprise shares the platform's public TEE security environment.
  - **Private security domain**: when the business service provider (developer) has registered a DEDICATED enterprise in Custody, the enterprises it creates on behalf of merchants share that independent TEE (private security domain).
- In mode 3, the environment of hosted enterprises is determined automatically by the host enterprise authorization — no environment parameters are needed.
- This SDK handles the authorization page: `sdk.openAuthorization(authorizeUrl)` returns `authorizationId` (common to all three modes); for mode 3, enterprise creation on behalf is done server-side via the server SDK calling `registerMerchant`.

---

## Table of Contents

- [Introduction](#introduction)
- [Access Modes & Vault Environment](#access-modes--vault-environment)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Messages & Lifecycle](#messages--lifecycle)
- [API Reference](#api-reference)
  - [CregisCdkWebKit](#cregiswebsdk)
  - [Exports](#exports)
  - [Data Types](#data-types)
  - [TransferTaskDetailDialog](#transfertaskdetaildialog)
- [Security Mechanisms](#security-mechanisms)
- [FAQ](#faq)
- [Environment Endpoints](#environment-endpoints)
- [Related Links](#related-links)
- [License](#license)

## Requirements

- A modern browser (must support `postMessage`, `iframe`, `Promise`; build target is ES2020)
- No Node.js runtime required; can be imported directly into the browser; if using TypeScript, `typescript >= 5` is recommended
- The authorization page must allow embedding:
  - `popup` mode uses an iframe, so the authorization page's domain must allow embedding (`X-Frame-Options` / CSP `frame-ancestors`, etc. are guaranteed by the platform side)
  - `tab` / `window` modes rely on the authorization page returning results via `postMessage`; the browser must allow popup windows
- Your backend needs to expose an endpoint that passes the `authorizeUrl` returned by OpenPlatform `oauth/authorizeUrl` through to the frontend (`appId` / `appSecret` are used only on the backend)

## Installation

```bash
npm install @cregis-cdk/openplatform-webkit
```

```bash
# You can also use pnpm / yarn
pnpm add @cregis-cdk/openplatform-webkit
yarn add @cregis-cdk/openplatform-webkit
```

## Quick Start

Full flow: **backend fetches `authorizeUrl` → frontend calls the SDK to open the authorization page → receive `authorizationId` and hand it to the backend to save**.

### 1. Backend: obtain `authorizeUrl`

Use the Node.js SDK on the backend (or call `POST /api/thirdparty/oauth/authorizeUrl` directly):

```typescript
import { CregisSDK } from '@cregis-cdk/openplatform-node';

const client = new CregisSDK({
  baseUrl: 'https://custody-sit.cregis.ae/openplatform', // Replace according to the actual environment
  appId: process.env.APP_ID!,
  appSecret: process.env.APP_SECRET!,
});

// Note: in the current implementation, omit permissions; a non-empty array causes authorization page initialization to fail
const { authorizeUrl } = await client.getAuthorizationUrl({
  state: 'random-state-string',
  callback: 'https://your-app.com/oauth/callback',
});

// Return authorizeUrl to the frontend via your own backend endpoint
// res.json({ authorizeUrl });
```

### 2. Frontend: initialize the SDK and open authorization

The frontend only needs the `authorizeUrl` returned by the backend; **do not** hardcode the domain of `authorizeUrl`, and **do not** store `appSecret` on the frontend.

```typescript
import { CregisCdkWebKit } from '@cregis-cdk/openplatform-webkit';

const sdk = new CregisCdkWebKit({
  container: '#auth-container',
  mode: 'popup', // 'popup' | 'tab' | 'window', default 'popup'
  // Origin of the authorization page; must be configured in production; when not configured, the SDK accepts messages from any origin
  allowedOrigins: ['https://custody-sit.cregis.ae'],
  // Authorization page language (follows host system language, zh / en); if omitted, the authorization page detects it itself
  language: navigator.language,

  onReady: ({ uuid }) => {
    console.log('Authorization page ready, SDK UUID:', uuid);
  },

  onAuthorizationStarted: () => {
    console.log('User started authorization');
  },

  onAuthorizationComplete: ({ authorizationId }) => {
    console.log('Authorization succeeded, authorizationId:', authorizationId);
  },

  onAuthorizationError: ({ code, message }) => {
    console.error('Authorization failed:', code, message);
  },

  onAuthorizationCancelled: () => {
    console.log('User cancelled authorization');
  },
});

// Fetch authorizeUrl from your own backend
async function fetchAuthorizeUrlFromBackend(): Promise<string> {
  const response = await fetch('/api/oauth/authorize-url', { method: 'POST' });
  const data = await response.json();
  return data.authorizeUrl;
}

async function handleAuthorize() {
  const authorizeUrl = await fetchAuthorizeUrlFromBackend();

  // openAuthorization accepts only an authorizeUrl string (the full address returned by the backend)
  const result = await sdk.openAuthorization(authorizeUrl);

  if (result.status === 'success' && result.authorizationId) {
    // Hand authorizationId to your backend to save; use it as authorizationId in subsequent business APIs
    await fetch('/api/oauth/bind', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authorizationId: result.authorizationId }),
    });
  } else if (result.status === 'cancelled') {
    console.log('User cancelled authorization');
  } else {
    console.error('Authorization failed:', result.error);
  }
}
```

> The authorization record for `authorizationId` has already been written by Custody; your backend can simply save it and use it as `basic.authorizationId` in subsequent requests; **do not** call `/api/thirdparty/oauth/verify` again.

## Configuration

### SDKConfig

```typescript
interface SDKConfig {
  container: HTMLElement | string;
  gateway?: string;
  debug?: boolean;
  mode?: 'tab' | 'window' | 'popup';
  modalStyles?: {
    overlay?: string;
    modal?: string;
    closeButton?: string;
  };
  allowedOrigins?: string[];
  language?: string;
  onReady?: (data: { uuid: string }) => void;
  onAuthorizationStarted?: () => void;
  onAuthorizationComplete?: (data: { authorizationId: string }) => void;
  onAuthorizationError?: (error: { code: string; message: string }) => void;
  onAuthorizationCancelled?: () => void;
  onEvent?: (event: SDKEvent) => void;
}
```

| Parameter | Type | Required | Description |
|------|------|------|------|
| `container` | `HTMLElement \| string` | Yes | DOM container. Validated as required at construction; if missing, `INVALID_CONTAINER` is thrown; in `popup` mode the modal is actually mounted on `document.body` |
| `gateway` | `string` | No | Reserved field, unused in the current version. The authorization URL always uses the `authorizeUrl` returned by the backend |
| `debug` | `boolean` | No | Debug mode; outputs message send/receive and origin validation logs; default `false` |
| `mode` | `'popup' \| 'tab' \| 'window'` | No | Opening mode; default `'popup'` |
| `modalStyles` | `{ overlay?: string; modal?: string; closeButton?: string }` | No | Custom CSS text for the modal (applied as `style.cssText`) |
| `allowedOrigins` | `string[]` | No | `postMessage` origin allowlist (origins such as `https://custody.cregis.ae`). When not configured, any origin is accepted; this exists only for backward compatibility, and **must be configured in production** |
| `language` | `string` | No | Authorization page language; usually pass the developer-side system language (`zh` / `en`; tags like `zh-CN`, `en-US` are normalized to `zh` / `en`). When opening the authorization page, the SDK writes `language=zh\|en` into the URL (overriding any existing value), and the authorization page makes API requests in that language so error messages match the page language. If omitted, it follows the language written into `authorizeUrl` by the gateway (`oauth/authorizeUrl` adds `language=zh|en` based on the request language); if the URL has none either, the authorization page detects it from local storage / browser language |
| `onReady` | `(data: { uuid: string }) => void` | No | Authorization page finished initialization and established communication |
| `onAuthorizationStarted` | `() => void` | No | User started authorization (received the `authorization_started` message) |
| `onAuthorizationComplete` | `(data: { authorizationId: string }) => void` | No | Authorization succeeded, returns `authorizationId` |
| `onAuthorizationError` | `(error: { code: string; message: string }) => void` | No | Authorization failed |
| `onAuthorizationCancelled` | `() => void` | No | User cancelled (received the authorization page's `close` message) |
| `onEvent` | `(event: SDKEvent) => void` | No | Receives all events; event structure is described in [Data Types](#data-types) |

> The old documentation's `appId` / `authUrl` / `appToken` / `appName` / `appLogoUrl` are no longer part of `SDKConfig`; the parameters needed for the authorization URL are carried by the `authorizeUrl` returned by the backend.

## Messages & Lifecycle

### Authorization Flow

1. The backend calls the OpenPlatform API to obtain `authorizeUrl` (containing `appId`, `appToken`, and other parameters) and returns it to the frontend
2. The frontend calls `sdk.openAuthorization(authorizeUrl)`; the SDK automatically appends `sdkUuid=<instance UUID>` to the URL (and writes `language=zh|en` when `language` is configured)
3. After loading, the authorization page communicates with the SDK via `postMessage` (`ready` → `authorization_started` → `authorization_succeed` / `authorization_failed` / `close`)
4. The SDK closes the modal (`popup` mode) and resolves an `AuthorizationResult`

Opening modes:

| `mode` | Behavior | Dependency |
|--------|----------|------------|
| `popup` (default) | Creates an overlay on `document.body` and embeds the authorization page via iframe; clicking the close button at the top-right of the overlay ends with `{ status: 'error', error: { code: 'AUTHORIZATION_FAILED', message: 'User cancelled authorization' } }` | iframe must be embeddable |
| `tab` | `window.open(url, '_blank')` opens the authorization page in a new tab and listens for `message` events | Authorization page can `postMessage` back (requires an opener) |
| `window` | `window.open(url, 'auth', 'width=600,height=700')` opens a standalone window; if the window is blocked, directly returns `authorization_failed` | Popups allowed, authorization page can `postMessage` back |

> `tab` / `window` modes rely on the authorization page sending `postMessage` to `window.opener` or the parent window; if users open it directly in a new tab (no opener), the authorization page cannot send results back — use the backend `callback` instead. About 10 seconds after authorization completes, the authorization page closes automatically and sends `close`.

### Events & Callbacks

| `type` of authorization page `postMessage` | `data` | SDK callback | `openAuthorization` result |
|---------|--------|----------|--------------------------|
| `ready` | none | `onReady({ uuid })` | — |
| `authorization_started` | none | `onAuthorizationStarted()` | — |
| `authorization_succeed` | `{ authorizationId }` | `onAuthorizationComplete({ authorizationId })` | `{ status: 'success', authorizationId }` |
| `authorization_failed` | `{ code, message }` | `onAuthorizationError({ code, message })` | `{ status: 'error', error }` |
| `close` | none | `onAuthorizationCancelled()` | `{ status: 'cancelled' }` |

Notes:

- `authorizationId` comes from the `authorizationId` field in the message; the SDK only maps the field and does not call any API itself.
- All messages must carry a `uuid` matching the instance (its value equals `sdk.getUUID()`); messages that do not match are discarded.
- `onEvent` receives SDK internal events `{ type, data?, error?, timestamp }`, e.g. `ready` emitted at construction and `authorization_started` emitted when `openAuthorization` is called.
- `openAuthorization` has a default 30-second timeout; on timeout it resolves `{ status: 'error', error: { code: 'TIMEOUT', message: 'Authorization timed out' } }` and emits `authorization_failed` via `onEvent` (the `onAuthorizationError` callback is not invoked in this case).
- The top-right close button (only in `popup` mode) takes the `authorization_failed` branch and returns `status: 'error'`, not `cancelled`; only when the authorization page actively sends a `close` message do you get `cancelled`.

### postMessage Security

- **UUID validation**: each `CregisCdkWebKit` instance generates a unique UUID and passes it to the authorization page via the `sdkUuid` query parameter; the SDK processes only messages where `data.uuid === instance UUID`
- **Origin validation**: after configuring `allowedOrigins` (or calling `setAllowedOrigins`), only messages from allowlisted origins are accepted; when not configured, any origin is accepted (backward compatibility; must be configured in production)
- **Window validation**: in `window` mode, additionally validates `event.source === the opened window`
- **No secret exposure**: `appSecret` exists only on your backend; the Web SDK does not participate in request signing

## API Reference

### CregisCdkWebKit

#### Constructor

```typescript
new CregisCdkWebKit(config: SDKConfig)
```

Generates the instance UUID at initialization and throws `SDKError` (`code: 'INVALID_CONTAINER'`) when `container` is missing.

#### Methods

| Method | Description |
|------|------|
| `openAuthorization(authorizeUrl: string, options?: OpenAuthorizationOptions): Promise<AuthorizationResult>` | Opens the authorization page and waits for the result. **Accepts only the complete authorization URL string returned by the backend**; `options.language` can override `SDKConfig.language` for a single call |
| `getUUID(): string` | Gets the SDK instance UUID (the value used for message validation and `sdkUuid`) |
| `closeModal(): void` | Closes the `popup` mode overlay and iframe, and removes message listeners |
| `destroy(): void` | Destroys the instance: ends all pending authorizations (resolving to a `NOT_INITIALIZED` error) and cleans up listeners and resources |
| `setToken(token: TokenInfo): void` | Saves the access token (`{ accessToken, expiresAt, tokenType }`) |
| `getToken(): TokenInfo \| null` | Gets the saved token |
| `isInitialized(): boolean` | Whether the instance is initialized |
| `getConfig(): SDKConfig \| null` | Gets the current configuration (`null` after destruction) |

> The object-argument form of `openAuthorization` (such as `{ oauthUrl, permissions, state }`) is not supported in the current implementation: the second parameter only supports `{ language }` (see `OpenAuthorizationOptions`). Please pass the `authorizeUrl` string directly.

#### Authorization Page Language

```typescript
// Set the authorization page language according to the host system language (zh / en)
const sdk = new CregisCdkWebKit({
  container: '#auth-container',
  language: navigator.language, // e.g. 'zh-CN' → 'zh', 'en-US' → 'en'
});

// It can also be overridden per call
await sdk.openAuthorization(authorizeUrl, { language: 'en' });
```

The SDK writes the normalized `language=zh|en` into the opened authorization page URL (replacing any existing `language` param); the authorization page uses it to send `Accept-Language` with its API requests, keeping error messages consistent with the page language. When not configured, `authorizeUrl` is left unchanged (it already contains the `language` written by `oauth/authorizeUrl` from the request language), and the authorization page follows the URL language.

### Exports

```typescript
import {
  CregisCdkWebKit,          // class (also the default export)
  SDKError,              // error class; the ErrorCodes constants are also exported
  ErrorCodes,
  setAllowedOrigins,     // setAllowedOrigins(origins: string[], uuid?: string): void
  getAllowedOrigins,     // getAllowedOrigins(uuid?: string): string[]
  sendToParent,          // sendToParent(data: unknown, targetOrigin?: string): void
  listenFromParent,      // listenFromParent(callback, options?): () => void
  TransferTaskDetailDialog,
  openTransferTaskDetailDialog,
} from '@cregis-cdk/openplatform-webkit';
```

| Export | Description |
|------|------|
| `ErrorCodes` | `INVALID_APP_ID` / `INVALID_CONTAINER` / `NOT_INITIALIZED` / `ALREADY_INITIALIZED` / `NETWORK_ERROR` / `AUTHORIZATION_FAILED` / `IFRAME_ERROR` / `TIMEOUT` |
| `setAllowedOrigins(origins, uuid?)` | Sets the message origin allowlist. When `uuid` is omitted, it applies as a global fallback; when `uuid` is provided, it applies only to that instance (`SDKConfig.allowedOrigins` internally sets it per instance) |
| `getAllowedOrigins(uuid?)` | Reads the allowlist: takes the instance configuration first, otherwise returns the global fallback |
| `sendToParent(data, targetOrigin?)` | Sends a message to the parent window; when not inside an iframe, only logs a warning |
| `listenFromParent(callback, options?)` | Listens for parent window messages and returns an unsubscribe function; `options.requiredOrigin` can specify the message origin (if `'*'` or omitted, no origin check) |

### Data Types

```typescript
type AuthorizationResult = {
  status: 'success' | 'error' | 'cancelled';
  authorizationId?: string; // when status === 'success', the authorizationId usable by business APIs
  error?: SDKError;     // when status === 'error', the error information
};

interface SDKError {
  code: string;
  message: string;
  details?: unknown;
}

interface SDKEvent {
  uuid?: string;
  type:
    | 'ready'
    | 'error'
    | 'close'
    | 'authorization_started'
    | 'authorization_succeed'
    | 'authorization_failed'
    | 'message_received';
  data?: unknown;
  error?: SDKError;
  timestamp?: number;
}

interface TokenInfo {
  accessToken: string;
  expiresAt: number;
  tokenType: string;
}
```

### TransferTaskDetailDialog

An embeddable transfer task detail dialog for displaying Cregis Custody approval task details in third-party applications; when the task is in `wait_for_sign` and `signParams` is provided, an action bar (Reject / Sign) is shown at the bottom, and clicking Sign completes signing via SealX and calls back with the result.

#### Import

```typescript
import {
  openTransferTaskDetailDialog,
  TransferTaskDetailDialog,
} from '@cregis-cdk/openplatform-webkit';
import type {
  TransferTaskDetailData,
  TransferTaskDetailDialogOptions,
  SignParams,
  SignResult,
} from '@cregis-cdk/openplatform-webkit';
```

#### Options `TransferTaskDetailDialogOptions`

| Parameter | Type | Required | Description |
|------|------|------|------|
| `title` | `string` | No | Dialog title; defaults to `'Review Task'` |
| `className` | `string` | No | Custom CSS class name appended to the dialog container |
| `onClose` | `() => void` | No | Callback when the dialog closes (including clicking the close button, clicking the overlay, pressing Esc) |
| `onSign` | `(result: SignResult) => void` | No | Signing success callback: `{ taskId, signature }` (`taskId` is taken verbatim from `data.taskId`; the `taskId` passed to SealX automatically strips the `#` prefix) |
| `onReject` | `(taskId: string) => void` | No | Callback when Reject is clicked (`taskId` is taken verbatim from `data.taskId`, e.g. `#TRX-8829`) |
| `onSignError` | `(error: Error) => void` | No | Signing failure callback (including when SealX returns an empty signature) |

#### Instance Methods

```typescript
const dialog = new TransferTaskDetailDialog(options); // options can be omitted
dialog.open(data);   // Open the dialog and render task details
dialog.close();      // Close the dialog and trigger onClose
dialog.destroy();    // Destroy the instance; calling open after destruction throws "Dialog has been destroyed"
```

Convenience function (recommended):

```typescript
const dialog = openTransferTaskDetailDialog(taskData, options = {});
```

#### Task Data `TransferTaskDetailData`

```typescript
interface TransferTaskDetailData {
  taskId: string;                                  // Task ID; may include '#' e.g. '#TRX-8829'
  status: 'pending' | 'approved' | 'rejected' | 'wait_for_sign';
  amount: string;                                  // Transfer amount
  coin: string;                                    // Coin/token, e.g. 'USDT'
  network: string;                                 // Network, e.g. 'Ethereum'
  contractAddress?: string;                        // Contract address (for token scenarios)
  from: TransferParty;                             // Payer (single)
  to: TransferParty | TransferParty[];             // Payee(s); an array with length > 1 switches to the multi-recipient view
  proposal?: string;                               // Memo/description
  meta: { unit: string; createdAt: string; expiresIn: string };
  approvalFlow: ApprovalStep[];
  signParams?: SignParams;                         // When provided with status 'wait_for_sign', shows the action bar
}

interface TransferParty {
  name: string;
  address: string;
  alias?: string;
  id?: string;
  type?: 'account' | 'external';
  avatarLetter?: string;
  travelRule?: TravelRuleItem;
}

interface TravelRuleItem {
  name: string;
  country: string;
  verified: boolean;
  vasp?: string;
}

interface ApprovalStep {
  name: string;
  status: 'completed' | 'current' | 'pending';
  actor?: string;
  actorAvatar?: string;
  timestamp?: string;
  note?: string;
}

interface SignParams {
  signContent: string;              // EIP-712 signContent JSON string (the component calls JSON.parse)
  taskType: string;                 // Task type, e.g. 'orders'
  command: string;                  // Sign command, e.g. 'transfer'
  validUntilTime: string;           // Expiration timestamp string
  signContentKeyMapping?: string;   // Field name mapping JSON string (used as layout.keysMapStr)
}

interface SignResult {
  taskId: string;
  signature: string;
}
```

- Status labels are built into the component: `pending` → Pending, `wait_for_sign` → Wait for Sign, `approved` → Approved, `rejected` → Rejected (`StatusConfig` / `getStatusDisplay` are not exported).
- The multi-recipient view additionally reads the runtime optional fields `txid`, `country`, `amount` on each recipient (these fields are not declared in the `TransferParty` type); the single-recipient view ignores them.
- The component injects its own styles (classes prefixed with `transfer-task-dialog-*`, such as `.transfer-task-dialog-overlay`, `.transfer-task-dialog-container`, `.transfer-task-dialog-amount-value`), which can be overridden with your own CSS together with `className`.

#### Full Example (with Signing Flow)

```typescript
import {
  openTransferTaskDetailDialog,
  type TransferTaskDetailData,
} from '@cregis-cdk/openplatform-webkit';

// Data usually comes from your backend (e.g. mapping Node SDK listTasks / getTaskDetail results into the structure below)
const taskData: TransferTaskDetailData = {
  taskId: '#TRX-8829',
  status: 'wait_for_sign',
  amount: '50,000.00',
  coin: 'USDT',
  network: 'Ethereum',
  from: {
    name: 'Payment Account',
    address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
    type: 'account',
  },
  to: [
    {
      name: 'Creative Solutions Ltd',
      address: '0x89a4238f5e2bD89aB4c3f9aB8C9D7E6F5A4B3C2D',
      type: 'external',
    },
  ],
  proposal: 'Payment for Q3 marketing services',
  meta: {
    unit: 'Everypay',
    createdAt: 'Today, 10:30 AM',
    expiresIn: '23h 50m',
  },
  approvalFlow: [
    { name: 'Initiated', status: 'completed', actor: 'John Doe', timestamp: 'Today, 10:30 AM' },
    { name: 'Awaiting Approval', status: 'current', actor: 'You', note: 'Threshold: 2 of 3 admins' },
    { name: 'Execution', status: 'pending' },
  ],
  // The Reject / Sign action bar is shown only when status === 'wait_for_sign' and signParams is provided
  signParams: {
    signContent: JSON.stringify({ message: { taskId: 'TRX-8829', amount: '50000.00' } }),
    taskType: 'orders',
    command: 'transfer',
    validUntilTime: String(Date.now() + 86400000),
    signContentKeyMapping: JSON.stringify({ 'message.taskId': 'Task ID' }),
  },
};

const dialog = openTransferTaskDetailDialog(taskData, {
  title: 'Review Transfer Task',
  className: 'my-custom-dialog',
  onClose: () => console.log('Dialog closed'),
  onSign: async ({ taskId, signature }) => {
    // Submit the signature to the backend, which calls the Node SDK submitTask to complete approval
    await fetch('/api/task/sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId, signature }),
    });
  },
  onReject: async (taskId) => {
    await fetch('/api/task/reject', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId }),
    });
  },
  onSignError: (error) => console.error('Signing failed:', error.message),
});
```

Corresponding backend flow (Node.js SDK):

```typescript
import { CregisSDK } from '@cregis-cdk/openplatform-node';

const client = new CregisSDK({
  baseUrl: 'https://custody-sit.cregis.ae/openplatform',
  appId: process.env.APP_ID!,
  appSecret: process.env.APP_SECRET!,
});

// 1. Initiate a payout, which returns an approval task
const task = await client.createPayout(authorizationId, {
  unitId: 80,
  fromAccountId: 1001,
  payTo: [{ to: '0x89a4238f5e2bD89aB4c3f9aB8C9D7E6F5A4B3C2D', amount: 50000 }],
  coinId: 'CLCC',
  network: 'ethereum-sepolia',
  merchantType: 'NON_FINANCIAL_CORPORATE',
  operation: 'payout',
  orderId: 'ORDER-20261225-001', // Business order ID, corresponding to businessId in getTaskDetail
});

// 2. Query task details (returns WCCIPCmdAuditTask[]); map them into TransferTaskDetailData as needed for display
const tasks = await client.getTaskDetail(authorizationId, {
  businessId: 'ORDER-20261225-001',
  taskType: 'orders',
});

// 3. After the user signs in the popup, submit the signature to complete approval
await client.submitTask(authorizationId, task.taskId, {
  confirmed: true,
  signatures: { 'signer-address': ['<signature>'] },
});
```

## Security Mechanisms

1. **Instance UUID isolation**: each `CregisCdkWebKit` instance generates a unique UUID, appended to the authorization URL via the `sdkUuid` query parameter; the SDK accepts only `postMessage` messages where `data.uuid === instance UUID`, and silently ignores non-matching messages
2. **Origin allowlist**: configure the authorization page origin in `SDKConfig.allowedOrigins` (or call `setAllowedOrigins`); the SDK rejects messages from non-allowlisted origins. When not configured, any origin is accepted (backward-compatibility behavior), so it must be configured in production
3. **Window source validation**: in `window` mode, additionally validates `event.source === targetWindow`
4. **Lifecycle cleanup**: after authorization ends (success / failure / cancellation / timeout), `message` listeners are removed immediately and the modal is closed; `destroy()` cleans up all pending Promises, listeners, and resources
5. **No secrets on the frontend**: `appId` / `appSecret` are held by the backend and used to obtain `authorizeUrl`; the authorization URL is returned by the backend, and the SDK only appends `sdkUuid`
6. **Authorization record generated by Custody**: `authorizationId` is the authorization record ID generated internally by Custody calling the gateway `oauth/verify`; the Web SDK does not return `oauthToken` / `state`, and developers should not call `oauth/verify` themselves either

## FAQ

### Q: Authorization page does not display / is blank?

1. Confirm `authorizeUrl` comes from a backend endpoint and matches the current environment (do not mix local / SIT / production)
2. Confirm `container` is passed and the corresponding element exists (missing at construction throws `INVALID_CONTAINER`)
3. In `popup` mode, check whether the authorization page allows iframe embedding (`X-Frame-Options` / CSP `frame-ancestors`); in `tab` / `window` modes, check whether the browser blocks popups
4. Set `debug: true` to see message and origin validation logs in the console

### Q: How to obtain and use `authorizationId` after successful authorization?

The return value of `openAuthorization` (`result.authorizationId`) and the `authorizationId` in `onAuthorizationComplete({ authorizationId })` are exactly the `authorizationId` needed by business APIs. The authorization record has already been written internally by Custody; your backend can save it and use it in subsequent requests, **no need and no ability to** call `/api/thirdparty/oauth/verify`. Mixing `authorizationId` or `appSecret` across environments causes errors such as `40102`, `40301`, `400103`.

### Q: How to choose an opening mode?

- `popup` (default): iframe modal, centralized experience, suitable for most scenarios; the authorization page must allow embedding
- `tab`: new tab, suitable when the authorization page has more content and needs full page space; relies on authorization page `postMessage` return
- `window`: standalone window (600×700), behaves similarly to `tab`; popups must be allowed

### Q: Why is clicking the top-right close button of the modal a `error` result rather than `cancelled`?

In `popup` mode the close button ends authorization and returns `{ status: 'error', error: { code: 'AUTHORIZATION_FAILED', message: 'User cancelled authorization' } }`, and emits `authorization_failed` via `onEvent`; only when the authorization page sends a `close` message does `onAuthorizationCancelled` trigger and `{ status: 'cancelled' }` return.

### Q: Messages are received but no callback is triggered?

Check whether `allowedOrigins` includes the authorization page origin (protocol + domain + port, e.g. `https://custody-sit.cregis.ae`); in addition, when there is no opener (user opens directly in a new tab), the authorization page cannot `postMessage`, so use the backend `callback` method. All messages must carry a `uuid` identical to `sdk.getUUID()`, otherwise they are discarded.

### Q: The Reject / Sign action bar of TransferTaskDetailDialog does not show?

The action bar is rendered only when `status === 'wait_for_sign'` and `signParams` is provided. When `signParams` is missing or the status is not `wait_for_sign`, the dialog only shows details.

### Q: Does the Web SDK need `appId` or signing configured?

No. The `SDKConfig` in 1.1.0 has no `appId` / `authUrl` fields; request signing and `appSecret` are all handled on the backend; the frontend is only responsible for embedding the authorization page and receiving `authorizationId`.

## Environment Endpoints

| Environment | Gateway URL (`baseUrl`) |
|------|----------------------|
| Local | `http://127.0.0.1:1000` |
| SIT sandbox | `https://custody-sit.cregis.ae/openplatform` |
| Keyfort sandbox | `https://custody.cregis.ae/openplatform` |
| Keyfort production | `https://keyfort.cregis.com/openplatform` |

- The domain of `authorizeUrl` is configured by the platform (`OPENPLATFORM_AUTH_URL`); Keyfort sandbox defaults to `https://custody.cregis.ae/openplatform/auth`, Keyfort production to `https://keyfort.cregis.com/openplatform/auth`; do not construct or replace the domain on the frontend — use the `authorizeUrl` returned by the backend directly
- When configuring `allowedOrigins`, use the authorization page origin (without path), e.g. `https://custody-sit.cregis.ae`, `https://custody.cregis.ae`, or `https://keyfort.cregis.com`
- Do not mix `authorizationId`, `appSecret`, or baseUrl across environments

## Related Links

- [Cregis CDK Official Website](https://cregis-cdk.github.io)
- [Cregis CDK GitHub Organization](https://github.com/cregis-cdk)
- [WebKit SDK Repository](https://github.com/cregis-cdk/openplatform-webkit)
- [Feedback / Issues](https://github.com/cregis-cdk/openplatform-webkit/issues)
- [npm package `@cregis-cdk/openplatform-webkit`](https://www.npmjs.com/package/@cregis-cdk/openplatform-webkit)

## License

MIT License
