---
title: "JavaScript 网络请求方式"
date: 2026-12-18 10:29:01
categories:
  - [前端开发, JavaScript]
tags:
  - JavaScript
  - Fetch
  - XMLHttpRequest
  - Node.js
description: 按场景选择 fetch、XMLHttpRequest、Node.js 请求 API 与埋点方式，说明错误处理、超时和跨域边界。
---

浏览器请求 API、Node.js 请求 API 和资源标签的用途不同。普通接口请求优先考虑 fetch，需要上传进度等能力时可考虑 XMLHttpRequest。

## 先按场景选择

| 场景 | 常用方式 | 主要特点 |
| --- | --- | --- |
| 浏览器读取接口 | `fetch` | Promise 接口，支持流式响应和取消 |
| 浏览器监听上传进度、维护旧代码 | `XMLHttpRequest` | 事件式接口，可监听 `xhr.upload` 进度 |
| Node.js 普通 HTTP 请求 | 内置 `fetch` | 现代 Node.js 可用，与浏览器 API 风格接近 |
| Node.js 底层 HTTP 控制 | `node:http` / `node:https` | 可控制连接、Agent、流等细节 |
| 少量分析数据上报 | `navigator.sendBeacon` | 异步排队发送，不提供响应正文 |
| 历史跨域接口 | JSONP | 只适合 GET，执行服务端返回的脚本 |
| 无需读取响应的资源请求 | `Image` 等资源 API | 能触发请求，不等于能读取接口结果 |

## fetch：检查状态，再读取响应

下面以现代浏览器请求同源 JSON 接口为例。接口需返回 JSON，失败统一交给调用方处理：

```javascript
async function loadUsers() {
  const response = await fetch('/api/users', {
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.json();
}

loadUsers().then(console.log).catch(console.error);
```

- **HTTP 错误**：404、500 等通常仍会得到 Response，需检查 `ok` 或 `status`。
- **请求失败**：网络错误、被 CORS 阻止、取消或超时等会让 Promise 拒绝；JSON 解析失败也会产生错误。
- **响应体**：通常只能消费一次，不能先 `json()` 再直接 `text()`；确需多次读取时可提前 `clone()`，同时考虑内存成本。
- **超时与取消**：`AbortSignal.timeout()` 创建超时信号，目标环境不支持时可使用 AbortController 配合计时器；用户主动取消也可用 AbortController。

客户端取消并不保证服务端停止处理，提交订单等操作仍需由服务端保证幂等性。

### 发送 JSON

```javascript
const response = await fetch('/api/users', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ name: 'Alice' }),
  signal: AbortSignal.timeout(5000),
});
if (!response.ok) throw new Error(`HTTP ${response.status}`);
```

此处的 await 需要位于 async 函数或支持顶层 await 的模块中。跨源发送 JSON 通常会触发预检；发送 FormData 时一般不手动设置 Content-Type，让浏览器自动生成 multipart boundary。

## XMLHttpRequest：需要哪些事件？

```javascript
const xhr = new XMLHttpRequest();
xhr.open('GET', '/api/users');
xhr.timeout = 5000;
xhr.responseType = 'json';

xhr.onload = () => {
  if (xhr.status >= 200 && xhr.status < 300) {
    console.log(xhr.response);
  } else {
    console.error(`HTTP ${xhr.status}`);
  }
};
xhr.onerror = () => console.error('网络或跨域错误');
xhr.ontimeout = () => console.error('请求超时');
xhr.onabort = () => console.log('请求已取消');
xhr.send();
```

在 `send()` 前注册监听。`load` 表示请求传输完成，不代表状态一定成功；取消可调用 `xhr.abort()`。若使用 `readystatechange`，需在 `readyState === 4` 时再处理最终结果。

XHR 可以用于 Dedicated Worker 等部分 Worker，**Service Worker 不支持 XHR**。不要概括成“所有 Web Worker 都不能用”。页面主线程应避免同步 XHR，以免阻塞交互。

## 跨域、Cookie 与错误状态

fetch 和 XHR 都受浏览器同源策略及 CORS 约束。跨源请求携带 Cookie 的常见设置分别是 `credentials: 'include'` 和 `xhr.withCredentials = true`，服务端还需正确配置许可，Cookie 自身策略也可能限制发送。

**同源请求不需要额外配置 CORS。** 跨源请求若未通过 CORS，即使服务器返回了错误状态，页面脚本也通常不能读取真实状态和正文；XHR 常表现为 status 0，fetch 则拒绝。status 0 也可能有其他原因，不能直接等同于“服务端返回 0”。

具体配置见 {% post_link 跨域与跨域隔离 %}。

## Node.js：fetch 与 http / https

现代 Node.js 内置 fetch，例如 Node.js 22 无需额外安装依赖。使用绝对 URL，并与浏览器一样处理状态、响应体及取消。

需要更底层的控制时可用 `node:http` 或 `node:https`：

- `request()` 可配置方法、头部、Agent 等，写完请求体后调用 `end()`。
- 响应是可读流，应消费或释放响应体，并处理请求和响应的错误。
- 低层请求的 timeout 通知不会自动终止请求，需要主动销毁请求或使用合适的 AbortSignal。

Node.js 服务端请求不受浏览器 CORS 限制，也不会自动继承浏览器的登录 Cookie。若请求目标来自外部输入，需限制可访问的地址和重定向，避免 SSRF。

## JSONP、图片请求与 sendBeacon

### JSONP：加载脚本，不是读取普通 JSON

服务端返回 `handleResponse({...})` 这样的代码，客户端通过经典 script 标签加载，再由预先定义的回调接收数据。

它只能使用 GET，无法像 fetch 一样自由设置方法、请求头或读取状态，还会执行远端代码。仅在兼容可信旧接口时考虑；跨源加载仍受 CSP 等策略约束。

### 图片请求：可以触发 GET，无法读取任意响应

设置 `new Image().src` 可以触发图片资源请求，历史上常用于简单埋点。但无法读取任意接口正文，加载还受缓存、CSP、混合内容等规则限制，不是“任何 URL 都能加载”。

埋点参数可能进入 URL、缓存和日志，不应携带敏感信息；图片加载成功或失败也不能代替完整业务响应判断。

### sendBeacon：适合少量数据上报

它通常以 POST 方式排队发送少量数据，不适合需要读取响应、设置任意头部或上传大体积数据的业务。返回 true 只表示已加入发送队列，不保证服务端收到，跨源使用也仍有相应限制。

采集示例见 {% post_link Web性能指标与优化 %}。这些请求方式传输的 HTTP / HTTPS 原理见 {% post_link HTTP与HTTPS %}。
