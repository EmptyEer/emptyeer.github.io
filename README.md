# 空白创作者

EmptyEer 的个人博客，使用 Hexo 7 和自定义 Empty 主题。

**访问：<https://emptyeer.github.io/>**

## 设计

参考 [NexT](https://theme-next.js.org/) 的阅读排版与 [Butterfly](https://butterfly.js.org/) 的信息卡片，采用暖白、陶土橙与衬线标题。插画由本地 CSS 绘制，无远程字体、图片或 CDN 依赖。

包含响应式首页、作者卡片、归档、分类、标签、文章目录、阅读进度、代码复制、深浅色切换、全文搜索与 404 页面。搜索支持 `⌘ K` / `Ctrl K`，主题选择保存在浏览器本地，首次访问跟随系统。

## 本地运行

需要 Node.js 22 和 pnpm 9.15.9。

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm server
```

打开 <http://localhost:4000/>。也可以使用 `npm run server`，所有脚本均兼容 npm。

## 写文章与配置

- 文章：`source/_posts/*.md`，保留原有 Markdown front matter 即可。
- 网站标题、描述、作者和地址：`_config.yml`。
- 导航、GitHub 地址及介绍：`themes/empty/_config.yml`。
- 页面模板：`themes/empty/layout/`。
- 样式与交互：`themes/empty/source/less/layout.less`、`themes/empty/source/js/index.js`。
- `source/about/index.md`：关于页正文。

```sh
pnpm exec hexo new post "文章标题"
pnpm clean
pnpm build
pnpm check
```

文章摘要自动取正文；可用 front matter 中的 `description` 或 Markdown `<!-- more -->` 自定义。分类、标签、全文搜索索引及文章目录随构建自动更新，现有文章的永久链接不变。

## 发布

推送 `main` 后，`.github/workflows/pages.yml` 自动安装锁定依赖、构建、检查站内链接与搜索索引，再通过 GitHub 官方 Pages Actions 发布。PR 仅进行构建检查。

仓库 **Settings → Pages → Source** 应设为 **GitHub Actions**。旧 `gh-pages` 分支保留历史，日常更新不再需要手动推送构建文件，也不需要额外部署密钥。
