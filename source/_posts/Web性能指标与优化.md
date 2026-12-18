---
title: "Web 性能指标与优化"
date: 2026-12-18 10:28:24
categories:
  - [前端开发, 性能优化]
tags:
  - 性能优化
  - Web Vitals
  - 性能监控
description: 理解 LCP、INP、CLS 三项核心体验指标，区分实验室与真实用户数据，并按瓶颈选择优化方式。
---

## 先看三项核心体验指标

截至本文整理时，Core Web Vitals 为 **LCP、INP、CLS**。INP 已于 2024 年 3 月替代 FID。

| 指标 | 衡量什么 | 良好阈值 |
| --- | --- | --- |
| LCP：Largest Contentful Paint | 视口中最大内容元素的呈现时间，反映主要内容加载速度 | ≤ 2.5 秒 |
| INP：Interaction to Next Paint | 页面生命周期内交互的整体响应表现，覆盖输入延迟、处理和呈现延迟 | ≤ 200 毫秒 |
| CLS：Cumulative Layout Shift | 意外布局偏移的累积分数，按会话窗口规则计算 | ≤ 0.1 |

INP 依据一组点击、轻触、键盘交互的延迟选取代表性的高值，不是首次点击延迟，也不是所有交互的平均值。没有符合条件的交互时，页面可能没有 INP。

真实用户评估通常看**第 75 百分位数（p75）**，并按移动端和桌面端分别统计。单次本地测量或平均值不能代替这一判断。

## 其他指标用来定位原因

| 指标 | 用途 | 如何理解 |
| --- | --- | --- |
| FCP | 首次绘制文本、图片等内容的时间 | 加载早期反馈，良好参考值 ≤ 1.8 秒 |
| TTFB | 从导航开始到收到响应首字节的时间 | 包含重定向、连接等前置耗时；良好参考值 ≤ 800 毫秒 |
| TBT | 测量区间内长任务超过 50 毫秒部分的累计时间 | 常见实验室指标，帮助定位主线程阻塞，不能替代真实 INP |
| Speed Index | 页面可见内容逐步呈现的速度 | 实验室加载指标，适合比较优化前后 |
| 资源传输量 | JS、CSS、图片等的传输开销 | 按业务和设备制定预算，没有统一的合格体积 |

TTI 已从较新版本的 Lighthouse 默认评分中移除。不要把旧指标、工具评分或某个固定资源体积都当成当前的 Core Web Vitals 标准。

## 如何采集？

### 实验室数据与真实用户数据

- **Lighthouse / DevTools**：在可控条件下诊断问题，适合开发阶段和 CI 回归。普通 Lighthouse 导航报告不能反映页面整个生命周期的真实 INP。
- **PageSpeed Insights**：结合 Lighthouse 实验室报告与可用的 Chrome 用户体验报告（CrUX）数据。
- **RUM**：采集真实访问中的指标，可分析路由、版本、设备和地区差异；也可接入 Sentry 等平台。

两类数据回答的问题不同。实验室结果改善后，还应观察真实用户分布是否改善。

### 使用 web-vitals 采集核心指标

在需要采集的业务项目中安装 `web-vitals`，使用当前的 `on*` API：

```javascript
import { onCLS, onINP, onLCP } from 'web-vitals';

function report({ id, name, value, rating }) {
  const body = JSON.stringify({ id, name, value, rating });
  if (!navigator.sendBeacon('/analytics', body)) {
    console.warn('性能数据未能加入发送队列');
  }
}

onCLS(report);
onINP(report);
onLCP(report);
```

示例需要业务提供同源 `/analytics` 接口，并在客户端入口初始化一次。`sendBeacon` 返回 true 仅表示已排队，不保证送达；正式监控还应约定统计口径、采样和去重策略，并避免采集敏感 URL 参数。

SPA 的页面导航、BFCache 恢复等有各自的统计边界，不能直接把默认页面级指标当成每次路由切换的指标。

### Performance API 适合做什么？

它适合查看导航、资源和绘制等原始时间。例如在页面加载完成后：

```javascript
const navigation = performance.getEntriesByType('navigation')[0];
const fcp = performance.getEntriesByName('first-contentful-paint')[0];

console.log({
  TTFB: navigation ? navigation.responseStart - navigation.startTime : null,
  FCP: fcp?.startTime ?? null,
});
```

`responseStart - requestStart` 只覆盖较窄的请求到首字节阶段，不能混同于完整导航 TTFB。LCP、CLS、INP 需要持续观察并按规则计算，不应只用一次 `getEntriesByType()` 读取，更不能把一个 layout-shift 的 value 当作 CLS。

## 按瓶颈选择优化方式

| 目标 | 先排查 | 常用措施 |
| --- | --- | --- |
| LCP | 首字节慢、关键资源发现晚、图片下载大、内容被 JS 阻塞 | 缓存与 CDN、让关键内容尽早出现在 HTML 中、压缩图片、减少阻塞资源 |
| INP | 输入前主线程忙、事件处理重、后续布局绘制慢 | 拆长任务、减少同步计算和 DOM 操作、将适合的计算移到 Worker |
| CLS | 图片无尺寸、广告或异步内容插入、字体切换 | 预留空间、为图片设置尺寸、稳定字体与占位布局 |

### LCP 图片尽早发现

```html
<img src="/hero.webp" width="1200" height="600"
     fetchpriority="high" alt="产品功能概览">
```

对确认是 LCP 的图片不要使用懒加载；难以及早发现的关键资源可考虑 preload。不要给所有图片都设置高优先级。

### INP 不只看事件处理函数

交互回调很短也可能很慢：回调开始前可能在等待长任务，执行后还可能触发昂贵布局。结合 Performance 时间线判断延迟发生在哪一段，再减少对应工作。

`async`、`defer` 主要改变脚本加载和执行安排，脚本执行时仍可能阻塞主线程。`requestIdleCallback` 适合可推迟的低优先级工作，可能很晚才执行，不能保证解决交互延迟。

### CLS 提前留出位置

图片用与实际比例一致的 `width`、`height`，响应式展示时配合 `max-width: 100%; height: auto`。广告和异步模块也应有合理占位，避免在用户正在阅读的位置上方突然插入内容。

## 持续检查的最小闭环

1. 按路由和设备看真实数据 p75，确定最影响用户的页面。
2. 用 DevTools 或 Lighthouse 复现，定位具体资源、长任务或偏移元素。
3. 修改后在相同测试条件下比较，再通过 CI 防止明显回退。
4. 发布后观察真实用户数据，确认改善覆盖了目标人群。

阈值与采集方式参考 [Web Vitals](https://web.dev/articles/vitals) 和 [web-vitals 项目](https://github.com/GoogleChrome/web-vitals)。浏览器执行机制见 {% post_link 浏览器渲染与事件循环 %}。
