---
title: "create-react-app 源码流程分析"
date: 2026-12-18 10:29:13
categories:
  - [前端开发, 前端工程化]
tags:
  - React
  - 源码阅读
  - CLI
  - Node.js
description: 基于 CRA 5.0.1，跟踪命令入口、参数解析、依赖安装和模板初始化，理解 Node.js 脚手架的工作方式。
---

**本文分析 create-react-app v5.0.1，作为历史源码阅读笔记。** React 官方已于 2025 年宣布弃用 CRA，新项目应根据需求选择当前维护的框架或构建工具。这里关注的是脚手架如何工作，而非推荐继续使用 CRA 创建新项目。

## 先区分三个包

| 包 | 职责 |
| --- | --- |
| `create-react-app` | 解析命令、检查目录、安装核心依赖、调用初始化逻辑 |
| `react-scripts` | 提供启动、构建、测试配置，以及项目初始化脚本 |
| `cra-template` / `cra-template-typescript` | 提供模板文件和模板需要的包配置 |

`eslint-config-react-app` 等是相关配套包，不是命令入口。模板也不会直接变成项目的运行时依赖集合，而是先参与初始化，再移除模板包。

## 总体流程

```text
命令入口 → 解析参数 → 检查项目名与目录
→ 写入初始 package.json → 解析脚本和模板包
→ 安装核心依赖 → 调用 react-scripts/scripts/init.js
→ 合并配置、复制模板 → 安装模板依赖、移除模板包
→ 尝试初始化 Git 并打印使用说明
```

![CRA 创建项目的总体流程](/images/posts/cra-source/01.jpeg)

图中模板配置的读取，在本文版本主要对应 `template.json` 的 `package` 字段，不是直接照搬模板包自身的 `package.json`。Git 初始化、提交也有条件判断，并非每次都会执行。

## 1. 命令为什么能直接执行？

npm 包通过 `package.json` 的 `bin` 声明命令入口，例如：

```json
{
  "bin": {
    "create-react-app": "./index.js"
  }
}
```

入口脚本第一行是解释器声明，必须位于文件开头：

```javascript
#!/usr/bin/env node
```

包管理器安装命令包时会创建相应的链接或启动包装。终端输入命令后，找到入口文件，再由 Node.js 执行；本地开发自己的 CLI 时可以用 `npm link` 调试。

CRA 的 `packages/create-react-app/index.js` 先检查 Node.js 环境，再调用 `createReactApp.js` 中的 `init()`。

## 2. init：解析项目名与选项

CRA 5.0.1 使用 Commander 声明项目目录及选项，关键参数包括：

| 参数 | 作用 |
| --- | --- |
| `<project-directory>` | 要创建的项目目录 |
| `--template` | 选择模板，例如 typescript |
| `--scripts-version` | 选择 react-scripts 的版本或替代包 |
| `--verbose` | 输出更多日志 |

历史命令形式例如 `create-react-app demo --template typescript`；原笔记中的 `--scipts-version` 应为 `--scripts-version`。

解析完成后进入 `createApp()`。Commander 不同大版本的参数读取接口有差异，阅读时应对照仓库锁定的版本，不能因为 CRA 使用旧版就推断“旧版更稳定”。

## 3. createApp：安全地准备目录

主要工作是：

1. 解析目标绝对路径，获取实际应用名。
2. 验证项目名及目标目录是否适合初始化，避免覆盖冲突文件。
3. 写入初始 `package.json`，包含 name、version、private 等字段。
4. 准备包管理器与环境，再调用 `run()`。

初始清单大致如下：

```json
{
  "name": "demo",
  "version": "0.1.0",
  "private": true
}
```

目录检查不是可以省略的细节。脚手架会写入和删除文件，必须区分本次生成的内容与用户原有数据，失败清理也不能直接删除整个目标目录。

## 4. run 与 install：解析并安装依赖

`run()` 负责协调流程，`install()` 才负责启动包管理器安装。不要把两者都叫作同一个“安装函数”。

| 函数 | 主要工作 |
| --- | --- |
| `getInstallPackage` | 解析 react-scripts 的版本或替代包地址 |
| `getTemplateInstallPackage` | 将模板参数转换为待安装的包或地址 |
| `getPackageInfo` | 取得后续需要的包名与版本信息 |
| `install` | 选择 npm / Yarn，组织参数并启动安装子进程 |

待安装的核心依赖包括 react、react-dom、脚本包，以及受该版本支持的模板包。包管理器选择还涉及启动环境与回退逻辑；不能因为命令用了 npx，就推断后续所有步骤一定使用 npm。

npm 分支使用 `install --save --save-exact` 等参数，并通过 `cross-spawn` 执行。`stdio: 'inherit'` 让用户直接看到安装日志，子进程退出码决定是否继续。

**只调用 spawn 不等于安装成功。** Promise 包装必须在成功退出时 resolve，失败时 reject，否则可能一直等待或错误地继续初始化。

## 5. executeNodeScript：切换到初始化脚本

核心依赖安装完后，CRA 开启 Node.js 子进程，执行脚本包的 `scripts/init.js`。参数以 JSON 数据传入，初始化逻辑与创建器分离。

下面用 Node.js 标准库展示这一机制，不是 CRA 原文的逐行复制：

```javascript
const { spawn } = require('node:child_process');

function executeNodeScript(source, data) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ['-e', source, '--', JSON.stringify(data)],
      { stdio: 'inherit' },
    );
    child.once('error', reject);
    child.once('close', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`子进程失败：${signal || code}`));
    });
  });
}
```

`process.execPath` 是当前 Node.js 可执行文件，`-e` 表示执行一段代码，`--` 后的数据供脚本读取。这里的 source 必须来自可信程序代码；用户输入通过参数传递，不能拼进 shell 命令或可执行源码。

CRA 原函数还传入了工作目录和额外 Node.js 参数；阅读时应区分机制示例与原实现。

## 6. react-scripts/scripts/init.js：让空目录成为项目

初始化脚本从模板的 `template.json` 读取配置，按允许的字段合并或替换应用配置，主要包括：

- 写入 start、build、test、eject 等 scripts，并合并适用的模板配置。
- 设置 browserslist 等默认字段，补齐模板所需依赖。
- 将模板的 `template/` 目录复制到项目中，处理 README、gitignore 等文件。
- 按条件初始化 Git，安装模板依赖，移除临时模板包。
- 打印后续启动、构建和测试指令。

只安装完 react 和 react-scripts 时，项目还不等于已经可用；还需要入口源码、HTML 等模板内容和配置。

`eject` 会把隐藏的配置与相关构建依赖展开到项目中，难以回退，不应当作日常配置开关随意使用。

## 从 CRA 能学到什么？

脚手架的主干并不复杂：**命令入口、参数解析、文件操作、子进程与模板组装**。真正需要认真处理的是名称与目录校验、失败退出、跨平台执行，以及对用户已有文件的保护。

CRA 把创建器、构建脚本和模板分开，便于各自维护；它也将大量构建配置隐藏在 react-scripts 内，定制和升级成本需要由项目承担。

源码定位：[create-react-app v5.0.1](https://github.com/facebook/create-react-app/tree/v5.0.1/packages/create-react-app)、[react-scripts 初始化脚本](https://github.com/facebook/create-react-app/blob/v5.0.1/packages/react-scripts/scripts/init.js)。项目现状见 [React 官方弃用公告](https://react.dev/blog/2025/02/14/sunsetting-create-react-app)。构建过程另见 {% post_link Webpack与Vite原理 %}。
