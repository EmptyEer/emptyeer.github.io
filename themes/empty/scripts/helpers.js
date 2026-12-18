/* Shared presentation helpers and a local search index. */
const { stripHTML, unescapeHTML } = require('hexo-util');
hexo.extend.helper.register('plain_text', function (value) {
  return unescapeHTML(stripHTML(value || ''))
    .replace(/\s+/g, ' ')
    .trim();
});
hexo.extend.helper.register('reading_minutes', function (value) {
  return Math.max(1, Math.ceil(stripHTML(value || '').length / 450));
});
hexo.extend.generator.register('search-index', function (locals) {
  return {
    path: 'search.json',
    data: JSON.stringify(
      locals.posts.sort('-date').map((post) => ({
        title: post.title,
        url: hexo.config.root + post.path,
        date: post.date.format('YYYY-MM-DD'),
        text: unescapeHTML(stripHTML(post.content || ''))
          .replace(/\s+/g, ' ')
          .trim(),
        tags: post.tags.map((tag) => tag.name),
      })),
    ),
  };
});

hexo.extend.helper.register(
  'category_count',
  (category) => new Set(category.posts.map((post) => post._id)).size,
);
