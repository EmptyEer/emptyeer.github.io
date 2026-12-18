---
title: "前端面试题(React)"
date: 2026-12-18 10:28:54
categories:
  - [前端开发, React]
tags:
  - React
  - 前端面试
description: 整理 React 常见面试问题，涵盖虚拟 DOM、组件生命周期、Hooks、状态更新与性能优化。
---

## React 是什么，与其他框架有什么区别？
React 是一个用于构建用户界面的 JavaScript 库，它由 Facebook 开发并维护，主要目的是简化Web应用中的<font style="color:#DF2A3F;">视图层</font>开发，并提高大型应用中UI组件的性能和可维护性。  
React有以下几个显著特点：

1. **虚拟DOM**：React 采用了一种名为“虚拟DOM”的技术，这是一份内存中的DOM树副本。当数据发生变化时，React 会先在虚拟DOM上进行更新，然后计算出实际需要改变的部分，最后再将这些变化批量同步到真实的DOM树中。这种方法可以减少直接操作DOM带来的性能开销。
2. **组件化开发**：React 鼓励以组件的形式来组织代码，每个组件都可以独立地拥有自己的状态和生命周期方法。这种模式有助于实现更好的代码复用性和项目结构清晰度。
3. **单向数据流**：React 提倡一种单向的数据流动方式，即从父组件向子组件传递属性(props)。这种方式让数据流向更加明确可控，有利于复杂应用的状态管理和调试。
4. **JSX语法**：虽然不是强制性的，但 React 推荐使用 JSX，一种 JavaScript 的语法扩展，用来描述UI应该长什么样。JSX可以让HTML与JavaScript逻辑混合编写，使页面结构更加直观易懂。

与 Angular 或 Vue.js 等其他流行的前端框架相比，React 专注于解决视图层的问题而不提供完整的 MVC/MVVM 架构解决方案。这意味着，在使用 React 时可能还需要配合其他库或者自己搭建一些基础服务（如路由系统）来完成整个应用程序的开发。

### 引申
#### MVC、MVVM 架构是什么？
##### MVC
**核心概念**

+ Model：负责管理应用程序的数据和业务逻辑，与数据库或后端交互。
+ View：负责展示数据，通常是用户直接看到的部分。
+ Controller：负责处理用户事件，更新 Model 并通知 View 更新。

**工作流程**

![画板](/images/posts/react-interview/01.jpeg)

**缺点**

View 和 Controller 可能耦合比较厉害。

##### MVVM
**核心概念**

+ Model：与 MVC 中的 Model 类似，负责数据管理和业务逻辑。
+ View：负责展示数据，通常是用户直接看到的部分。
+ ViewModel：连接 View 和 Model，负责将 Model 的数据转为 View 可以展示的形式，并处理 View 的交互逻辑传递给 Model。

**工作流程**

![画板](/images/posts/react-interview/02.jpeg)

**缺点**

数据绑定可能导致性能问题



#### Vue 为什么是 MVVM 架构？
1. 数据绑定：Vue 通过`v-model`提供了双向绑定数据，View 和 ViewModel 之间的数据同步是自动的。而React 是单向数据流，数据从父组件流向子组件，子组件通过回调函数通知父组件更新状态。
2. ViewModel的实现：Vue 实例本身就是ViewModel的实现，负责将 Model 和 View 连接起来，自动追踪数据变化并更新视图。React 依赖 state 或外部状态管理工具。
3. 模板语法：基于 HTML 的模板语法，将 View 和 ViewModel 紧密结合。`v-if`和`v-for`等模板指令使得 View 和 ViewModel 绑定更加直观。React 更强调组件化和逻辑控制。

#### React 的 hooks 类似于 ViewModel，为什么不是 MVVM 模式？
1. 数据流：React 遵循单向数据流，数据从父组件流向子组件，子组件通过回调函数通知父组件更新状态。
2. 职责范围：hooks 主要用于组件内部的状态和逻辑管理，ViewModel 负责连接 View 和 Model。
3. 架构模式：React 更倾向于组件化架构，强调组件的独立性和复用性。
4. 数据绑定机制：React 需要手动管理状态更新，而 MVVM 框架内置的双向数据绑定，无需手动更新。

