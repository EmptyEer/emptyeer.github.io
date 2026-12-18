---
title: "前端面试题(React)"
date: 2026-12-18 10:28:54
categories:
  - [前端开发, React]
tags:
  - React
  - 前端面试
description: 以 React 18 为基准，简明整理组件、Hooks、状态更新、key 与性能优化，并澄清常见误区。
---

本文以 **React 18 和 createRoot** 为基准。回答先说核心结论，再补充适用条件；旧版本差异单独说明。

## React 是什么？与 Vue 有什么区别？

React 是构建用户界面的 JavaScript 库，核心是**组件化、声明式 UI 和单向数据流**：组件根据 props 和 state 描述界面，React 负责把更新应用到宿主环境。

| 维度 | React | Vue |
| --- | --- | --- |
| 界面描述 | 常用 JSX，使用 JavaScript 组织渲染逻辑 | 常用模板，也支持 JSX |
| 更新机制 | 状态更新触发渲染，再协调新旧结果 | 基于响应式依赖追踪安排更新 |
| 逻辑复用 | 自定义 Hooks、组件组合 | 组合式函数、组件组合 |
| 配套能力 | 路由等通常通过生态或框架提供 | 也有路由、状态管理等配套生态 |

两者都支持组件化和父子单向 props。Vue 的 `v-model` 是便捷的数据绑定接口，不能据此把两个框架概括成“双向对单向”。

### React、Vue 与 MVC / MVVM 有什么关系？

- **MVC**：Model 管数据和业务，View 展示界面，Controller 处理输入并协调更新。
- **MVVM**：ViewModel 暴露视图需要的数据和操作，通过绑定连接 View 与 Model。

Vue 常用 MVVM 来解释，但框架不等于完整的应用架构。React 的 Hooks 可承载部分视图逻辑，也不因此自动构成 ViewModel；是否采用 MVVM，要看项目如何划分职责。

## 什么是虚拟 DOM？Fiber 又是什么？

虚拟 DOM 是用 JavaScript 对象描述界面的方式，并非真实 DOM 的完整副本。

```text
状态变化 → 计算新的元素描述 → 协调新旧结果 → 提交必要的 DOM 变更
```

它让声明式更新和跨宿主渲染更容易实现，但仍有创建对象、比较和调度的成本，**不保证比手写 DOM 操作更快**。

Fiber 是 React 管理组件工作、状态和优先级的数据结构。它让 Render 阶段的工作可以拆分、暂停和重试；Fiber 调度与 diff 规则是相关但不同的概念。

## React 组件有哪些生命周期？

类组件的常用生命周期：

| 阶段 | 常用方法 |
| --- | --- |
| 挂载 | `constructor` → `render` → `componentDidMount` |
| 更新 | `shouldComponentUpdate` → `render` → `getSnapshotBeforeUpdate` → `componentDidUpdate` |
| 卸载 | `componentWillUnmount` |

`getDerivedStateFromProps` 也会在挂载和更新时参与，但只适合少数需要从 props 派生状态的场景。`shouldComponentUpdate` 是性能优化手段，不负责业务正确性。

函数组件每次渲染都会重新执行函数体。Effect 用于同步外部系统，不与类生命周期逐项等价：

- `useEffect(fn)`：每次提交后运行。
- `useEffect(fn, [])`：挂载后运行，卸载时清理；重新挂载仍会运行。
- `useEffect(fn, [value])`：挂载后运行，之后依赖变化时先清理旧 Effect，再运行新 Effect。

开发环境 StrictMode 会额外执行 setup → cleanup → setup，用于检查清理是否完整。`useMemo` 和 `useCallback` 也不能代替 `shouldComponentUpdate`。

## props 和 state 有什么区别？

| 维度 | props | state |
| --- | --- | --- |
| 来源 | 父组件传入 | 组件自身管理 |
| 用途 | 配置、数据和回调 | 交互过程中需要记住的数据 |
| 更新 | 由拥有该数据的父组件更新 | 通过 setter、dispatch 或类组件的 setState 更新 |

对当前这次渲染，两者都应视为只读快照。更新对象或数组时创建新值，避免直接修改已有数据；子组件想修改父级数据，应调用父级传入的回调。

## 常用 Hooks 有哪些？

