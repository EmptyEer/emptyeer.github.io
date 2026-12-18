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
description: 基于 React 18.3.1 跟踪首次渲染流程，梳理 Fiber、任务调度、useState 更新与 useEffect 执行过程。
---

版本18.3.1

## 组件代码
```javascript
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

createRoot(document.getElementById('root'))
.render(
    <App />
)

```

```javascript
import { useState } from 'react'

function App() {
  const [count, setCount] = useState(0)

  return (
      <div>
        <button onClick={() => {
          setCount(count - 1)
        }}>reduce</button>
        {count}
        <button onClick={() => {
          setCount(count + 1)
        }}>
            add
        </button>
      </div>
  )
}

export default App

```

## 初次构建完整流程图
<!-- 这是一张图片，ocr 内容为： -->
![](/images/posts/react-source-debugging/01.jpeg)

## 函数解析
### createFiberRoot
创建了FiberRootNode和根节点的FIberNode

+ FiberRootNode 是整个 Fiber 树的根节点，它包含了当前渲染树根的 FiberNode
+ 通过 current 属性指向当前正在渲染的 Fiber 树
+ 通过 finishedWork 属性指向已经完成渲染的 Fiber 树

它负责管理整个渲染树的状态、调度更新、处理并发渲染，并提供各种高级特性支持。它是 React 实现高效渲染和复杂功能的基础。

### createHostRootFiber
new 了一个 FiberNode 用于组成 Fiber 树，赋给 root.current 作为根节点的 Fiber，然后将 root 赋给 FiberNode.stateNode。初始化该 Fiber 的 memoizedState 和 updateQueue。

每个 FiberNode 代表一个 React 组件或 DOM 节点，通过 child、sibling 和 return 属性构建组件树结构。

FiberNode属性：

+ 状态管理：
    - memoizedState 存储组件的状态
    - memoizedProps 存储组件的属性
    - updateQueue 管理状态更新队列
+ 渲染控制：
    - tag 标识节点类型（如函数组件、类组件、DOM 节点等）
    - lanes 表示优先级
    - mode 控制渲染模式（如严格模式、并发模式等）
    - flags 标记需要执行的副作用

### markContainerAsRoot
将根节点的 FiberNode 赋值给 container 一个特殊的节点属性，与实际的 dom 绑定

### listenToAllSupportedEvents
在 root 节点上监听所有事件，除 selectionchange 事件是在 document 上监听，因为它不会冒泡，所以需要单独处理。

### updateContainer
页面首次渲染的时候会执行，主要是获取优先级，生成 update 对象，并将 update.payload 赋值`{ element }`element 是`<App />`，然后将 update 对象添加进更新队列。

### ensureRootIsScheduled
为根节点创建 task，将创建的 task 赋给 root.callbackNode。每个根节点仅有一个任务；如果已有任务被安排，我们将检查确保现有任务的优先级与该根节点接下来要处理的任务的优先级相同。此功能在每次更新时以及在退出任务之前都会被调用。

### Scheduler_scheduleCallback
创建新的 scheduleTask，放入全局的 taskQueue 中，task 包含之前的回调 performConcurrentWorkOnRoot

+ 接着调用 requestHostCallback，给全局的 scheduledHostCallback 赋值 flushWork 函数。
+ 接着调用 schedulePerformWorkUntilDeadline，使用 MessageChannel 发出了一个消息，使用同一个 MessageChannel 进行监听，监听回调是 performWorkUntilDeadline。

### performWorkUntilDeadline
调用 scheduledHostCallback（flushWork），执行 workLoop

### workLoop
+ 从 taskQueue 中按顺序取出一个 task。
+ 如果 task 存在并且调度没有暂停，开始循环。
+ 如果当前 task 没到期并且没有时间片剩余或者需要让出主线程，则跳出循环，等待下次调度。
+ 如果当前 task 有回调，则执行回调，如果回调返回了一个新的回调，说明任务没有执行完，挂到当前任务上。如果没有新回调，说明任务完成，从 taskQueue 移除。
+ 如果当前 task 没有回调，则直接移除。
+ 然后获取下一个任务继续循环。

这里执行的是 performConcurrentWorkOnRoot。

### performConcurrentWorkOnRoot
每个并发任务的入口点，获取 lanes 优先级，根据优先级决定并发，还是同步渲染节点。（由于是第一次渲染页面，lanes 是16，同步渲染）

### renderRootSync
1. 调用 pushDispatcher 给全局 ReactCurrentDispatcher.current  赋值 ContextOnlyDispatcher，里面包含了 hooks，并返回当前的 ContextOnlyDispatcher，dispatcher 用于后续 hooks 的调用和管理。
2. 调用 prepareFreshStack，然后调用 createWorkInProgress 创建了一个新的 FiberNode，将原来的 FiberNode 的属性同步到新的 FiberNode，然后新的 FiberNode.alternate 指向旧的 FiberNode，旧的 FiberNode.alternate 指向新的 FiberNode。 将新的 FiberNode 赋值给全局的 workInProgress。
3. 执行 workLoopSync，开始循环处理 workInProgress。

