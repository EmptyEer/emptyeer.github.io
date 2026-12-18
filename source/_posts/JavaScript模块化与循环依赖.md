---
title: "JavaScript 模块化与循环依赖"
date: 2026-12-18 10:29:00
categories:
  - [前端开发, JavaScript]
tags:
  - JavaScript
  - 模块化
  - Node.js
description: 对比 CommonJS 与 ES Module 的导入导出、绑定和循环依赖，简述 Node.js 模块解析及 AMD、UMD。
---

模块化把代码划分为职责明确的单元，通过导出和导入连接。先分清**导出什么、何时执行、如何复用**，再看循环依赖。

## CommonJS 与 ES Module 有什么区别？

| 维度 | CommonJS（CJS） | ES Module（ESM） |
| --- | --- | --- |
| 导入 / 导出 | `require` / `module.exports` | `import` / `export` |
| 加载特点 | 常规 require 同步加载，可写在条件或函数内 | 静态 import 在执行前建立依赖关系，须位于模块顶层 |
| 导入结果 | 获取模块当时的导出值；对象引用可以共享 | 导入绑定关联导出绑定，可观察后续变化 |
| 常见环境 | Node.js 及支持它的构建工具 | 浏览器原生模块、Node.js 及构建工具 |

Node.js 同时支持两者。为使示例不受 `package.json` 的 `type` 影响，下文分别使用 `.cjs` 与 `.mjs`；普通 `.js` 的解释方式与运行环境和配置有关。

## CommonJS：最终导出的是 module.exports

```javascript
// counter.cjs
exports.count = 0;
exports.increment = () => {
  exports.count += 1;
};
```

```javascript
// main.cjs
const counter = require('./counter.cjs');
const { count } = counter;

counter.increment();
console.log(counter.count); // 1：读取共享对象上的属性
console.log(count);         // 0：之前解构出来的数值不会跟着改变
```

`exports` 最初只是 `module.exports` 的别名。给它添加属性可以导出，重新给 `exports` 赋值则只改变局部变量，不能替换导出结果：

```javascript
// 两种写法分别表示修改属性、整体替换导出，不要混用后继续依赖旧别名
exports.name = 'Alice';
module.exports = { name: 'Bob' };
// 此后 exports 仍指向原对象，require 得到的是新对象
```

因此，“CommonJS 会把导出对象复制到一块新内存”并不准确。它可以共享对象引用；但导出方以后替换 `module.exports`，已经拿到旧对象的调用方不会自动改指向。

Node.js 通常按解析后的文件名缓存 CommonJS 模块。同一缓存项在多次 require 时不会重复执行，不同解析结果则可能对应不同实例。

## ES Module：导入的是实时绑定

```javascript
// counter.mjs
export let count = 0;
export function increment() {
  count += 1;
}
```

```javascript
// main.mjs
import { count, increment } from './counter.mjs';

increment();
console.log(count); // 1：读取到导出绑定的新值
// count = 2;      // 错误：导入方不能直接重新赋值该绑定
```

实时绑定（live binding）是语言语义，不必理解为“暴露内存地址”。导入绑定只读也不代表对象被深度冻结；如果导出对象允许修改，其属性仍可能被修改。

### 常见导入导出写法

```javascript
// utils.mjs
const label = '工具';
export { label };                       // 导出已有绑定，不是在导出一个对象
export default function format(value) {
  return String(value);
}
```

```javascript
// app.mjs
import format, { label as title } from './utils.mjs';
import * as utils from './utils.mjs'; // 模块命名空间
import './setup.mjs';                // 只执行模块副作用
```

`export * from './utils.mjs'` 可转导命名导出，但不包含 default；转导默认值需显式写出，如 `export { default as format } from './utils.mjs'`。

静态 import 只能写在模块顶层，需要按条件或按需加载时使用 `import()`。它返回 Promise，不等同于 CommonJS 的 require；在浏览器中应通过 `<script type="module">` 等模块入口使用静态导入。

## 循环依赖为什么容易出问题？

`A → B → A` 就是循环依赖。模块系统能识别这种关系，不代表程序能安全地读取对方的数据。

### CommonJS：可能拿到未完成的导出

```javascript
// a.cjs
exports.ready = false;
require('./b.cjs');
exports.ready = true;
```

```javascript
// b.cjs
const a = require('./a.cjs');
console.log(a.ready); // 从 a.cjs 启动时输出 false
```

运行 `node a.cjs`：A 尚未执行完成就加载 B，B 再 require A 时，得到的是 A 当前已经写入的导出，因此读到 false。缓存避免重复执行同一模块，却无法让尚未完成的初始化提前完成。

### ESM：可能触发暂时性死区

```javascript
// a.mjs
import './b.mjs';
export const value = 'A';
```

```javascript
// b.mjs
import { value } from './a.mjs';
console.log(value); // 从 a.mjs 启动时抛出 ReferenceError
```

ESM 先建立模块之间的绑定，再按依赖关系求值。B 执行时，A 的 `const value` 还没初始化，直接读取会触发暂时性死区。`let`、`const`、函数声明等初始化时机不同，不能把所有导出都概括为“先读到 undefined”。

### 如何处理？

优先消除依赖环：把共享常量或基础逻辑抽到第三个模块，让 A、B 都依赖它。若双方确实需要协作，可以由上层模块组装，或把读取推迟到双方完成初始化之后；不要单靠调整 import 的书写顺序碰运气。

## Node.js 如何找到模块？

以下是常见规则，不是所有运行环境共用的一套算法：

- **内置模块**：例如 `node:fs`、`node:http`，推荐 `node:` 前缀明确来源。
- **相对或绝对路径**：例如 `./utils.cjs`，相对路径以当前模块为基准。Node.js 原生 ESM 相对导入通常需要写完整扩展名。
- **包名**：例如 `react`，通常沿当前模块所在目录向上查找 `node_modules`，再根据包的入口声明解析。

包若定义 `exports`，它会约束公开入口，并可为 import、require 指定不同目标；不能只看 `main`。在 CommonJS 的传统目录解析中，没有适用的入口声明时，才可能回退到 `index.js` 等文件。可用 `require.resolve()` 查看 CommonJS 实际解析结果。

浏览器原生 ESM 通常使用 URL，裸包名需要 import map 或构建工具处理；Webpack、Vite 还可能有 alias、插件等解析规则。

## AMD、UMD 与这些规范是什么关系？

| 名称 | 定位 |
| --- | --- |
| CJS | CommonJS 的常用缩写，前文已介绍 |
| AMD | 通过 `define` 声明依赖和模块，代表实现为 RequireJS，常见于早期浏览器项目 |
| UMD | 一种兼容包装模式，检测 CommonJS、AMD 或浏览器全局环境，再选择导出方式 |

UMD 不只是“使用立即执行函数”，关键是根据宿主环境选择模块接口。维护旧项目或分发兼容包时可能遇到它们，新项目应按目标环境选择 ESM 等产物。

构建和拆包过程见 {% post_link Webpack与Vite原理 %}；详细解析规则参阅 [Node.js CommonJS](https://nodejs.org/api/modules.html) 与 [ES Modules](https://nodejs.org/api/esm.html) 文档。
