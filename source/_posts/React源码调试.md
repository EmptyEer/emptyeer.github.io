---
title: "React源码调试"
date: 2026-12-18 10:26:23
categories:
  - [前端开发, React]
tags:
  - React
  - 源码阅读
  - Fiber
  - Hooks
description: 基于 React 18.3.1，以计数器为例串起首次渲染、Fiber 调度、状态更新与 Effect 执行流程。
---

本文基于 **React 18.3.1、客户端 createRoot**，以普通计数器为例阅读源码。不同构建、特性开关和更新优先级会影响调用路径，函数名以这一版本为准。

## 调试入口

```jsx
// main.jsx
import { createRoot } from 'react-dom/client';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(<App />);
```

```jsx
// App.jsx
import { useEffect, useState } from 'react';

export default function App() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    console.log('effect', count);
    return () => console.log('cleanup', count);
  }, [count]);

  return (
    <div>
      <button onClick={() => setCount(c => c - 1)}>减一</button>
      <span>{count}</span>
      <button onClick={() => setCount(c => c + 1)}>加一</button>
    </div>
  );
}
```

在开发构建中，使用 DevTools 的 Sources 搜索下文函数名并打断点；开启 source map，并确认 React 没有被加入忽略列表。若本地包经过预构建，可从调用栈进入对应的开发包。

示例未启用 StrictMode。启用后，开发环境可能额外调用组件和执行 Effect 的 setup → cleanup → setup，用于检查代码是否能安全重跑。

## 先区分三个对象

| 对象 | 作用 | 重点属性 |
| --- | --- | --- |
| ReactElement | 描述希望展示的界面，由 JSX 转换得到 | `type`、`key`、`props` |
| FiberNode | 保存某个组件或节点的渲染工作和状态 | `child`、`sibling`、`return`、`memoizedState`、`flags` |
| FiberRootNode | 管理整个根的更新与调度 | `current`、`finishedWork`、`callbackNode` |

`root.current` 指向**当前已提交树**的 HostRoot Fiber；`finishedWork` 保存准备提交的树。两者不要与页面上的根 DOM 容器混淆。

Fiber 通过 `child`、`sibling`、`return` 连接成树，通过 `alternate` 关联当前版本与工作版本。更新时通常复用这些对象，不是每次复制整棵树。

## 首次渲染：先计算，再提交

主线可以缩成：

```text
createRoot → root.render → updateContainer → scheduleUpdateOnFiber
→ ensureRootIsScheduled → performConcurrentWorkOnRoot
→ renderRootSync / renderRootConcurrent → commitRoot
```

### 1. createRoot：创建根与事件入口

- `createFiberRoot` 创建 FiberRootNode，并调用 `createHostRootFiber` 创建 HostRoot Fiber，建立相互引用，初始化根状态和更新队列。
- `markContainerAsRoot` 将 DOM 容器与根 Fiber 关联起来。
- `listenToAllSupportedEvents` 设置事件监听。React 主要在根容器上委托事件，但存在例外，例如 `selectionchange` 监听在 document 上，部分不冒泡事件在目标节点处理。

此时只是准备好了根，尚未把 `<App />` 挂到页面上。

### 2. root.render：把渲染需求放进队列

`updateContainer` 获取本次更新的 lane，创建包含 `{ element: <App /> }` 的 update，加入根的更新队列，再安排调度。

lane 是用于区分更新优先级的位标记。`ensureRootIsScheduled` 根据根上待处理的 lanes 复用、取消或创建调度任务。同步更新与普通 Scheduler 任务的安排方式不同。

### 3. Scheduler：决定何时执行工作

普通任务通过 `scheduleCallback` 进入 Scheduler。浏览器环境通常借助 MessageChannel 驱动工作循环，也存在其他环境的回退实现。

Scheduler 按任务到期时间等信息取出任务：有时间就执行，需要让出主线程就暂停；回调若返回续执行函数，则保留任务供下一轮继续。

**进入 `performConcurrentWorkOnRoot` 不代表一定分片渲染。** 它还会检查 lanes、是否过期及任务是否超时，再选择同步或并发路径。React 18.3.1 的常见默认配置下，首次普通更新可能进入 `renderRootSync`。

### 4. Render：构建本次结果

`prepareFreshStack` 准备工作树，`createWorkInProgress` 复用或创建根 Fiber 的工作版本。随后循环调用 `performUnitOfWork`：

```text
beginWork：处理当前 Fiber，继续向子节点走
completeWork：完成节点，尝试处理兄弟节点，否则返回父节点
```

重点断点如下：