### performUnitOfWork
调用 beginWork 执行工作单元，参数依次是：原来的 FiberNode， workInProgress（新 FiberNode），优先级。然后将 memoizedProps 更新为 pendingProps，然后判断 next 是否为空，为空则完成当前的 work，调用 completeUnitOfWork；不为空则将 workInProgress 赋值为 next，然后重复之前的 workLoop。（这里的 next 是 beginWork 返回的子 FiberNode）

### beginWork
非真实的 beginWork 函数，创建了一个新的 FiberNode 作为 workInProgress 的副本，同步了 workInProgress 的属性，如果 beginWork 出错了，使用这个副本进行重置。调用原始的 beginWork，如果有新的 FiberNode，则返回。

next1：创建了一个新的 FiberNode 作为 nextChildren 的副本，同步了 nextChildren 的属性。

### 原始的 beginWork
根据 tag 调用对应的更新节点的方法，这里介绍几个常用的

+ 0：updateFunctionComponent 更新函数组件
+ 1：updateClassComponent 更新类组件
+ 2：mountIndeterminateComponent 挂载不确定的组件
+ 3：updateHostRoot 更新原生根节点
+ 5：updateHostComponent 更新原生 Dom 组件
+ 6：updateHostText 更新原生文本节点
+ 16：mountLazyComponent 挂载懒加载组件
+ .......

初次调用是更新根 FiberNode，所以调用 updateHostRoot，第二次调用 mountIndeterminateComponent，返回新的 FiberNode。第三次调用 updateHostComponent。

### updateHostRoot
调用 processUpdateQueue 遍历处理组件更新队列中的更新，更新当前 FiberNode 的 memoizedState，表示接下来的最新状态。从新状态中获取 nextChildren，这里指 <App/>。这里有对之前的状态中的 nextChildren，如果新旧子节点相同则调用 bailoutOnAlreadyFinishedWork，没有则调用 reconcileChildren，其实就是避免重新渲染。返回 workInProgress.child。

### reconcileChildren
如果当前 workInProgress 原来没有 FiberNode，则调用 reconcileChildFibers 解析 nextChildren 并赋值给 workInProgress.child，如果有 FiberNode，则调用 mountChildFibers。通过这两个函数解析得到 FiberTree。

### reconcileChildFibers
根据 nextChild.$$typeof 调用不同节点渲染时的 reconcile，最后返回该 FiberNode。

### reconcileSingleElement
根据 element.type 调用不同的创建 Fiber 的方法，这里调用 createFiberFromElement；然后调用 createFiberFromTypeAndProps，根据 type 的的类型或值判断，如果明确知道是什么 React 节点类型，调用对应的方法创建 Fiber，如果不知道，则调用 createFiber，给 <App/> 组件创建了一个 FiberNode，该 FiberNode 的 returnFiber 指向当前的 workInProgress，并返回该 FiberNode。

### placeSingleChild
标记需要插入到 Dom 的新节点，标记 flags 为 2，继续返回该节点。

---

### mountIndeterminateComponent
为什么是不是直接调用 updateFunctionComponent，主要是统一逻辑，性能优化，类型判断只在必要时才进行。

+ 调用 renderWithHooks，根据执行环境赋值 ReactCurrentDispatcher.current，执行 App 组件函数，通过 jsxWithValidation -> jsxDEV 解析 jsx 的 html，得到 App 组件的 return 对象，这个就是正常解析 jsx 生成的 ReactElement 对象，有个 _owner 属性指向当前的 FiberNode，返回该对象。
+ 根据返回的 value 类型判断是类组件还是函数组件，然后更新 FIberNode.tag。
+ 调用 reconcileChildren 解析 value，单个子节点同之前的逻辑，得到组件最外层 dom 的 FIberNode。

---

### updateHostComponent
因为当前函数组件 return 的最外层是原生的 div，所以调用这个。由于该 div 内部有多个 child，所以接下来调用 reconcileChildrenArray。如果 children 是 text 文件节点，则将 nextChildren 置为 null。

### reconcileChildrenArray
循环每个 child，通过 createChild 给每个 子节点创建 FIberNode，并更新 sibling，表示兄弟节点关系，然后返回第一个子节点。最后创建完的 FiberNode 的 next 为空，表示没有需要的 work 了，执行 completeUnitOfWork

### completeUnitOfWork
反向循环尝试完成当前工作单元，然后移动到下一个同级工作单元。如果没有兄弟节点，则返回到父 Fiber，直到完成根节点的工作单元，然后结束 workLoopSync -> renderRootSync

