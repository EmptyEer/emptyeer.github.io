---
title: "Webpack 与 Vite 原理"
date: 2026-12-18 10:28:44
categories:
  - [前端开发, 前端工程化]
tags:
  - Webpack
  - Vite
  - HMR
  - 代码分割
description: 从模块依赖图理解 Webpack 构建、loader 与 plugin，再梳理 Vite 开发服务、热更新和拆包边界。
---

构建工具主要处理两件事：**把源代码变成浏览器可运行的资源，以及在开发时快速反馈修改**。开发服务、热更新与生产构建不是完全相同的流程。

CommonJS、ES Module 的语法与执行规则见 {% post_link JavaScript模块化与循环依赖 %}。

## Webpack：从入口构建依赖图

以下以 Webpack 5 的常见流程为例：

```text
读取配置 → 创建 Compiler → 从 entry 出发构建模块依赖图
→ 划分 chunk → 生成 assets → 输出文件
```

### 1. 初始化

合并配置与命令行参数，创建 Compiler，注册内置及用户插件，确定入口并启动编译。一次构建过程会创建对应的 Compilation。

- **Compiler**：管理整体编译生命周期，watch 模式下会持续存在。
- **Compilation**：记录某次构建的模块、依赖、chunk 和生成资源。

### 2. 构建模块

1. 根据入口解析模块路径，创建或复用模块。
2. 对匹配的资源运行 loader，按规则转换内容。
3. 解析转换结果，收集 `import`、`require` 等依赖。
4. 继续构建依赖模块，最终形成模块依赖图。

JavaScript 通常经过 AST 解析分析依赖，但不能说“所有资源最终都必须先转成 JavaScript 文本”：Webpack 5 也有内置的 asset modules 等模块类型。

### 3. 生成与输出

根据入口、动态导入和优化配置形成 chunk，再生成 JS、CSS、图片等 assets 并输出。一个 chunk 不等于一个源文件，也不保证只对应一个输出文件。

| 名词 | 含义 |
| --- | --- |
| module | 构建工具处理的模块单元，通常对应源文件或转换结果 |
| chunk | 按入口、异步边界和优化规则组织的一组模块 |
| asset | 最终输出的文件，例如 JS、CSS 或图片 |

## loader 和 plugin 有什么区别？

- **loader**：负责匹配模块的内容转换，例如把 TypeScript 或 JSX 转成可处理的代码。常规 loader 执行顺序通常从右到左；pitch 阶段另有规则。
- **plugin**：通过生命周期钩子参与编译，例如注入环境变量、生成 HTML、分析或修改输出资源。

Webpack 的钩子系统基于 Tapable。loader 关注模块处理，plugin 可以影响更广的构建流程，两者不能简单互相替代。

## Vite：开发时按需提供模块

Vite 开发服务通常利用浏览器的原生 ES Modules 能力，按请求转换并返回源码模块，而不是每次启动都先把整个应用打成一个大包。依赖优化、转换缓存等机制进一步减少重复工作。

生产环境仍需要打包与优化。不同 Vite 版本的底层实现可能不同；例如 **Vite 5 / 6 常见组合是 esbuild 做依赖预构建、Rollup 做生产构建**。分析具体项目时，应先查看版本和配置，不能把这一组合当成永久不变的定义。

## Vite 的 HMR 如何工作？

HMR（热模块替换）尝试在不整页刷新的前提下更新模块：

1. 开发服务器监听到文件变化，失效相关转换缓存。
2. 从模块依赖图中寻找能接收本次更新的边界：模块可自行接收，也可由导入它的模块接收。
3. 如果找到了合适边界，通过 WebSocket 通知客户端获取更新；若变化沿依赖链到达无法接收的入口等位置，可能触发整页刷新。
4. 客户端加载带新版本标记的模块，执行清理及更新回调。

`import.meta.hot.accept` 用于声明接收更新，`dispose` 可清理旧模块的副作用。状态是否保留由具体模块和框架的更新策略决定。

React 插件会配合 Fast Refresh，在满足边界和组件签名等条件时保留状态；不是“所有 JSX / TSX 都能无条件自更新”。混合导出、导出变化等情况可能让更新向上传播，甚至整页刷新。

## 动态 import 与拆包

以下讨论 **Rollup 后端及常见默认配置**，实际产物还受构建版本、入口、插件和拆包配置影响。

```javascript
// 静态依赖：通常随当前加载路径引入
import { format } from './utils.js';

// 动态依赖：通常形成异步加载边界
const openEditor = () => import('./editor.js');
```

| 依赖关系 | 常见结果 |
| --- | --- |
| 仅被静态导入 | 随入口或共享 chunk 加载，不表示一定与入口放在同一个文件 |
| 仅被动态导入 | 通常形成异步 chunk，或与其他模块一起组成异步 chunk |
| 被多个入口或异步模块共享 | 可能抽成共享 chunk，减少重复 |
| 同时被静态和动态导入 | 还需分析两条路径之间的关系，不能只凭 import 写法判断 |

### 同一模块既静态又动态导入

```javascript
// main.js
import { editor } from './editor.js';

export function getEditor() {
  return import('./editor.js');
}

editor.init();
```

`editor.js` 已是当前入口的静态依赖，因此这里的动态导入**无法再让它延迟加载**。但它最终位于入口 chunk 还是共享 chunk，仍取决于完整模块图与配置。

多入口场景下，共享模块也不会因为“第一个入口先扫描到”，就永远只归它所有。构建器需要保证每个入口都能正确引用共享代码。

### 拆包不是越细越好

路由级懒加载适合推迟非首屏功能；拆得过细则可能增加请求、加载瀑布和缓存管理成本。需要手动分组时，应先看构建报告，再结合首屏与缓存需求决定，例如在 Rollup 后端使用 `manualChunks`。

源码分析应对应版本：[Webpack 构建概念](https://webpack.js.org/concepts/)、[Vite HMR API](https://vite.dev/guide/api-hmr)、[Rollup 输出配置](https://rollupjs.org/configuration-options/)。
