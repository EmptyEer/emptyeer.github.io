---
title: "浏览器如何支持 HEVC"
date: 2026-12-18 10:29:12
categories:
  - [前端开发, 浏览器]
tags:
  - HEVC
  - 音视频
  - 浏览器兼容
  - 硬件加速
description: 从编码格式、浏览器与系统解码链路理解 HEVC 支持，结合能力 API、真实播放和媒体诊断定位兼容问题。
---

## HEVC 是什么？

HEVC（High Efficiency Video Coding），也称 H.265，是视频压缩标准。相比 H.264，它通常能在相近画质下降低码率，但节省幅度取决于内容、编码器和参数，不能把“减少约 50%”当成所有视频的保证。

HEVC 是**编码格式**，MP4 是**容器格式**。一个文件能否播放，还要看容器、视频编码及 Profile、Level、位深、音频编码和播放路径是否都受支持。

## 为什么不能只看浏览器版本？

HEVC 的实际支持是多种条件的交集：

```text
媒体文件的具体格式
  + 浏览器版本、构建选项与播放接口
  + 操作系统及可用解码器
  + GPU、驱动、硬件加速与设备策略
  = 当前设备上的实际播放能力
```

专利许可和分发策略是兼容性差异的重要原因，但不是唯一原因。相同浏览器版本在不同系统、设备上可能得到不同结果，页面能播放也不等于能硬解或能编码。

原笔记保留的兼容性截图如下，仅作历史参考；实时变化应查阅 [Can I use HEVC](https://caniuse.com/hevc)，并以设备检测和播放结果为准：

![原笔记中的 HEVC 浏览器兼容性截图，非当前设备支持保证](/images/posts/browser-hevc/01.png)

## 第一步：查询指定格式能否播放

### canPlayType：初步判断

```javascript
const contentType = 'video/mp4; codecs="hvc1.1.6.L93.B0"';
const video = document.createElement('video');
console.log(video.canPlayType(contentType));
// 返回空字符串、"maybe" 或 "probably"
```

空字符串表示不支持，另外两个值表示可能支持，不保证目标文件一定成功。codec 字符串必须匹配实际媒体；不要把一个示例字符串当成对所有 HEVC Profile 的通用检测。

`hvc1` 和 `hev1` 是不同的 HEVC 样本条目标识，涉及参数集的存放约束，播放器兼容性可能不同。不能仅修改 MIME 字符串就认为文件已经完成格式转换。

### MediaCapabilities：进一步判断流畅度与功耗表现

复用上面的 `contentType`，以下仅查询一个 720p、30fps 配置：

```javascript
async function checkHEVC() {
  if (!navigator.mediaCapabilities?.decodingInfo) return null;

  return navigator.mediaCapabilities.decodingInfo({
    type: 'file',
    video: {
      contentType,
      width: 1280,
      height: 720,
      bitrate: 2_500_000,
      framerate: 30,
    },
  });
}

checkHEVC().then(console.log).catch(console.error);
```

结果包含 `supported`、`smooth`、`powerEfficient`。它们针对给定配置，不是对全部 HEVC 文件的承诺；`powerEfficient` 也不能单独作为“已确认使用某个硬件解码器”的证据。返回 null 表示查询 API 不可用，不等于设备不支持 HEVC。

### 分清播放接口

- **普通 video 文件播放**：关注 HTMLMediaElement 和文件容器的支持。
- **MSE 播放**：还需检查 `MediaSource.isTypeSupported(contentType)`，并用实际分片验证 SourceBuffer，普通文件能播不代表 MSE 路径可用。
- **WebCodecs**：用 `VideoDecoder.isConfigSupported()` 查询解码配置；它不自动完成文件解封装、音频同步和播放器控制。

## 第二步：用真实文件验证

准备与线上一致的容器、编码参数、音频轨和传输方式，验证加载、起播、持续播放及跳转。记录 `video.error`、网络请求和媒体日志；自动播放被策略阻止，也不能直接判断为编码不支持。

产品应准备经过验证的回退版本，例如目标设备支持的 H.264 / AAC MP4。能力查询通过后仍要处理真实播放失败，不能只按 User-Agent 选择 HEVC。

## 系统解码链路如何理解？

| 系统 | 常见相关能力 | 需要注意 |
| --- | --- | --- |
| Windows | Media Foundation、D3D11 视频解码接口及系统编解码组件等 | 不同浏览器版本选择的路径不同，部分场景依赖 HEVC 扩展；安装扩展也不保证所有硬件与格式都支持 |
| macOS / iOS | VideoToolbox、AVFoundation 等系统媒体能力 | 仍取决于设备、系统、浏览器和具体媒体参数 |
| Linux / Android 等 | 系统或厂商媒体接口、驱动与浏览器构建提供的解码后端 | 发行版、硬件与分发策略差异较大，不能套用单一最低配置表 |

硬解通常能降低 CPU 压力和功耗，但“没有硬解就一定自动软解”并不成立；浏览器是否提供软件回退，还受实现、许可和策略影响。

同一代 GPU 也可能对 Main、Main 10、分辨率和色度采样有不同限制。因此，不能仅根据“CPU 是第几代”或“有独显”判断 HEVC 支持。

## 第三步：定位具体失败环节

1. **核对文件**：查看容器、codec、Profile、Level、位深、分辨率和音频轨，确认查询配置与真实文件一致。
2. **核对浏览器能力**：Chromium 可查看 `chrome://gpu` / `edge://gpu`，Firefox 可查看 `about:support`；列表反映的是部分可用能力，不是最终播放结论。
3. **核对实际解码**：结合 DevTools Media、`chrome://media-internals` 或浏览器提供的媒体日志，查看本次播放选择的解码器及错误。
4. **核对系统环境**：检查硬件加速设置、系统组件与驱动；Windows 上 DXVA Checker 可辅助查看硬件支持，但不能证明浏览器一定暴露同样的能力。
5. **核对传输与回退**：排除资源损坏、鉴权、CORS、MSE 分片等问题，验证不支持时能否切换到备用格式。

跨源媒体的限制见 {% post_link 跨域与跨域隔离 %}。API 说明参阅 [canPlayType](https://developer.mozilla.org/en-US/docs/Web/API/HTMLMediaElement/canPlayType) 与 [MediaCapabilities.decodingInfo](https://developer.mozilla.org/en-US/docs/Web/API/MediaCapabilities/decodingInfo)。