| Hook | 用途 | 注意点 |
| --- | --- | --- |
| `useState` | 保存简单状态 | 依赖上次状态时用函数式更新 |
| `useReducer` | 集中处理较复杂的状态转换 | reducer 必须纯粹，不会天然提高性能 |
| `useEffect` | 同步订阅、连接等外部系统 | 写全响应式依赖，成对清理 |
| `useLayoutEffect` | 绘制前测量或调整布局 | 会阻塞绘制，按需使用 |
| `useContext` | 读取最近 Provider 的值 | Provider 值变化会通知使用者 |
| `useRef` | 保存 DOM 引用或不参与渲染的可变值 | 修改 `current` 不触发渲染 |
| `useMemo` | 缓存计算结果 | 用于优化，不能依赖它保证语义 |
| `useCallback` | 在依赖未变时复用函数引用 | 不会阻止所在组件执行 |

Hooks 应在函数组件或自定义 Hook 顶层调用，不能放进条件、循环或普通回调。React 18 依靠稳定的调用顺序对应每次渲染的 Hook 状态。

### useState、useEffect、useContext 的原理是什么？

- **useState**：Hook 状态记录在组件 Fiber 上；setter 将更新入队，后续渲染处理队列得到新状态。
- **useEffect**：渲染时记录回调和依赖，提交后按需执行清理与 setup，不在渲染时执行副作用。
- **useContext**：读取最近 Provider 的值并记录依赖，Provider 值变化时安排相关消费者更新。`memo` 不能阻止组件接收它所使用的 Context 更新。

完整调用链见 {% post_link React源码调试 %}。

## key 有什么作用？为什么不推荐数组索引？

`key` 帮助 React 在**同级节点**间识别身份。结合元素类型，React 决定复用还是重建组件，从而保留或重置状态。

```jsx
items.map(item => <Row key={item.id} item={item} />)
```

使用稳定的业务 ID。列表插入、删除或排序时，索引代表的位置会变，可能让输入值等内部状态跟着位置走，归属到错误的数据项。

完全静态、顺序固定的列表可以用索引。不要在渲染时生成随机 key，它会导致反复卸载、挂载。`key` 也不会作为普通 prop 传给组件，更不会单独阻止重新渲染。

## 什么是高阶组件（HOC）？

HOC 是“接收组件并返回新组件的函数”，用于复用包装逻辑、注入 props 或控制展示：

```jsx
function withLoading(Component) {
  return function WithLoading({ loading, ...props }) {
    return loading ? <p role="status">加载中…</p> : <Component {...props} />;
  };
}
```

在组件外创建包装结果，避免每次渲染生成新的组件类型。复用状态逻辑时通常可用自定义 Hook；需要包装组件结构或对接已有库时，HOC 仍适用。前端展示控制不能替代服务端权限校验。

## setState 是同步还是异步的？

更准确的说法是：**setter 安排一次更新，不会修改当前渲染里已经拿到的 state。** setter 不返回可等待的 Promise，实际提交时机受批处理与调度影响。

```jsx
const [count, setCount] = useState(0);

function handleClick() {
  setCount(count + 1);
  setCount(count + 1);
  console.log(count); // 本次渲染的旧值；若原来是 0，下一次通常是 1
}
```

两次计算都使用同一份快照。要在一次事件中累加两次，应写：

```jsx
setCount(c => c + 1);
setCount(c => c + 1);
```

- **React 18 + createRoot**：默认也对 Promise、定时器和原生事件中的多次更新进行批处理。
- **React 17 及更早的常见用法**：React 事件和生命周期内会批处理，定时器、Promise 等回调中通常不自动批处理。但函数组件闭包里的旧值不会因此变成新值。
- **flushSync**：少数需要立即读取更新后 DOM 的场景，可强制刷新相关更新。它有性能成本，也不会改变当前闭包里的变量。

另一个区别：类组件 `this.setState({ ... })` 浅合并对象；`useState` 的 setter 替换整个状态值。

## React 如何优化性能？

先用 React DevTools Profiler 和浏览器 Performance 确认瓶颈，再选择手段：

1. **缩小更新范围**：状态尽量靠近使用它的组件，避免不必要的全局状态和 Effect 连锁更新。
2. **减少昂贵渲染**：对确有开销的组件用 `memo`，必要时用 `useMemo`、`useCallback` 保持相关结果或 props 引用稳定。
3. **减少一次处理的数据量**：长列表用虚拟列表，重计算按需缓存或移到 Worker。
4. **减少首屏资源**：通过 `lazy`、`Suspense` 和动态 `import()` 按路由或功能加载。
5. **保持交互响应**：合适时使用 `startTransition`、`useDeferredValue` 降低非紧急更新的优先级；它们不会让计算本身变快。

稳定 key 用于正确复用身份，防抖和节流用于控制调用频率。不要把所有性能问题都归结为“组件多渲染了一次”。
