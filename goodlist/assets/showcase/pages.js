// Progressive enhancement for the reading pages (guide, legal, press kit and
// landing pages). Every link and every section works without it: this only
// highlights where you are in the contents, opens the contents on wide
// screens, and wires up the print, copy and tab controls, which stay hidden
// until it runs. No third-party requests.
(() => {
  'use strict';

  const wide = window.matchMedia('(min-width: 60.01em)');
  const onChange = (query, listener) =>
    query.addEventListener ? query.addEventListener('change', listener) : query.addListener(listener);

  // Contents: open beside the text on wide screens, a closed "On this page"
  // bar above it on phones that closes again once a link is followed.
  const toc = document.querySelector('.toc');
  if (toc) {
    const syncOpen = () => { toc.open = wide.matches; };
    syncOpen();
    onChange(wide, syncOpen);
    toc.addEventListener('click', (event) => {
      if (!wide.matches && event.target.closest('a')) toc.open = false;
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || wide.matches || !toc.open) return;
      toc.open = false;
      toc.querySelector('summary').focus();
    });
  }

  // Scroll-spy: mark the contents link for the section being read.
  const tocLinks = [...document.querySelectorAll('.toc-nav a[href^="#"]')];
  const sections = tocLinks
    .map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))))
    .filter(Boolean);
  if (sections.length && 'IntersectionObserver' in window) {
    const rail = document.querySelector('.doc-toc');
    const visible = new Set();
    let current = null;
    const mark = (section) => {
      if (section === current) return;
      current = section;
      for (const link of tocLinks) {
        if (link.hash === `#${section.id}`) {
          link.setAttribute('aria-current', 'location');
          // Keep the marked link in view inside the rail without scrolling the page.
          if (rail && wide.matches) {
            const top = link.offsetTop - rail.clientHeight / 2;
            rail.scrollTo({ top: Math.max(0, top) });
          }
        } else {
          link.removeAttribute('aria-current');
        }
      }
    };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      const first = sections.find((section) => visible.has(section));
      if (first) mark(first);
    }, { rootMargin: '-15% 0px -70% 0px' });
    for (const section of sections) observer.observe(section);
    // A short last section may never reach that band: at the bottom of the
    // page, it is the one being read.
    window.addEventListener('scroll', () => {
      const root = document.documentElement;
      if (window.scrollY + window.innerHeight >= root.scrollHeight - 2) mark(sections[sections.length - 1]);
    }, { passive: true });
  }

  // One polite live region announces the result of copy buttons.
  let status = null;
  const announce = (message) => {
    if (!status) {
      status = document.createElement('p');
      status.className = 'visually-hidden';
      status.setAttribute('role', 'status');
      document.body.append(status);
    }
    status.textContent = '';
    window.setTimeout(() => { status.textContent = message; }, 50);
  };

  for (const button of document.querySelectorAll('[data-print]')) {
    if (typeof window.print !== 'function') continue;
    button.hidden = false;
    button.addEventListener('click', () => window.print());
  }

  // A printed page shows every collapsed part, not just the headings.
  window.addEventListener('beforeprint', () => {
    for (const details of document.querySelectorAll('.page details:not([open])')) {
      details.dataset.printOpened = '';
      details.open = true;
    }
  });
  window.addEventListener('afterprint', () => {
    for (const details of document.querySelectorAll('[data-print-opened]')) {
      delete details.dataset.printOpened;
      details.open = false;
    }
  });

  if (navigator.clipboard?.writeText) {
    for (const button of document.querySelectorAll('[data-copy]')) {
      const source = document.getElementById(button.dataset.copy);
      if (!source) continue;
      const label = button.querySelector('.copy-label');
      const idle = label.textContent;
      let reset = null;
      button.hidden = false;
      button.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(source.textContent.trim());
          label.textContent = button.dataset.copiedLabel || 'Copied';
          button.dataset.copied = '';
          announce(button.dataset.copiedMessage || 'Copied to the clipboard');
        } catch {
          announce('Copying was blocked. Select the text and copy it instead.');
          return;
        }
        window.clearTimeout(reset);
        reset = window.setTimeout(() => {
          label.textContent = idle;
          delete button.dataset.copied;
        }, 2000);
      });
    }
  }

  // Tabs: without this script every panel shows, one after another.
  for (const tabs of document.querySelectorAll('[data-tabs]')) {
    const list = tabs.querySelector('.tab-list');
    const buttons = [...list.querySelectorAll('button[data-tab]')];
    const panels = buttons.map((button) => tabs.querySelector(`[data-panel="${button.dataset.tab}"]`));
    if (panels.some((panel) => !panel)) continue;
    list.setAttribute('role', 'tablist');
    const select = (index, focus) => {
      buttons.forEach((button, i) => {
        const selected = i === index;
        button.setAttribute('aria-selected', String(selected));
        button.tabIndex = selected ? 0 : -1;
        panels[i].hidden = !selected;
      });
      if (focus) buttons[index].focus();
    };
    buttons.forEach((button, i) => {
      const panel = panels[i];
      button.id ||= `tab-${button.dataset.tab}`;
      panel.id ||= `panel-${button.dataset.tab}`;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', panel.id);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', button.id);
      panel.tabIndex = 0;
      panel.querySelector('.tab-heading')?.classList.add('visually-hidden');
      button.addEventListener('click', () => select(i, false));
      button.addEventListener('keydown', (event) => {
        const rtl = getComputedStyle(list).direction === 'rtl';
        const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
        let next = null;
        if (step) next = (i + step + buttons.length) % buttons.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = buttons.length - 1;
        if (next === null) return;
        event.preventDefault();
        select(next, true);
      });
    });
    list.hidden = false;
    tabs.classList.add('tabs-ready');
    select(0, false);
  }
})();