## 什么是虚拟 DOM？如何工作的？
虚拟 DOM 是现代前端框架中使用的一种技术，它是一个轻量级的内存中的 JavaScript 对象树，用来表示真实 DOM 结构。通过将真实DOM的操作转移到虚拟 DOM 上，可以显著提高页面渲染性能。

**工作流程 **

1. **初始化阶段**：
    - 当应用程序首次运行时，会根据当前状态构建出一份完整的虚拟 DOM 树。
    - 这棵树包含了所有需要显示给用户的信息，并且是以一种易于处理的形式存在的。
2. **状态变更触发重新渲染**：
    - 应用的状态发生变化后，比如用户输入了新信息或者从服务器获取到了新的数据，此时应用会基于最新的状态生成一个新的虚拟 DOM 树。
3. **差异计算（Diff算法）**：
    - 新旧两棵虚拟 DOM 树之间进行比较，找出两者之间的不同之处。这一步骤被称为“diffing”。
    - 该过程通常采用高效的算法来实现，比如 React 中的 Fiber 架构就引入了更先进的调度机制以优化这一过程。
4. **最小化更新**：
    - 只有那些真正发生变化的部分才会被应用到真实的 DOM 上，从而减少了浏览器渲染的工作量。
    - 通过这种方式，即使整个应用的状态发生了变化，也只需更新必要的部分，而不是刷新整个页面。
5. **同步至真实DOM**：
    - 最后，经过优化后的更改会被批量执行并反映到真实 DOM 上，确保用户界面及时准确地反映了最新的数据状态。  
总之，虚拟 DOM 提供了一种有效的方式来管理复杂的 UI 逻辑，使得开发者可以在不牺牲性能的前提下轻松构建动态的应用程序。同时，它也是许多现代 JavaScript 库/框架背后的核心机制之一。

### 引申
#### 虚拟 DOM 的好处？
1. 提高性能：直接操作 DOM 的代价高，会引发浏览器的重排和重绘，而虚拟 DOM 的差异比较和批量更新策略可以减少对真实 DOM 的操作。
2. 跨平台：虚拟 DOM 是一个 JavaScript 对象，可以在不同的环境中使用，比如服务器渲染，原生移动开发。
3. 方便测试：可以直接对虚拟 DOM 进行断言和验证，不需要依赖真实的 DOM 环境。

## React 组件的生命周期有哪些？
**挂载阶段 (Mounting)**

当一个React组件首次被创建并插入到 DOM 中时，就进入了挂载阶段。这个阶段包括以下几个重要方法：

+ **constructor(props)**: 这是组件初始化的第一个阶段，在这里你可以设置状态、绑定事件处理函数等。
+ **render()**: 必须实现的方法，用来描述UI如何显示。
+ **componentDidMount()**: 组件已经渲染到 DOM 之后立即调用。这是进行网络请求或订阅的好地方。

**更新阶段 (Updating)**

每当组件接收到新的props或者其内部状态发生变化时，就会触发更新过程。此阶段可能涉及以下方法：

+ **shouldComponentUpdate(nextProps, nextState)**: 可以用来优化性能，通过返回true或false决定是否需要重新渲染组件。
+ **render()**: 如上所述，定义了组件的输出。
+ **componentDidUpdate(prevProps, prevState, snapshot)**: 当组件更新后立即调用。如果在`getSnapshotBeforeUpdate`中有返回值，则作为第三个参数snapshot传入。

**卸载阶段 (Unmounting)**

当一个组件从 DOM 中移除时，即进入卸载阶段。这通常发生在父组件不再渲染该子组件时。此阶段只有一个核心方法：

+ **componentWillUnmount()**: 在组件即将被销毁时调用。适合在此处执行清理工作，比如取消网络请求、清除定时器等。

