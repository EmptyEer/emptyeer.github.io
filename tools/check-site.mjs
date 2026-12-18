import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { resolve, join, relative } from 'node:path';

const root = resolve('public');
const exists = async (path) => {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
};
async function walk(dir) {
  const files = await readdir(dir, { withFileTypes: true });
  return (
    await Promise.all(
      files.map((file) =>
        file.isDirectory() ? walk(join(dir, file.name)) : join(dir, file.name),
      ),
    )
  ).flat();
}
const files = await walk(root);
const pages = files.filter((file) => file.endsWith('.html'));
for (const path of [
  'index.html',
  '404.html',
  'tags/index.html',
  'categories/index.html',
  'archives/index.html',
  'about/index.html',
  'search.json',
  'less/layout.css',
  'js/index.js',
  'images/favicon.svg',
]) {
  assert(await exists(join(root, path)), `缺少生成文件：${path}`);
}
const missing = [];
let linkCount = 0;
for (const file of pages) {
  const html = await readFile(file, 'utf8');
  assert(/<html lang="zh-CN">/.test(html), `页面语言错误：${file}`);
  assert(/<title>[^<]+<\/title>/.test(html), `页面标题缺失：${file}`);
  assert(
    /<link rel="canonical" href="https:\/\//.test(html),
    `规范链接缺失：${file}`,
  );
  assert(
    !/jquery|jquery\.pjax|cdn\.jsdelivr/.test(html),
    `仍包含旧脚本：${file}`,
  );
  assert.equal(
    (html.match(/<script\b/g) || []).length,
    (html.match(/<\/script>/g) || []).length,
    `存在未闭合的脚本标签：${file}`,
  );
  const documentUrl = new URL(relative(root, file), 'https://site.test/');
  for (const [, raw] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (
      /^(?:https?:|mailto:|tel:|data:|\/\/)/i.test(raw) ||
      raw.startsWith('#')
    )
      continue;
    const url = new URL(raw.replace(/&amp;/g, '&'), documentUrl);
    const decoded = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const target = resolve(root, decoded);
    assert(
      target === root || target.startsWith(root + '/'),
      `链接越界：${raw}`,
    );
    linkCount++;
    if (!(await exists(target)) && !(await exists(join(target, 'index.html'))))
      missing.push(`${relative(root, file)} → ${raw}`);
  }
}
assert.equal(missing.length, 0, `站内链接失效：\n${missing.join('\n')}`);
const index = JSON.parse(await readFile(join(root, 'search.json'), 'utf8'));
assert(index.length > 0, '搜索索引为空');
assert.equal(
  new Set(index.map((post) => post.url)).size,
  index.length,
  '搜索索引包含重复文章',
);
for (const post of index) {
  assert(
    post.title && post.text && post.date && Array.isArray(post.tags),
    `搜索记录不完整：${post.url}`,
  );
  assert(
    await exists(join(root, decodeURIComponent(post.url), 'index.html')),
    `搜索文章不存在：${post.url}`,
  );
}
assert.equal(
  index.length,
  files.filter(
    (file) => file.includes('/article/') && file.endsWith('/index.html'),
  ).length,
  '搜索索引未覆盖全部文章',
);
console.log(
  `检查通过：${pages.length} 个页面、${linkCount} 条站内资源/链接、${index.length} 篇文章搜索索引。`,
);
