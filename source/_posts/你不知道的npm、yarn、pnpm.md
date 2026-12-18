---
title: "你不知道的 npm、Yarn、pnpm"
date: 2026-12-18 10:29:11
categories:
  - [前端开发, 前端工程化]
tags:
  - npm
  - Yarn
  - pnpm
  - 依赖管理
description: 从依赖安装、锁文件和目录结构出发，对比 npm、Yarn PnP 与 pnpm，理解缓存、依赖隔离和选型边界。
---

npm、Yarn、pnpm 都能安装依赖、运行脚本和管理包。它们的关键区别，在于**如何解析依赖、存放文件，以及让运行时找到依赖**。

## 一次安装大致做什么？

```text
读取配置与 package.json → 结合锁文件解析依赖
→ 从缓存或 registry 获取包 → 校验并落盘 / 链接
→ 执行适用的安装脚本，更新必要的元数据
```

这些工作可能交错或并发进行，不同版本的具体顺序也不同。registry 是包的分发服务，缓存用于复用已获取的内容；缓存与锁文件解决的不是同一个问题。

下图是原笔记对 npm 常见安装路径的简化示意，实际行为还受命令、版本和配置影响：

![npm 安装与缓存流程示意](/images/posts/package-managers/01.png)

## npm：从深层嵌套到依赖提升

### 早期的嵌套结构

npm 早期主要把依赖放在各包自己的 `node_modules` 下。同一版本的包可能重复出现，目录很深时还可能遇到路径长度限制。

![早期 npm 的嵌套依赖示意](/images/posts/package-managers/02.png)

### 扁平化不等于完全没有嵌套

npm 3 开始广泛使用依赖提升：在版本约束允许时，将包放到较高层级以减少重复；冲突版本仍可能放在子目录。

被提升的间接依赖可能恰好被根项目直接导入，即“幽灵依赖”。它没有在当前包的 `package.json` 中声明，升级、换安装方式或发布后就可能消失。

**代码直接使用的包，应在所属包中显式声明。** 多版本共存本身是正常能力，真正需要避免的是错误依赖了不属于自己的包。

### 锁文件解决什么？

npm 5 引入 `package-lock.json`，记录解析出的依赖树、精确版本及适用的来源和完整性信息，减少版本范围带来的漂移。npm 7 加入 workspaces，并改变了 peer dependencies 的默认安装行为。

锁文件提高可重复性，但不保证跨操作系统、Node.js 版本和安装脚本环境得到完全相同的结果，也不保证依赖安全或相互兼容。

## Yarn：先区分 Classic 和现代版本

Yarn Classic（1.x）在早期 npm 的基础上推广了锁文件、并发获取与缓存体验，通常使用带依赖提升的 `node_modules`。

现代 Yarn（2 及以后）支持多种 linker，PnP 是其默认方案；也可以配置使用 `node_modules`。不能把“Yarn”一概等同于其中某种目录结构。

### PnP 如何找到依赖？

传统 Node.js 解析通常沿目录查找 `node_modules`。PnP 则在安装时生成 `.pnp.cjs` 等解析数据与运行时入口，记录哪些包可以依赖哪些包，以及包的位置。

```text
执行 import / require → PnP 解析层
→ 检查声明的依赖关系 → 定位缓存中的包 → 加载模块
```

通过 Yarn 启动脚本等方式，让运行环境加载相应的解析支持。包通常可以保留在压缩缓存中，原生模块或特殊包可能需要解包到 `.yarn/unplugged`；不是安装时“只生成一个文件”就完成全部工作。

PnP 能更严格地发现未声明依赖，但使用兼容性回退或特殊配置时也有边界。编辑器和部分工具需要额外适配。

### Zero-Installs 是什么？

Zero-Installs 是一种仓库管理策略：把运行所需的依赖缓存和解析文件纳入版本控制，让符合条件的项目在检出后无需再获取依赖。

通常需要按 Yarn 版本和项目设置配置本地缓存，提交 `.yarn/cache`、`.pnp.cjs`、锁文件及其他必要文件；不是把整个 `.yarn` 目录不加区分地上传。

