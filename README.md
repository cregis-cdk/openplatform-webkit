<p align="center"><a href="./README.en.md">English</a> | 简体中文</p>

# Cregis OpenPlatform WebKit SDK

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/cregis-cdk/.github/main/assets/logo-horizontal-white.svg">
    <img src="https://raw.githubusercontent.com/cregis-cdk/.github/main/assets/logo-horizontal.svg" width="320" alt="Cregis CDK">
  </picture>
</p>

<p align="center">
  <a href="https://cregis-cdk.github.io">官网</a> ·
  <a href="https://github.com/cregis-cdk">GitHub 组织</a> ·
  <a href="https://github.com/cregis-cdk/openplatform-webkit">WebKit SDK</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License: MIT">
  <img src="https://img.shields.io/badge/browser-ES2020%2B-blue.svg" alt="Browser: ES2020+">
  <img src="https://img.shields.io/badge/npm-%40cregis--cdk%2Fopenplatform--webkit-cb3837.svg" alt="npm: @cregis-cdk/openplatform-webkit">
</p>

**当前版本：1.1.0**

## 简介

`@cregis-cdk/openplatform-webkit` 是 Cregis 托管开放平台的浏览器端 SDK。它负责在第三方 Web 应用中嵌入 Custody 授权页（iframe 弹层、新标签页或独立窗口），并通过 `postMessage` 接收授权结果，最终把 **`authorizationId`**（授权记录 ID，即业务接口使用的 `authorizationId`）返回给前端。

**特性要点**

- 三种打开模式：`popup`（默认，iframe 弹层）、`tab`（新标签页）、`window`（独立窗口）
- 事件驱动：`onReady` / `onAuthorizationStarted` / `onAuthorizationComplete` / `onAuthorizationError` / `onAuthorizationCancelled`，另有 `onEvent` 接收全部事件
- 消息安全：每个 SDK 实例生成唯一 UUID，授权 URL 自动附加 `sdkUuid`，不匹配 UUID 的消息一律丢弃；可通过 `allowedOrigins` 限制消息来源
- 不接触 `appSecret`：授权地址由你的后端调用开放平台接口获取，前端只消费返回的 `authorizeUrl`
- 仅返回 `authorizationId`，不返回 `oauthToken` 和 `state`；`authorizationId` 由 Custody 内部调用网关 `oauth/verify` 生成，开发者**不需要也不能**自行调用 `oauth/verify`
- 内置 TypeScript 类型；额外汇出 `TransferTaskDetailDialog` / `openTransferTaskDetailDialog`，用于展示转账审批任务详情（可选通过 SealX 完成签名）

## 接入模式与金库环境

开放平台支持三种接入模式。**金库运行环境（TEE）随创建方式与授权主体确定**：

| 接入模式 | 身份关系 | 授权与调用 | 金库环境由谁决定 |
| --- | --- | --- | --- |
| 1. 目标企业授权开发者代操作 | 开发者无 Custody 企业身份，目标企业有 | 目标企业完成授权页授权，开发者用 `authorizationId` 代目标企业创建财务单元、发起出金等 | 目标企业（其在 Custody 的企业环境） |
| 2. 开发者自有企业，创建财务单元供目标客户使用 | 开发者有 Custody 企业身份，目标客户无需有 | 开发者企业授权自己的应用，再创建财务单元直接给目标客户使用 | 开发者企业（DEDICATED 企业使用独立 TEE） |
| 3. 开发者自有企业，代目标客户创建企业 | 开发者有 Custody 企业身份，客户企业由平台代建 | 宿主企业（开发者自己的企业）先完成授权，再调用 `registerMerchant` 代建客户企业、金库与项目 | 宿主企业授权决定共享范围（见下） |

**金库运行环境（TEE）说明**

- 通过 **Custody 平台直接创建**的企业是 **DEDICATED 企业**，拥有独立 TEE 环境。
- 通过**三方平台接口**（`merchant/register`）创建的企业都是 **SHARED 共享 TEE 类型**，分两种共享模式：
  - **公共安全域**：没有独立的 DEDICATED 企业提供 TEE 环境时，企业共享平台公共 TEE 安全环境。
  - **私有安全域**：业务服务商（开发者）在 Custody 注册了 DEDICATED 企业时，其为商户代建的企业共享该独立 TEE（私有安全域）。
