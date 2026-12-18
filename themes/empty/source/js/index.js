(() => {
  'use strict';
  const root = document.documentElement;
  const toggle = document.querySelector('.theme-toggle');
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const updateThemeButton = () => {
    const dark = root.dataset.theme === 'dark';
    toggle?.setAttribute('aria-label', dark ? '切换浅色模式' : '切换深色模式');
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', dark ? '#1c1e1c' : '#f8f7f4');
  };
  updateThemeButton();
  toggle?.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem('empty-theme', root.dataset.theme);
    } catch (_) {
      /* Storage can be disabled. */
    }
    updateThemeButton();
  });
  media.addEventListener('change', (event) => {
    try {
      if (localStorage.getItem('empty-theme')) return;
    } catch (_) {
      /* Follow the system. */
    }
    root.dataset.theme = event.matches ? 'dark' : 'light';
    updateThemeButton();
  });
  const menuToggle = document.querySelector('.mobile-menu-toggle');
  const mobileNav = document.querySelector('.mobile-nav');
  menuToggle?.addEventListener('click', () => {
    const open = menuToggle.getAttribute('aria-expanded') !== 'true';
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? '关闭导航' : '打开导航');
    mobileNav.hidden = !open;
  });
  const dialog = document.querySelector('.search-dialog');
  const input = document.querySelector('#search-input');
  const results = document.querySelector('.search-results');
  let indexPromise;
  let searchVersion = 0;
  const loadIndex = () => {
    if (!indexPromise)
      indexPromise = fetch(document.body.dataset.searchIndex)
        .then((response) => {
          if (!response.ok) throw new Error('搜索索引加载失败');
          return response.json();
        })
        .catch((error) => {
          indexPromise = undefined;
          throw error;
        });
    return indexPromise;
  };
  const hint = (message) => {
    const node = document.createElement('p');
    node.className = 'search-hint';
    node.textContent = message;
    results.replaceChildren(node);
  };
  const renderSearch = async () => {
    const version = ++searchVersion;
    const query = input.value.trim().toLocaleLowerCase();
    if (!query) {
      hint('输入关键词，发现藏在文字里的灵感。');
      return;
    }
    hint('正在查找…');
    try {
      const posts = await loadIndex();
      if (version !== searchVersion) return;
      const words = query.split(/\s+/);
      const matches = posts.filter((post) =>
        words.every((word) =>
          `${post.title} ${post.text} ${post.tags.join(' ')}`
            .toLocaleLowerCase()
            .includes(word),
        ),
      );
      if (!matches.length) {
        hint('没有找到相关内容，换个关键词试试。');
        return;
      }
      results.replaceChildren();
      matches.slice(0, 30).forEach((post) => {
        const link = document.createElement('a');
        link.className = 'search-result';
        link.href = post.url;
        const title = document.createElement('strong');
        title.textContent = post.title;
        const excerpt = document.createElement('p');
        const location = post.text.toLocaleLowerCase().indexOf(words[0]);
        const start = Math.max(0, location - 30);
        excerpt.textContent =
          (start ? '…' : '') +
          post.text.slice(start, start + 125) +
          (post.text.length > start + 125 ? '…' : '');
        const date = document.createElement('small');
        date.textContent = post.date;
        link.append(title, excerpt, date);
        results.append(link);
      });
    } catch (_) {
      if (version === searchVersion)
        hint('暂时无法加载搜索，请检查网络后重新输入。');
    }
  };
  const openSearch = () => {
    if (!dialog.open) dialog.showModal();
    input.focus();
    if (input.value.trim()) renderSearch();
  };
  document
    .querySelectorAll('.search-trigger')
    .forEach((button) => button.addEventListener('click', openSearch));
  document
    .querySelector('.search-close')
    ?.addEventListener('click', () => dialog.close());
  dialog?.addEventListener('click', (event) => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        dialog.close();
    }
  });
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openSearch();
    }
    if (event.key === 'Escape' && dialog?.open) {
      event.preventDefault();
      dialog.close();
    }
    if (
      event.key === 'Escape' &&
      menuToggle?.getAttribute('aria-expanded') === 'true'
    ) {
      mobileNav.hidden = true;
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.setAttribute('aria-label', '打开导航');
      menuToggle.focus();
    }
  });
  input?.addEventListener('input', renderSearch);
  document
    .querySelectorAll('.prose figure.highlight, .prose > pre')
    .forEach((block) => {
      if (!navigator.clipboard?.writeText) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'copy-button';
      button.textContent = '复制';
      button.setAttribute('aria-label', '复制代码');
      block.style.position = 'relative';
      button.addEventListener('click', async () => {
        const code =
          block.querySelector('.code pre') || block.querySelector('code');
        const text =
          code?.textContent ||
          Array.from(block.childNodes)
            .filter((node) => node !== button)
            .map((node) => node.textContent)
            .join('');
        try {
          await navigator.clipboard.writeText(text);
          button.textContent = '已复制';
        } catch (_) {
          button.textContent = '复制失败';
        }
        setTimeout(() => {
          button.textContent = '复制';
        }, 1600);
      });
      block.append(button);
    });
  const topButton = document.querySelector('.back-top');
  const progress = document.querySelector('.reading-progress');
  let ticking = false;
  const updateScroll = () => {
    if (topButton) topButton.hidden = window.scrollY < 450;
    const height = root.scrollHeight - window.innerHeight;
    if (progress)
      progress.style.transform = `scaleX(${height > 0 ? Math.min(1, Math.max(0, window.scrollY / height)) : 1})`;
    ticking = false;
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateScroll);
      }
    },
    { passive: true },
  );
  window.addEventListener('resize', updateScroll);
  updateScroll();
  topButton?.addEventListener('click', () =>
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    }),
  );
  const headings = document.querySelectorAll(
    '.prose h1[id], .prose h2[id], .prose h3[id]',
  );
  const tocLinks = Array.from(document.querySelectorAll('.toc-link'));
  if ('IntersectionObserver' in window && headings.length && tocLinks.length) {
    let active;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          if (active) active.classList.remove('active');
          active = tocLinks.find((link) => {
            try {
              return decodeURIComponent(link.hash.slice(1)) === entry.target.id;
            } catch (_) {
              return false;
            }
          });
          active?.classList.add('active');
        });
      },
      { rootMargin: '-100px 0px -65% 0px', threshold: 0 },
    );
    headings.forEach((heading) => observer.observe(heading));
  }
})();