### completeWork
调用 createInstance 根据 FiberNode，pendingProps 创建 dom 实例。把 dom 实例赋值给 FiberNode.stateNode 

---

finishConcurrentRender（react-reconciler -> ReactFiberWorkLoop.old.js）根据 renderRootSync 的 exitStatus 执行对应的逻辑。

commitRoot（react-reconciler -> ReactFiberWorkLoop.old.js）

commitRootImpl（react-reconciler -> ReactFiberWorkLoop.old.js）

commitMutationEffects（react-reconciler -> ReactFiberCommitWork.old.js）

commitMutationEffectsOnFiber（react-reconciler -> ReactFiberCommitWork.old.js）

+ 处理不同类型的 Fiber 节点的 DOM 变更
+ 递归处理子节点的变更
+ 处理各种副作用（effects）

commitReconciliationEffects（react-reconciler -> ReactFiberCommitWork.old.js）

commitPlacement（react-reconciler -> ReactFiberCommitWork.old.js）

insertOrAppendPlacementNodeIntoContainer（react-reconciler -> ReactFiberCommitWork.old.js）通过 FIberNode 的 stateNode，以及 child 递归调用 insertOrAppendPlacementNodeIntoContainer，最后 appendChildToContainer 将 dom 插入 root dom 节点

---

react事件利用事件委托将事件都委托到根节点，然后再处理。

1. 首先在 root 节点绑定所有支持的事件
2. dispatchEvent
3. dispatchEventWithEnableCapturePhaseSelectiveHydrationWithoutDiscreteEventReplay：在启用捕获阶段分阶段执行事件调度，且不进行离散事件回放的情况下执行事件处理。
4. findInstanceBlockingEvent：检查事件是否被阻塞，并返回阻塞的原因。主要用于处理 Suspense 和服务器端渲染场景
5. getClosestInstanceFromNode：获取 target 上面的 FiberNode
6. getNearestMountedFiber：判断 target 是否是最近的并且已经挂载的 dom 并返回结果
7. dispatchEventForPluginEventSystem

## useState状态更新
1. 当调用`setState()`时，实际上会触发`dispatchSetState`方法。此方法为当前Hook的状态生成一个新的update对象。随后，系统将计算新的状态值，并将其与现有状态进行比较。如果新旧状态一致，则流程终止，避免不必要的重新渲染。若状态发生变化，系统将更新该Hook对应的queue对象，并将新的queue对象加入到concurrentQueue中。这里的queue对象负责存储针对特定Hook的所有状态变更请求。
2. 接下来，通过调用`scheduleUpdateOnFiber`函数来安排更新任务。此过程包括使用`ensureRootIsScheduled`确保根节点被正确地调度进处理队列。随后，利用`scheduleMicrotask`实现异步执行机制。在syncQueue中提取待处理的更新项并通过`performSyncWorkOnRoot`函数执行。之后的过程类似于首次渲染：从根节点出发，采用深度优先遍历的方式，通过`workLoopSync`和`performUnitOfWork`函数逐层检查每个节点的属性（props）、状态（state）及上下文（context）。一旦发现任何变动，即创建相应节点的新副本并作出必要更新；反之，若无变化，则直接跳过当前节点以提高效率。
3. 最终阶段与初次渲染相同，通过`completeWork`函数为经过更新后的fiber节点生成DOM元素，并将其设置为fiber的`stateNode`属性。随后执行提交操作，完成页面的最终渲染。

## useEffect
1. 在首次构建Fiber时，执行到useEffect，为当前的fiber创建了一个updateQueue，里面包含了useEffect的回调函数，后续执行effects的时候会用到。
2. 在commit阶段，在commitMutationEffects之前，检测到有Passive Effects后，通过`scheduleCallback`立即创建了一个异步任务，意味着useEffect的任务是在渲染之前创建的，在页面渲染之后再执行的，这样做的目的是为了不阻碍渲染。
3. flushPassiveEffects执行useEffect回调的入口函数，调用flushPassiveEffectsImpl异步执行所有Passive Effects。
4. 核心：
    1. commitPassiveUnmountEffects：执行useEffect的清理函数（cleanup）
    2. commitPassiveMountEffects：执行useEffect的回调函数
5. 从根节点开始，深度遍历子节点判断是否有要执行的effects，直到找到要执行的最后一个子节点。
6. commitPassiveMountEffects_complete：再次确认并调用commitPassiveMountOnFiber执行，在这里进行兄弟子节点的循环。
7. commitPassiveMountOnFiber：根据节点的tag执行不同的逻辑。
8. commitHookEffectListMount：从节点fiber获取updateQueue，获取回调函数并执行，如果有状态的变化，则和useState状态更新的逻辑一致。