### 引申
#### 函数组件的生命周期怎么实现？
1. **初始化阶段**：在函数组件中，可以通过`useState`和`useEffect`等Hook来初始化状态。
2. **挂载阶段**：相当于`componentDidMount()`的方法：可以使用`useEffect`并传入一个空依赖数组`[]`来模拟此行为。这样，该副作用仅会在组件首次渲染完成后执行一次。
3. **更新阶段**：对应于`shouldComponentUpdate()`和`componentDidUpdate()`:
4. `shouldComponentUpdate()`逻辑可以通过`useMemo`或`useCallback`来优化性能，避免不必要的重新渲染。
5. `componentDidUpdate()`的行为可以通过`useEffect`加上非空依赖列表来模拟，这将使得每次指定的props或state变化时都会触发相应的副作用。
6. **卸载阶段**：对应于`componentWillUnmount()`的方法：同样使用`useEffect`，但这次是返回一个清理函数，这个函数会在组件被卸载前执行。

## React 中的 props 和 state 有什么区别？
1. **定义与用途**：
    1. **Props**：是外部传入给组件的数据或配置。它们是从父组件流向子组件的单向数据流。一旦一个组件被创建并接收了 props 值后，除非父组件重新渲染并传递新的 props 值，否则这些 props 不会改变。因此，props 主要用于从父组件向子组件传递信息。
    2. **State**：则是组件内部维护的状态。它允许组件拥有自己的可变数据，并且可以基于用户输入、服务器响应等动态更新。当 state 发生变化时，React 会自动重新渲染组件来反映最新的状态。
2. **可变性**：
    1. **Props**不可变。一旦通过 props 传递给了某个组件，那么这个组件内部就不能修改接收到的 props 值。如果需要根据某些条件改变显示的内容，则应该考虑使用 state 或者让父组件处理逻辑变化。
    2. **State**是可变的。组件可以通过调用`this.setState()`方法来更新自身的 state，这将触发组件及其所有子组件的重新渲染过程。
3. **生命周期**：
    1. 对于 **props **来说，在组件首次渲染时会被初始化；每当父组件更新其输出并且涉及到该子组件时，相关的 props 也会随之更新。
    2. 而对于 **state **而言，它通常在构造函数(`constructor`)中初始化，也可以在类组件的`getDerivedStateFromProps`静态方法中进行设置。之后，每当调用了`setState()`方法时，React都会安排一次组件的更新。
4. **使用场景**：
    1. 当你需要共享一些只读的信息给多个组件时，使用 props 是非常合适的。
    2. 如果你的组件需要管理自己的一些临时状态，比如表单输入值、开关状态等，则应该使用 state。  
总结起来，props 主要用于父子组件之间的通信，而 state 则用于保持组件自身的动态数据。理解这两者之间的差异对于有效地构建React应用至关重要。

## 什么是React Hooks，常用的 Hooks 有哪些？ 
React Hooks是 16.8 版本中引入的一个新特性，它允许你在不编写 class 的情况下使用 state 和生命周期方法。

**常见的React Hooks **

1. **useState** - 这是最基础也是最常用的Hook 之一，用于在函数组件中添加状态。它返回一个状态变量和一个更新该状态的函数。 

```javascript
import { useState } from 'react';
function Example() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <p>You clicked {count} times</p>
      <button onClick={() => setCount(count + 1)}>
        Click me
      </button>
    </div>
  );
}
```

2. **useEffect** - 可以让你执行副作用操作，如数据获取、订阅或者手动更改 DOM 等。它接受两个参数：一个是回调函数，在每次渲染后都会被调用；另一个是依赖项数组，当且仅当数组中的值发生变化时才会重新运行effect。 

```javascript
import { useEffect, useState } from 'react';
function Example() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    document.title = `You clicked ${count} times`;
  }, [count]);  // 仅当 count 更改时触发
  return (
    <div>
      <p>{count}</p>
      <button onClick={() => setCount(count + 1)}>
        Click me
      </button>
    </div>
  );
}
```

