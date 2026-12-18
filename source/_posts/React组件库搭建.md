---
title: "React 组件库搭建"
date: 2026-12-18 10:29:10
categories:
  - [前端开发, 前端工程化]
tags:
  - React
  - 组件库
  - dumi
  - pnpm
description: 用 dumi 与 father 建立最小 React 组件库，再按需要引入 workspace、任务编排与版本管理。
---

组件库把常用 UI 和交互封装成可复用组件，配合统一的设计规范、文档和测试，减少多个项目的重复实现。它能降低维护成本，但“封装成库”并不自动意味着质量可靠。

## 先明确需要哪些工具

| 工具或方案 | 负责什么 | 何时需要 |
| --- | --- | --- |
| pnpm | 安装依赖、运行脚本 | 项目初始化时 |
| dumi | 组件文档、交互示例与本地预览 | 组件开发时 |
| father | 生成可分发的 JavaScript 和类型声明 | 构建组件包时 |
| ESLint、Prettier | 代码检查与格式统一 | 团队协作时 |
| Jest 等测试工具 | 验证组件行为与回归 | 有需要保障的交互时 |
| pnpm workspace | 管理同一仓库中的多个包及其依赖 | 确实拆成多个包后 |
| Turborepo | 编排多个包的任务、复用构建缓存 | 多包任务耗时明显时 |
| Changesets | 记录变更、管理版本和发布计划 | 需要规范版本发布时 |

Monorepo 是把多个相关项目放在同一仓库的组织方式，workspace 是包管理器提供的配套机制。**只有一个组件包时，先把开发、文档和构建跑通，不必一次配齐所有工具。**

father 的实现随版本变化。例如 father 4 的 ESM / CommonJS 产物采用 Bundless 构建，UMD 采用基于 Webpack 的 Bundle 构建，不能笼统地说它“基于 Rollup”。

## 用 dumi 创建最小项目

以下沿用原笔记的 **create-dumi 2.4.14 React Library 模板**。固定的是生成器版本，生成项目内的依赖范围仍需通过锁文件固定；这不是对当前最新版本的推荐。

```sh
mkdir my-components
cd my-components
npx create-dumi@2.4.14
```

交互时选择：

| 配置项 | 示例 |
| --- | --- |
| Template type | React Library |
| NPM client | pnpm |
| NPM package name | `@example/ui`，正式发布前改为自己有权限的名称 |
| Description、Author | 按项目填写 |

有 scope 的 npm 包名格式为 `@scope/name`，不能写成没有 `@` 的 `my-components/lib`。

如果生成器尚未完成依赖安装，执行 `pnpm install`；然后启动文档开发服务：

```sh
pnpm start
```

使用模板要求且仍受支持的 Node.js 环境，并提交生成的锁文件。旧模板依赖与新环境可能有兼容问题，升级时以相关工具的迁移文档为准。

## 分清源码、组件产物与文档产物

该模板的主要结构可以简化为：

```text
my-components/
├── src/
│   ├── Foo/           # 示例组件及其演示文档
│   └── index.ts       # 对外导出
├── docs/              # 文档页面
├── .dumirc.ts         # 文档站配置
├── .fatherrc.ts       # 组件构建配置
└── package.json
```

在 `src/index.ts` 导出组件，使用方才能从包入口导入。模板中的 `.fatherrc.ts` 将 ESM 产物输出到 `dist`：

```typescript
import { defineConfig } from 'father';

export default defineConfig({
  esm: { output: 'dist' },
});
```

两个构建命令用途不同：

```sh
pnpm build       # father 构建组件包
pnpm docs:build  # dumi 构建文档站
```

组件包供其他项目安装，文档站供人阅读和体验，二者不能混为一个产物。

## 发布前至少检查什么？

1. **入口与类型**：`module`、`types` 等字段与实际产物一致，只声明真正支持的模块格式。
2. **React 依赖**：用 `peerDependencies` 声明支持范围，本地开发另配开发依赖，并检查构建产物未意外打入另一份 React。
3. **包内容**：该模板用 `files` 限定 `dist`，样式、图片等额外资源也要按实际情况包含。
4. **行为与可访问性**：验证交互、键盘操作、焦点和必要的辅助属性，文档示例应能真实运行。
5. **版本与消费验证**：记录变更，在独立消费项目中验证安装、导入、样式和类型检查。

可以先用 `npm pack --dry-run` 检查准备打包的文件，再决定发布。模板提供了默认 peer 范围，但它不等于已经替你验证了所有 React 版本。

## 何时再扩展为 Monorepo？

组件、图标、工具函数等需要独立版本和独立消费时，再拆成多个包。workspace 负责本地包关系，Changesets 管版本，Turborepo 管任务编排；不要因为它们经常一起出现，就认为搭组件库必须全用。

包管理器原理见 {% post_link 你不知道的npm、yarn、pnpm %}。进一步阅读：[dumi](https://d.umijs.org/)、[father](https://github.com/umijs/father)、[Changesets](https://github.com/changesets/changesets)。