它与 PnP 有关但不等同。涉及原生构建、平台差异或依赖更新时，仍可能需要安装或重建。是否采用，还要权衡仓库体积、代码审查和缓存校验方式。

## pnpm：内容寻址存储与依赖链接

pnpm 常见的隔离式 `node_modules` 布局，结合内容寻址存储、虚拟存储和链接，减少重复内容，同时保留声明的依赖关系。

### 先理解硬链接与符号链接

![硬链接与符号链接示意](/images/posts/package-managers/06.png)

- **硬链接**：多个目录项指向同一份文件数据，删除一个名字不会立即删除仍被其他硬链接引用的数据。它仍有目录项等开销，且通常不能跨文件系统。
- **符号链接**：独立记录目标路径，目标不存在时会失效。
- **reflink / 写时复制**：可在文件系统支持时共享数据块，修改时再复制相应内容。

pnpm 的实际文件导入方式受版本、配置和文件系统影响，可能采用硬链接、reflink 或复制，不能承诺所有平台都“完全不占额外空间”。

### 常见的目录结构

```text
node_modules/
├── foo → .pnpm/foo@1.0.0/node_modules/foo
└── .pnpm/
    ├── foo@1.0.0/node_modules/
    │   ├── foo/    # 从内容存储导入的包文件
    │   └── bar → ../../bar@1.0.0/node_modules/bar
    └── bar@1.0.0/node_modules/bar/
```

根目录暴露直接依赖，包内部通过链接访问它所声明的依赖。内容存储可跨项目复用相同文件；即使包的版本不同，其中内容相同的文件也可能复用。

下图按硬链接导入的常见配置展示安装过程，其他导入模式的文件复用方式会有所不同：

![pnpm 解析、复用存储并建立依赖链接的流程](/images/posts/package-managers/09.png)

这种结构减少了根项目意外访问间接依赖的机会，但 hoist 配置、兼容性处理等仍会影响隔离程度。pnpm 也不只是“给每个版本建一份硬链接”这么简单。

## 怎么保证团队安装一致？

| 工具 | 常用锁文件 | CI 中的常见命令 |
| --- | --- | --- |
| npm | `package-lock.json` | `npm ci` |
| Yarn Classic | `yarn.lock` | `yarn install --frozen-lockfile` |
| 现代 Yarn | `yarn.lock` | `yarn install --immutable` |
| pnpm | `pnpm-lock.yaml` | `pnpm install --frozen-lockfile` |

提交锁文件，统一包管理器与 Node.js 版本。`packageManager` 可记录工具版本，还需通过团队环境或 CI 真正落实。

CI 使用对应的严格安装命令，能在清单与锁文件不一致时尽早失败。不要在没有迁移计划时混用不同工具生成多套锁文件。

## 如何选型？

| 项目情况 | 优先考虑 |
| --- | --- |
| 已有项目运行稳定 | 延续当前工具，先评估迁移收益与兼容成本 |
| 希望贴近默认 Node.js 工具链 | npm，配合锁文件和 npm ci |
| 多项目复用依赖、workspace 协作 | pnpm，确认相关工具支持链接布局 |
| 希望更严格检查依赖边界 | 评估 Yarn PnP，并验证编辑器、构建工具和原生依赖 |

三者都提供缓存、锁文件和 workspace 等能力。安装速度取决于包数量、缓存冷热、磁盘、网络与版本，不能根据单张跑分图得出永久排名；企业项目也不天然只能选某一个工具。

组件库实践见 {% post_link React组件库搭建 %}，运行时的模块查找见 {% post_link JavaScript模块化与循环依赖 %}。

参考：[npm ci](https://docs.npmjs.com/cli/commands/npm-ci)、[Yarn PnP](https://yarnpkg.com/features/pnp)、[Yarn 缓存与 Zero-Installs](https://yarnpkg.com/features/caching)、[pnpm 存储动机](https://pnpm.io/motivation)、[pnpm 链接结构](https://pnpm.io/symlinked-node-modules-structure)。原笔记另参考了[安装原理浅析](https://juejin.cn/post/7174610043457765437)和[安装机制与缓存](https://juejin.cn/post/7060844948316225572)。