3. **useContext** - 提供了一种方式来访问 React 的 Context 对象，使得我们可以在组件树中传递数据而不必手动地逐层传递 props。 

```javascript
import { useContext } from 'react';
const MyContext = React.createContext();
function ThemeTogglerButton() {
  const theme = useContext(MyContext);
  // ...
}
```

4. **useReducer** - 用于处理复杂的状态逻辑，特别是当状态逻辑涉及多个子值或者下一个状态取决于前一个状态时非常有用。

```javascript
import { useReducer } from 'react';
function reducer(state, action) {
  switch (action.type) {
    case 'increment':
      return { count: state.count + 1 };
    case 'decrement':
      return { count: state.count - 1 };
    default:
      throw new Error();
  }
}
function Counter() {
  const [state, dispatch] = useReducer(reducer, { count: 0 });
  return (
    <>
      Count: {state.count}
      <button onClick={() => dispatch({ type: 'increment' })}>+</button>
      <button onClick={() => dispatch({ type: 'decrement' })}>-</button>
    </>
  );
}
```

5. `useCallback `和 `useMemo `- 这两个Hooks 主要用于优化性能。 `useCallback` 返回一个记忆化的回调函数，而 `useMemo` 则返回一个记忆化的计算结果。
    - `useCallback(fn, deps)` 只有当依赖项变化时才会重新创建函数。
    - `useMemo(fn, deps)` 类似，但适用于任何类型的值。  
除了这些内置 Hooks 外，社区还开发了许多自定义 Hooks 来解决特定问题，例如表单处理、API 请求等。通过组合这些基本构建块，开发者可以创建出更加强大且易于维护的应用程序。

### 引申
#### useState 实现原理
#### useEffect 实现原理
#### useContext 实现原理


## React 的 Key 有什么作用？
1. 提高效率：通过提供一个稳定的标识符，React 可以更高效地确定哪些元素需要被重绘、插入或删除，而不是简单地比较所有元素。
2. 保持状态：对于列表项等动态内容，正确设置 key 可以确保每个组件实例都能维持其内部状态（如输入框中的值），即使列表顺序发生变化也不会丢失之前的状态。
3. 减少不必要的渲染：如果某个子组件的 props 和 state 没有变化，则 React 可以跳过对该组件及其子组件的重新渲染过程，进一步提升性能。

### 引申
#### React 为什么不建议使用索引作为 key？
1. 性能问题
    1. 重新渲染效率低：当列表顺序变化时，使用索引 key 会导致 React 无法正确识别元素的变化，导致不必要的重新渲染。  
<!-- 这是一张图片，ocr 内容为：是否变化 新索引 原索引 元素 KEY是 变了 A 0 1 变了 2 B 变了 3 2 新增 X REACT会认为所有元素都变了,导致全部重新渲染! -->
![](/images/posts/react-interview/03.png)
    2. 组件状态丢失：如果列表中包含税状态（输入框的值），使用索引 key 会导致状态错乱。  