- 模式 3 代建企业的环境归属由宿主企业授权自动确定，无需自行传入环境参数。
- 本 SDK 负责授权页：`sdk.openAuthorization(authorizeUrl)` 返回 `authorizationId`（三种模式通用）；模式 3 的代建企业由服务端 SDK 调用 `registerMerchant` 完成。

---

## 目录

- [简介](#简介)
- [接入模式与金库环境](#接入模式与金库环境)
- [环境要求](#环境要求)
- [安装](#安装)
- [快速开始](#快速开始)
- [配置](#配置)
- [消息与生命周期](#消息与生命周期)
- [API Reference](#api-reference)
  - [CregisCdkWebKit](#cregiswebsdk)
  - [导出项](#导出项)
  - [数据类型](#数据类型)
  - [TransferTaskDetailDialog](#transfertaskdetaildialog)
- [安全机制](#安全机制)
- [常见问题](#常见问题)
- [环境地址](#环境地址)
- [相关链接](#相关链接)
- [License](#license)

## 环境要求

- 现代浏览器（需支持 `postMessage`、`iframe`、`Promise`；构建目标为 ES2020）
- 无须 Node.js 运行时，浏览器直接引入即可；若使用 TypeScript，建议 `typescript >= 5`
- 授权页需允许被嵌入：
  - `popup` 模式使用 iframe，授权页所在域需允许被嵌入（`X-Frame-Options` / CSP `frame-ancestors` 等由平台侧保证）
  - `tab` / `window` 模式依赖授权页通过 `postMessage` 回传结果，浏览器需允许弹出窗口
- 你的后端需提供一个接口，把开放平台 `oauth/authorizeUrl` 返回的 `authorizeUrl` 透传给前端（`appId` / `appSecret` 只在后端使用）

## 安装

```bash
npm install @cregis-cdk/openplatform-webkit
```

```bash
# 也可以使用 pnpm / yarn
pnpm add @cregis-cdk/openplatform-webkit
yarn add @cregis-cdk/openplatform-webkit
```

## 快速开始

完整链路：**后端获取 `authorizeUrl` → 前端调用 SDK 打开授权页 → 接收 `authorizationId` 并交给后端保存**。

### 1. 后端：获取 `authorizeUrl`

在后端使用 Node.js SDK（或直接调用 `POST /api/thirdparty/oauth/authorizeUrl`）：

```typescript
import { CregisSDK } from '@cregis-cdk/openplatform-node';

const client = new CregisSDK({
  baseUrl: 'https://custody-sit.cregis.ae/openplatform', // 按实际环境替换
  appId: process.env.APP_ID!,
  appSecret: process.env.APP_SECRET!,
});

// 注意：当前实现下请省略 permissions，非空数组会导致授权页初始化失败
const { authorizeUrl } = await client.getAuthorizationUrl({
  state: 'random-state-string',
  callback: 'https://your-app.com/oauth/callback',
});

// 通过你自己的后端接口把 authorizeUrl 返回给前端
// res.json({ authorizeUrl });
```

### 2. 前端：初始化 SDK 并打开授权

前端只需要后端返回的 `authorizeUrl`，**不要**把 `authorizeUrl` 的域名写死，也**不要**在前端保存 `appSecret`。

```typescript
import { CregisCdkWebKit } from '@cregis-cdk/openplatform-webkit';

const sdk = new CregisCdkWebKit({
  container: '#auth-container',
  mode: 'popup', // 'popup' | 'tab' | 'window'，默认 'popup'
  // 授权页所在 origin；生产环境务必配置，未配置时 SDK 接受任意来源的消息
  allowedOrigins: ['https://custody-sit.cregis.ae'],
  // 授权页语言（按宿主系统语言，zh / en）；不传则由授权页自行检测
  language: navigator.language,

  onReady: ({ uuid }) => {
    console.log('授权页已就绪，SDK UUID:', uuid);
  },

  onAuthorizationStarted: () => {
    console.log('用户开始了授权');
  },

  onAuthorizationComplete: ({ authorizationId }) => {
    console.log('授权成功，authorizationId:', authorizationId);
  },

  onAuthorizationError: ({ code, message }) => {
    console.error('授权失败:', code, message);
  },

  onAuthorizationCancelled: () => {
    console.log('用户取消了授权');
  },
});

// 从你自己的后端获取 authorizeUrl
async function fetchAuthorizeUrlFromBackend(): Promise<string> {
  const response = await fetch('/api/oauth/authorize-url', { method: 'POST' });
  const data = await response.json();
  return data.authorizeUrl;
}

async function handleAuthorize() {
  const authorizeUrl = await fetchAuthorizeUrlFromBackend();

  // openAuthorization 只接受 authorizeUrl 字符串（由后端返回的完整地址）
  const result = await sdk.openAuthorization(authorizeUrl);

  if (result.status === 'success' && result.authorizationId) {
    // 把 authorizationId 交给你的后端保存，后续业务接口作为 authorizationId 使用
    await fetch('/api/oauth/bind', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authorizationId: result.authorizationId }),
    });
  } else if (result.status === 'cancelled') {
    console.log('用户取消了授权');
  } else {
    console.error('授权失败:', result.error);
  }
}
```

> `authorizationId` 已由 Custody 侧完成授权记录写入，你的后端直接保存并在后续请求的 `basic.authorizationId` 中使用即可；**不要**再调用 `/api/thirdparty/oauth/verify`。

## 配置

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

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `container` | `HTMLElement \| string` | 是 | DOM 容器。构造时校验必填，缺失会抛出 `INVALID_CONTAINER`；`popup` 模式的弹层实际挂载在 `document.body` 上 |
| `gateway` | `string` | 否 | 保留字段，当前版本未使用。授权地址始终使用后端返回的 `authorizeUrl` |
| `debug` | `boolean` | 否 | 调试模式，输出消息收发与来源校验日志，默认 `false` |
| `mode` | `'popup' \| 'tab' \| 'window'` | 否 | 打开模式，默认 `'popup'` |
| `modalStyles` | `{ overlay?: string; modal?: string; closeButton?: string }` | 否 | 自定义弹层的 CSS 文本（会作为 `style.cssText` 应用） |
| `allowedOrigins` | `string[]` | 否 | `postMessage` 来源白名单（origin，如 `https://custody.cregis.ae`）。未配置时接受任意来源，仅用于向后兼容，**生产环境务必配置** |
| `language` | `string` | 否 | 授权页语言，通常传开发者侧的系统语言（`zh` / `en`；`zh-CN`、`en-US` 等标签会归一化为 `zh` / `en`）。SDK 打开授权页时把 `language=zh\|en` 写入 URL（覆盖已有值），授权页按该语言请求接口，错误提示与页面语言一致。不传时跟随 `authorizeUrl` 中网关写入的语言（`oauth/authorizeUrl` 会按请求头语言携带 `language=zh|en`）；URL 中也没有时由授权页按本地存储 / 浏览器语言检测 |
| `onReady` | `(data: { uuid: string }) => void` | 否 | 授权页初始化完成并建立通信 |
| `onAuthorizationStarted` | `() => void` | 否 | 用户开始授权（收到 `authorization_started` 消息） |
| `onAuthorizationComplete` | `(data: { authorizationId: string }) => void` | 否 | 授权成功，返回 `authorizationId` |
| `onAuthorizationError` | `(error: { code: string; message: string }) => void` | 否 | 授权失败 |
| `onAuthorizationCancelled` | `() => void` | 否 | 用户取消（收到授权页 `close` 消息） |
| `onEvent` | `(event: SDKEvent) => void` | 否 | 接收全部事件，事件结构见 [数据类型](#数据类型) |

> 旧版文档中的 `appId` / `authUrl` / `appToken` / `appName` / `appLogoUrl` 已不在 `SDKConfig` 中；授权 URL 所需参数已由后端返回的 `authorizeUrl` 携带。

## 消息与生命周期

### 打开授权流程

1. 后端调用开放平台接口获取 `authorizeUrl`（含 `appId`、`appToken` 等参数），返回给前端
2. 前端调用 `sdk.openAuthorization(authorizeUrl)`；SDK 自动在 URL 上追加 `sdkUuid=<实例 UUID>`（配置了 `language` 时同时写入 `language=zh|en`）
3. 授权页加载后与 SDK 通过 `postMessage` 通信（`ready` → `authorization_started` → `authorization_succeed` / `authorization_failed` / `close`）
4. SDK 关闭弹层（`popup` 模式）并 resolve 一个 `AuthorizationResult`

打开模式：

| `mode` | 行为 | 依赖 |
|--------|------|------|
| `popup`（默认） | 在 `document.body` 上创建遮罩层，用 iframe 嵌入授权页；点击遮罩右上角关闭按钮会以 `{ status: 'error', error: { code: 'AUTHORIZATION_FAILED', message: 'User cancelled authorization' } }` 结束 | iframe 可被嵌入 |
| `tab` | `window.open(url, '_blank')` 在新标签页打开授权页，监听 `message` 事件 | 授权页能 `postMessage` 回传（需要 opener） |
| `window` | `window.open(url, 'auth', 'width=600,height=700')` 打开独立窗口；窗口被拦截时直接返回 `authorization_failed` | 允许弹窗、授权页能 `postMessage` 回传 |

> `tab` / `window` 模式依赖授权页把 `postMessage` 发送到 `window.opener` 或父窗口；若用户直接在新标签页打开（没有 opener），授权页无法回传，请改用后端的 `callback` 回调。授权完成约 10 秒后授权页会自动关闭并发送 `close`。

### 事件与回调

| 授权页 `postMessage` 的 `type` | `data` | SDK 回调 | `openAuthorization` 结果 |
|---------|--------|----------|--------------------------|
| `ready` | 无 | `onReady({ uuid })` | — |
| `authorization_started` | 无 | `onAuthorizationStarted()` | — |
| `authorization_succeed` | `{ authorizationId }` | `onAuthorizationComplete({ authorizationId })` | `{ status: 'success', authorizationId }` |
| `authorization_failed` | `{ code, message }` | `onAuthorizationError({ code, message })` | `{ status: 'error', error }` |
| `close` | 无 | `onAuthorizationCancelled()` | `{ status: 'cancelled' }` |

说明：

- `authorizationId` 来自消息中的 `authorizationId` 字段，SDK 只做字段映射，不额外调用任何接口。
- 所有消息都需携带与实例一致的 `uuid`（值等于 `sdk.getUUID()`），不匹配的消息会被丢弃。
- `onEvent` 会收到 SDK 内部事件 `{ type, data?, error?, timestamp }`，例如构造时发出 `ready`、调用 `openAuthorization` 时发出 `authorization_started`。
- `openAuthorization` 默认 30 秒超时，超时后 resolve `{ status: 'error', error: { code: 'TIMEOUT', message: 'Authorization timed out' } }`，同时通过 `onEvent` 发出 `authorization_failed`（此时不会调用 `onAuthorizationError` 回调）。
- 右上角关闭按钮（仅 `popup` 模式）走的是 `authorization_failed` 分支并返回 `status: 'error'`，不是 `cancelled`；只有授权页主动发送 `close` 消息才会得到 `cancelled`。

### postMessage 安全

- **UUID 校验**：每个 `CregisCdkWebKit` 实例生成唯一 UUID，并通过 `sdkUuid` 查询参数传给授权页；SDK 只处理 `data.uuid === 实例 UUID` 的消息
- **来源校验**：配置 `allowedOrigins`（或调用 `setAllowedOrigins`）后，只接受白名单 origin 的消息；未配置时会接受任意来源（向后兼容，生产必须配置）
- **窗口校验**：`window` 模式下额外校验 `event.source === 打开的窗口`
- **不暴露密钥**：`appSecret` 只存在于你的后端，Web SDK 不参与请求签名

## API Reference

### CregisCdkWebKit

#### 构造函数

```typescript
new CregisCdkWebKit(config: SDKConfig)
```

初始化时生成实例 UUID，并在 `container` 缺失时抛出 `SDKError`（`code: 'INVALID_CONTAINER'`）。

#### 方法

| 方法 | 说明 |
|------|------|
| `openAuthorization(authorizeUrl: string, options?: OpenAuthorizationOptions): Promise<AuthorizationResult>` | 打开授权页并等待结果。**只接受后端返回的完整授权 URL 字符串**；`options.language` 可单次覆盖 `SDKConfig.language` |
| `getUUID(): string` | 获取 SDK 实例 UUID（即消息校验和 `sdkUuid` 使用的值） |
| `closeModal(): void` | 关闭 `popup` 模式的遮罩层与 iframe，并移除消息监听 |
| `destroy(): void` | 销毁实例：结束所有待处理授权（resolve 为 `NOT_INITIALIZED` 错误）、清理监听和资源 |
| `setToken(token: TokenInfo): void` | 保存 access token（`{ accessToken, expiresAt, tokenType }`） |
| `getToken(): TokenInfo \| null` | 获取已保存的 token |
| `isInitialized(): boolean` | 实例是否已初始化 |
| `getConfig(): SDKConfig \| null` | 获取当前配置（销毁后为 `null`） |

> `openAuthorization` 的对象入参形式（如 `{ oauthUrl, permissions, state }`）在当前实现中并不支持：第二个参数仅支持 `{ language }`（见 `OpenAuthorizationOptions`），请直接传入 `authorizeUrl` 字符串。

#### 授权页语言

```typescript
// 按宿主系统语言设置授权页语言（zh / en）
const sdk = new CregisCdkWebKit({
  container: '#auth-container',
  language: navigator.language, // 如 'zh-CN' → 'zh'，'en-US' → 'en'
});

// 也可以单次覆盖
await sdk.openAuthorization(authorizeUrl, { language: 'en' });
```

SDK 会把归一化后的 `language=zh|en` 写入打开的授权页 URL（若 URL 已有 `language` 会替换）；授权页据此携带 `Accept-Language` 请求接口，错误提示与页面语言保持一致。未配置时保持 `authorizeUrl` 原样（其中已包含 `oauth/authorizeUrl` 按请求语言写入的 `language`），授权页直接按 URL 中的语言展示。

### 导出项

```typescript
import {
  CregisCdkWebKit,          // 类（也是默认导出）
  SDKError,              // 错误类；同时导出 ErrorCodes 常量
  ErrorCodes,
  setAllowedOrigins,     // setAllowedOrigins(origins: string[], uuid?: string): void
  getAllowedOrigins,     // getAllowedOrigins(uuid?: string): string[]
  sendToParent,          // sendToParent(data: unknown, targetOrigin?: string): void
  listenFromParent,      // listenFromParent(callback, options?): () => void
  TransferTaskDetailDialog,
  openTransferTaskDetailDialog,
} from '@cregis-cdk/openplatform-webkit';
```

| 导出 | 说明 |
|------|------|
| `ErrorCodes` | `INVALID_APP_ID` / `INVALID_CONTAINER` / `NOT_INITIALIZED` / `ALREADY_INITIALIZED` / `NETWORK_ERROR` / `AUTHORIZATION_FAILED` / `IFRAME_ERROR` / `TIMEOUT` |
| `setAllowedOrigins(origins, uuid?)` | 设置消息来源白名单。未传 `uuid` 时作为全局兜底；传 `uuid` 时仅对该实例生效（`SDKConfig.allowedOrigins` 内部即为按实例设置） |
| `getAllowedOrigins(uuid?)` | 读取白名单：先取实例配置，否则返回全局兜底 |
| `sendToParent(data, targetOrigin?)` | 向父窗口发送消息；不在 iframe 中时只打印警告 |
| `listenFromParent(callback, options?)` | 监听父窗口消息，返回取消监听的函数；`options.requiredOrigin` 可指定消息来源（传 `'*'` 或不传则不校验） |

### 数据类型

```typescript
type AuthorizationResult = {
  status: 'success' | 'error' | 'cancelled';
  authorizationId?: string; // status === 'success' 时为业务接口可用的 authorizationId
  error?: SDKError;     // status === 'error' 时为错误信息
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

嵌入式的转账任务详情弹窗，用于在第三方应用中展示 Cregis 托管平台的审批任务详情；当任务处于 `wait_for_sign` 且提供 `signParams` 时，底部会显示操作栏（Reject / Sign），点击 Sign 会通过 SealX 完成签名并回调结果。

#### 导入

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

#### 选项 `TransferTaskDetailDialogOptions`

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `title` | `string` | 否 | 弹窗标题，默认 `'Review Task'` |
| `className` | `string` | 否 | 追加到弹窗容器上的自定义 CSS 类名 |
| `onClose` | `() => void` | 否 | 弹窗关闭时回调（含点击关闭按钮、点击遮罩、按 Esc） |
| `onSign` | `(result: SignResult) => void` | 否 | 签名成功回调：`{ taskId, signature }`（`taskId` 原样取自 `data.taskId`；传给 SealX 的 `taskId` 会自动去掉 `#` 前缀） |
| `onReject` | `(taskId: string) => void` | 否 | 点击 Reject 回调（`taskId` 原样取自 `data.taskId`，如 `#TRX-8829`） |
| `onSignError` | `(error: Error) => void` | 否 | 签名失败回调（含 SealX 返回空签名的情况） |

#### 实例方法

```typescript
const dialog = new TransferTaskDetailDialog(options); // options 可省略
dialog.open(data);   // 打开弹窗并渲染任务详情
dialog.close();      // 关闭弹窗并触发 onClose
dialog.destroy();    // 销毁实例；销毁后再调用 open 会抛出 "Dialog has been destroyed"
```

便捷函数（推荐）：

```typescript
const dialog = openTransferTaskDetailDialog(taskData, options = {});
```

#### 任务数据 `TransferTaskDetailData`

```typescript
interface TransferTaskDetailData {
  taskId: string;                                  // 任务 ID，可带 '#'，如 '#TRX-8829'
  status: 'pending' | 'approved' | 'rejected' | 'wait_for_sign';
  amount: string;                                  // 转账金额
  coin: string;                                    // 币种，如 'USDT'
  network: string;                                 // 网络，如 'Ethereum'
  contractAddress?: string;                        // 合约地址（代币场景）
  from: TransferParty;                             // 付款方（单个）
  to: TransferParty | TransferParty[];             // 收款方；数组长度 > 1 时进入多收款人视图
  proposal?: string;                               // 备注/说明
  meta: { unit: string; createdAt: string; expiresIn: string };
  approvalFlow: ApprovalStep[];
  signParams?: SignParams;                         // 提供后且 status 为 'wait_for_sign' 时显示操作栏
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
  signContent: string;              // EIP-712 signContent JSON 字符串（组件会 JSON.parse）
  taskType: string;                 // 任务类型，如 'orders'
  command: string;                  // 签名命令，如 'transfer'
  validUntilTime: string;           // 过期时间戳字符串
  signContentKeyMapping?: string;   // 字段名映射 JSON 字符串（作为 layout.keysMapStr）
}

interface SignResult {
  taskId: string;
  signature: string;
}
```

- 状态标签由组件内置：`pending` → Pending，`wait_for_sign` → Wait for Sign，`approved` → Approved，`rejected` → Rejected（未导出 `StatusConfig` / `getStatusDisplay`）。
- 多收款人视图会额外读取每个收款人上的运行时可选字段 `txid`、`country`、`amount`（这些字段未在 `TransferParty` 类型中声明）；单收款人视图忽略它们。
- 组件会注入自身样式（`transfer-task-dialog-*` 前缀的 class，如 `.transfer-task-dialog-overlay`、`.transfer-task-dialog-container`、`.transfer-task-dialog-amount-value`），可通过 `className` 配合你自己的 CSS 覆盖。

#### 完整示例（含签名流程）

```typescript
import {
  openTransferTaskDetailDialog,
  type TransferTaskDetailData,
} from '@cregis-cdk/openplatform-webkit';

// 数据通常来自你的后端（例如把 Node SDK listTasks / getTaskDetail 的结果映射为下面的结构）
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
  // 仅在 status === 'wait_for_sign' 且提供 signParams 时才显示 Reject / Sign 操作栏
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
  onClose: () => console.log('弹窗已关闭'),
  onSign: async ({ taskId, signature }) => {
    // 把签名提交给后端，由后端调用 Node SDK submitTask 完成审批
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
  onSignError: (error) => console.error('签名失败:', error.message),
});
```

对应的后端流程（Node.js SDK）：

```typescript
import { CregisSDK } from '@cregis-cdk/openplatform-node';

const client = new CregisSDK({
  baseUrl: 'https://custody-sit.cregis.ae/openplatform',
  appId: process.env.APP_ID!,
  appSecret: process.env.APP_SECRET!,
});

// 1. 发起出金，返回审批任务
const task = await client.createPayout(authorizationId, {
  unitId: 80,
  fromAccountId: 1001,
  payTo: [{ to: '0x89a4238f5e2bD89aB4c3f9aB8C9D7E6F5A4B3C2D', amount: 50000 }],
  coinId: 'CLCC',
  network: 'ethereum-sepolia',
  merchantType: 'NON_FINANCIAL_CORPORATE',
  operation: 'payout',
  orderId: 'ORDER-20261225-001', // 业务订单号，对应 getTaskDetail 的 businessId
});

// 2. 查询任务详情（返回 WCCIPCmdAuditTask[]），按你的展示需要映射为 TransferTaskDetailData
const tasks = await client.getTaskDetail(authorizationId, {
  businessId: 'ORDER-20261225-001',
  taskType: 'orders',
});

// 3. 用户在弹出的弹窗中签名后，提交签名完成审批
await client.submitTask(authorizationId, task.taskId, {
  confirmed: true,
  signatures: { 'signer-address': ['<signature>'] },
});
```

## 安全机制

1. **实例 UUID 隔离**：每个 `CregisCdkWebKit` 实例生成唯一 UUID，通过 `sdkUuid` 查询参数附加到授权 URL；SDK 只接受 `data.uuid === 实例 UUID` 的 `postMessage`，不匹配的消息直接忽略
2. **来源白名单**：在 `SDKConfig.allowedOrigins` 配置授权页 origin（或调用 `setAllowedOrigins`），SDK 会拒绝非白名单 origin 的消息；未配置时接受任意来源，属于向后兼容行为，生产环境必须配置
3. **窗口来源校验**：`window` 模式额外校验 `event.source === targetWindow`
4. **生命周期清理**：授权结束（成功 / 失败 / 取消 / 超时）后立即移除 `message` 监听并关闭弹层；`destroy()` 会清理所有待处理 Promise、监听和资源
5. **密钥不落前端**：`appId` / `appSecret` 由后端持有并用于换取 `authorizeUrl`；授权 URL 由后端返回，SDK 只追加 `sdkUuid`
6. **授权记录由 Custody 生成**：`authorizationId` 是 Custody 内部调用网关 `oauth/verify` 生成的授权记录 ID；Web SDK 不返回 `oauthToken` / `state`，开发者也不要自行调用 `oauth/verify`

## 常见问题

### Q: 授权页无法显示 / 空白？

1. 确认 `authorizeUrl` 来自后端接口，且与当前环境匹配（本地 / SIT / 生产不要混用）
2. 确认 `container` 已传入且对应元素存在（构造时缺失会抛 `INVALID_CONTAINER`）
3. `popup` 模式检查授权页是否允许被 iframe 嵌入（`X-Frame-Options` / CSP `frame-ancestors`）；`tab` / `window` 模式检查浏览器是否拦截弹出窗口
4. 打开 `debug: true` 查看控制台的消息与来源校验日志

### Q: 授权成功后如何获取、使用 `authorizationId`？

`openAuthorization` 的返回值（`result.authorizationId`）以及 `onAuthorizationComplete({ authorizationId })` 中的 `authorizationId` 就是业务接口需要的 `authorizationId`。它已经由 Custody 内部完成授权记录写入，你的后端保存后即可在后续请求中使用，**不需要也不能**调用 `/api/thirdparty/oauth/verify`。跨环境混用 `authorizationId`、`appSecret` 会导致 `40102`、`40301`、`400103` 等错误。

### Q: 如何选择打开模式？

- `popup`（默认）：iframe 弹层，体验集中，适合大多数场景；授权页需要允许被嵌入
- `tab`：新标签页，适合授权页内容较多、需要完整页面空间的场景；依赖授权页 `postMessage` 回传
- `window`：独立窗口（600×700），行为类似 `tab`；需要允许弹窗

### Q: 点击弹层右上角关闭按钮，为什么结果是 `error` 而不是 `cancelled`？

`popup` 模式下关闭按钮会结束授权并返回 `{ status: 'error', error: { code: 'AUTHORIZATION_FAILED', message: 'User cancelled authorization' } }`，同时通过 `onEvent` 发出 `authorization_failed`；只有授权页发送 `close` 消息时才会触发 `onAuthorizationCancelled` 并返回 `{ status: 'cancelled' }`。

### Q: 收到消息但没有触发任何回调？

检查 `allowedOrigins` 是否包含授权页的 origin（协议 + 域名 + 端口，例如 `https://custody-sit.cregis.ae`）；另外授权页在无 opener（用户直接在新标签页打开）时无法 `postMessage`，请使用后端 `callback` 回调方式。所有消息都必须携带与 `sdk.getUUID()` 相同的 `uuid`，否则会被丢弃。

### Q: TransferTaskDetailDialog 的 Reject / Sign 操作栏不显示？

操作栏仅在 `status === 'wait_for_sign'` 且提供了 `signParams` 时渲染。缺少 `signParams` 或状态不是 `wait_for_sign` 时，弹窗只展示详情。

### Q: Web SDK 需要配置 `appId` 或签名吗？

不需要。1.1.0 的 `SDKConfig` 不含 `appId` / `authUrl` 字段，请求签名与 `appSecret` 都在后端完成；前端只负责嵌入授权页和接收 `authorizationId`。

## 环境地址

| 环境 | 网关地址（`baseUrl`） |
|------|----------------------|
| 本地 | `http://127.0.0.1:1000` |
| SIT 沙箱 | `https://custody-sit.cregis.ae/openplatform` |
| Keyfort 沙箱 | `https://custody.cregis.ae/openplatform` |
| Keyfort 生产 | `https://keyfort.cregis.com/openplatform` |

- `authorizeUrl` 的域名由平台配置（`OPENPLATFORM_AUTH_URL`），Keyfort 沙箱默认 `https://custody.cregis.ae/openplatform/auth`，Keyfort 生产为 `https://keyfort.cregis.com/openplatform/auth`；不要在前端自行拼接或替换域名，直接使用后端返回的 `authorizeUrl`
- 配置 `allowedOrigins` 时使用授权页的 origin（不含路径），如 `https://custody-sit.cregis.ae`、`https://custody.cregis.ae` 或 `https://keyfort.cregis.com`
- 不要跨环境混用 `authorizationId`、`appSecret`、baseUrl

## 相关链接

- [Cregis CDK 官网](https://cregis-cdk.github.io)
- [Cregis CDK GitHub 组织](https://github.com/cregis-cdk)
- [WebKit SDK 仓库](https://github.com/cregis-cdk/openplatform-webkit)
- [问题反馈 / Issues](https://github.com/cregis-cdk/openplatform-webkit/issues)
- [npm 包 `@cregis-cdk/openplatform-webkit`](https://www.npmjs.com/package/@cregis-cdk/openplatform-webkit)

## License

MIT License