| 函数 | 主要工作 |
| --- | --- |
| `beginWork` | 按 Fiber 类型分派到根、函数组件、DOM 节点等处理逻辑 |
| `updateHostRoot` | 处理根更新队列，取出接下来要渲染的 element |
| `mountIndeterminateComponent` | 本例首次执行 App，确定为函数组件并协调其返回内容 |
| `renderWithHooks` | 切换 Hooks dispatcher，执行组件，记录或读取 Hook 状态 |
| `reconcileChildren` | 根据新 children 创建、复用、删除或标记移动子 Fiber |
| `completeWork` | 首次挂载时创建 DOM 实例并组装子树；更新时准备必要的变更 |

`reconcileChildren` 的分支是：**当前 Fiber 没有旧版本时用 `mountChildFibers`，有旧版本时用 `reconcileChildFibers`。** 单元素、数组和文本会走不同的协调逻辑。

开发构建还可能在 `beginWork` 外包一层错误处理。阅读时先跟踪实际按 `tag` 分派的实现即可。

Render 阶段可以创建尚未插入页面的 DOM，但不会把本次结果提交到页面。并发渲染可能中断或重来，因此组件渲染过程必须保持纯粹。

### 5. Commit：把变更应用到页面

完成渲染后，经 `finishConcurrentRender` 等路径进入 `commitRoot`。主要分为：

1. **Before Mutation**：读取变更前的信息，例如类组件的 snapshot。
2. **Mutation**：执行 DOM 插入、更新、删除等操作。
3. **Layout**：运行 `useLayoutEffect` 的 setup、部分生命周期等工作。

Mutation 完成后、Layout 开始前，React 将 `root.current` 切换为本次完成的树。Commit 的 DOM 变更过程不会像并发 Render 那样分片让出。

跟踪首次插入可重点看 `commitMutationEffects` → `commitPlacement` → 容器插入方法。**React 提交 DOM 与浏览器把像素绘制到屏幕上，是两个步骤。**

## 点击按钮后，useState 如何更新？

```text
点击 → React 事件分发 → onClick → dispatchSetState
→ 加入更新队列 → 调度根 → 再次 Render → Commit
```

1. `useState` 挂载时创建 Hook、更新队列和绑定组件 Fiber 的 setter。
2. 点击触发 setter，`dispatchSetState` 创建 update，选择 lane 并入队。在满足条件时，React 会提前计算状态；若 `Object.is` 判断未变，可提前退出调度。
3. 本例普通点击更新通常具有同步优先级，通过同步队列及微任务等机制处理；其他来源的更新可能走 Scheduler。
4. 再次执行 App 时，更新阶段的 dispatcher 从 Hook 队列计算新 `count`，协调返回的元素。
5. 复用可复用的 Fiber 和 DOM，提交必要变更。本例主要修改 `<span>` 内的文本，不会重新创建所有 DOM。

调试时关注 `memoizedState`、Hook 的 `queue`、Fiber 的 `lanes` 和 `alternate`。函数组件的 `memoizedState` 指向 Hook 链表，不能直接当成一个普通 state 值。

## useEffect 何时执行？

`useEffect` 在 Render 阶段记录回调、依赖及副作用标记，**此时不执行回调**。更新时按 `Object.is` 逐项比较依赖，决定是否需要重跑。

提交后，Passive Effects 由 `flushPassiveEffects` 等路径处理：

```text
commitPassiveUnmountEffects：运行需要清理的旧 Effect
commitPassiveMountEffects：运行本次需要执行的新 Effect
```

对本例依次点击一次“加一”，可以观察到：

```text
首次挂载：effect 0
count 变为 1：cleanup 0 → effect 1
组件卸载：cleanup 1
```

Passive Effects 通常另行调度，但部分交互更新等场景会提前刷新。不能把 `useEffect` 理解为“保证在浏览器绘制之后执行”；需要在绘制前测量并调整布局时，考虑 `useLayoutEffect`。

## 源码定位

以下路径均相对于 [React v18.3.1](https://github.com/facebook/react/tree/v18.3.1/packages)：

- 根与事件：`react-dom/src/client/ReactDOMRoot.js`、`react-dom/src/events/DOMPluginEventSystem.js`。
- 根更新：`react-reconciler/src/ReactFiberReconciler.old.js`。
- 调度与工作循环：`react-reconciler/src/ReactFiberWorkLoop.old.js`、`scheduler/src/forks/Scheduler.js`。
- Fiber 协调：`react-reconciler/src/ReactFiberBeginWork.old.js`、`ReactChildFiber.old.js`。
- Hooks 与提交：`react-reconciler/src/ReactFiberHooks.old.js`、`ReactFiberCommitWork.old.js`。

部分构建选择对应的 `.new.js` 实现。先确认本地调用栈使用哪套文件，再跟断点；不要混用不同 React 版本的调用链。