<!-- 这是一张图片，ocr 内容为：FUNCTION APP() [LIST, SETLIST] ; USESTATE(['A', 'B', 'C']); CONST  CONST ADDTOP 三 () 三> {  SETLIST(['X', ...LIST]); RETURN <BUTTON ONCLICK;{ADDTOTOP}>添加到顶部</BUTTON> {LIST,MAP((ITEM, INDEX) 三> ( <DIV KEY{INDEX}> {ITEM}: <INPUT /> </DIV> () ); 操作步骤: 1.在A的输入框输入"111" 2.点击"添加到顶部" 预期:A的输入框还是"111" 实际:X的输入框变成"11",A的变空了! 原因: 旧KEY-0输入框状态"11",新KEY-0是X+状态保留给了X! -->
![](/images/posts/react-interview/04.png)
2. 行为不可预测
    1. 动态列表问题：当列表动态变化时（过滤，排序），索引 key 无法保证元素的唯一性，可能导致渲染错误。
    2. 组件复用问题：React 依赖 Key 判断是否复用组件实例，可能导致组件实例被错误复用，引发逻辑错误。

## 什么是高阶组件（HOC）？它的作用是什么？
简单来说，高阶组件就是一个函数，这个函数接收一个组件作为参数，并返回一个新的组件。

**作用**

1. 逻辑复用
    - 将通用的逻辑（如数据获取、权限校验、日志记录）抽离到 HOC 中，避免重复代码。
    - 例如，多个组件需要用户登录状态，可以通过 HOC 统一处理。
2. Props 增强
    - 向被包裹的组件注入额外的 props，扩展其功能。
    - 例如，通过 HOC 向组件注入主题、国际化等配置。
3. 渲染劫持
    - 控制被包裹组件的渲染行为（如条件渲染、懒加载）。
    - 例如，根据权限决定是否渲染组件。
4. 代码分离
    - 将业务逻辑与 UI 逻辑分离，使组件更专注于视图渲染。

### 示例
假设我们有一个简单的`User`组件，现在想要给所有用户显示他们最后一次登录的时间。我们可以创建一个 HOC 来实现这一功能：

```jsx
import React from 'react';
// 假设这是我们的原始组件
const User = (props) => <div>{props.name}</div>;
// 创建一个HOC来增强User组件
const withLastLoginTime = (WrappedComponent) => {
  return class extends React.Component {
    state = { lastLogin: null };
    componentDidMount() {
      // 模拟从服务器获取最后登录时间
      this.setState({ lastLogin: new Date().toLocaleString() });
    }
    render() {
      return (
        <div>
          <WrappedComponent {...this.props} />
          <p>Last Login: {this.state.lastLogin}</p>
        </div>
      );
    }
  };
};
// 使用HOC
const EnhancedUser = withLastLoginTime(User);
export default EnhancedUser;
```

## React 中的 setState 是同步还是异步的？
既可以是异步的，也可以是同步的，取决于调用场景和 React 版本。

**异步更新**

大多数情况下是异步的，调用`setState`之后，状态不会立即更新，而是会被批量处理以提高性能。

原因：

+ 性能优化：合并多个`setState`的更新，减少不必要的渲染。
+ 一致性保证：确保在事件处理函数或生命周期中，状态更新是批处理的，避免中间状态导致的UI不一致。

**同步更新**

+ `React 17`及之前的版本  
异步代码：在`setTimeout`、`Promise`、原生事件监听器等异步代码中，`setState`是同步的。
+ `React 18`及之后版本  
自动批处理：即使在异步代码中，`setState`也会被批处理为异步更新。  
强制同步更新：如果需要使用同步更新，可以使用`ReactDOM.flushSync`

```jsx
import { flushSync } from 'react-dom';

handleClick = () => {
  flushSync(() => {
    this.setState({ count: this.state.count + 1 });
  });
  console.log(this.state.count); // 输出 1（状态已更新）
};
```

### 引申
#### 为什么`React 17`及之前的`setState`是同步的？
是 React 的批处理机制和事件循环共同作用的结果。

**React 批处理机制：**将多个`setState`调用放入一个队列中，等到事件处理函数或生命周期方法执行完毕后，再一次性更新状态并触发重新渲染。

**原因：**

1. 在 React 事件系统或生命周期中，会通过事务机制将`setState`调用包裹起来，确保批处理生效。而在`setTimeout`中，`setState`调用脱离了 React 的批处理上下文，无法被合并。
2. JavaScript 的事件循环会将`setTimeout`的回调函数放入宏任务队列，等待当前调用栈清空后执行。所以当执行`setTimeout`的回调时，React 的批处理机制已经失效，因此`setState`会立即更新状态。

## React 如何优化性能？
1. 使用`React.memo`、`PureComponent`、`useCallback`、`useMemo`减少不必要的渲染。
2. 使用`useState`的惰性初始化，使用`useReducer`代替复杂状态的`useState`。
3. 使用 key 属性，减少不必要的 DOM 操作。
4. 虚拟列表，防抖，节流。
5. 使用`React.lazy`、`Suspense`和`import()`按需加载代码。

