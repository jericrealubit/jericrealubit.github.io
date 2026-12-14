// Progressive enhancement for every Goodlist site page: the light/dark
// switcher, the compact navigation menu and the ambient background.
// No third-party requests, microphone access, account access or stored demo tasks.
(() => {
  'use strict';
  const root = document.documentElement;
  const themeToggle = document.querySelector('.theme-toggle');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const styles = ['aurora', 'geometric', 'nebula'];
  const rotationMs = 5 * 60 * 1000;
  let timer = null;
  let startedAt = 0;
  let remaining = rotationMs;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  root.dataset.background = styles[Math.floor(Math.random() * styles.length)];

  // Translated pages put the switcher's labels in their own language on the button.
  const labels = {
    toLight: themeToggle.dataset?.toLight || 'Switch to light mode',
    toDark: themeToggle.dataset?.toDark || 'Switch to dark mode',
  };
  // Reading pages keep one still scene instead of changing it every few minutes.
  const calm = root.dataset.ambient === 'calm';

  function applyTheme() {
    const light = root.dataset.theme === 'light';
    const label = light ? labels.toDark : labels.toLight;
    themeToggle.setAttribute('aria-label', label);
    themeToggle.title = label;
    themeColor.content = light ? '#f4f8f7' : '#0b1525';
  }

  themeToggle.addEventListener('click', () => {
    const theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    root.dataset.theme = theme;
    applyTheme();
    try {
      localStorage.setItem('goodlist-site-appearance-v1', JSON.stringify({ theme }));
    } catch { /* Storage is optional. */ }
  });
  applyTheme();
  themeToggle.hidden = false;

  // Keep ordinary links available if the script is blocked or fails to load.
  const toggle = document.querySelector('.menu-toggle');
  if (toggle) {
    const nav = toggle.closest('nav');
    const actions = document.querySelector('.header-actions');
    const compact = window.matchMedia('(max-width: 52em)');
    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
    const setOpen = (open) => toggle.setAttribute('aria-expanded', String(open));

    function layoutMenu() {
      const focused = document.activeElement;
      const restoreFocus = nav.contains(focused);
      setOpen(false);
      toggle.hidden = !compact.matches;
      // Keep keyboard order identical to visual order at both sizes.
      if (compact.matches) actions.after(nav);
      else actions.before(nav);
      // Reparenting loses focus when a keyboard user zooms across the breakpoint.
      if (restoreFocus) {
        const visibleLink = focused.offsetWidth ? focused : nav.querySelector('.main-links a:not(.nav-start)');
        (compact.matches ? toggle : visibleLink).focus({ preventScroll: true });
      }
    }

    toggle.addEventListener('click', () => setOpen(!isOpen()));
    document.addEventListener('click', (event) => {
      if (isOpen() && (!nav.contains(event.target) || event.target.closest('a'))) setOpen(false);
    });
    document.addEventListener('focusin', (event) => {
      if (isOpen() && !nav.contains(event.target)) setOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !isOpen()) return;
      setOpen(false);
      toggle.focus();
    });
    if (compact.addEventListener) compact.addEventListener('change', layoutMenu);
    else compact.addListener(layoutMenu);
    layoutMenu();
  }

  function stopRotation() {
    if (timer === null) return;
    clearTimeout(timer);
    timer = null;
    remaining = Math.max(0, remaining - (Date.now() - startedAt));
  }

  function syncRotation() {
    if (calm || reduced.matches || document.hidden) { stopRotation(); return; }
    if (timer !== null) return;
    startedAt = Date.now();
    timer = setTimeout(() => {
      timer = null;
      if (reduced.matches || document.hidden) {
        remaining = 0;
        return;
      }
      const alternatives = styles.filter((candidate) => candidate !== root.dataset.background);
      root.dataset.background = alternatives[Math.floor(Math.random() * alternatives.length)];
      remaining = rotationMs;
      syncRotation();
    }, remaining);
  }

  function applyMotion() {
    root.dataset.motion = reduced.matches ? 'off' : 'on';
    root.dataset.pageHidden = String(document.hidden);
    syncRotation();
  }

  if (reduced.addEventListener) reduced.addEventListener('change', applyMotion);
  else if (reduced.addListener) reduced.addListener(applyMotion);
  document.addEventListener('visibilitychange', applyMotion);
  applyMotion();

  // A link that opens the page at a section lands there at once instead of
  // gliding through the whole page; smooth scrolling starts once it has loaded.
  if (window.location && window.location.hash) {
    root.dataset.arriving = '';
    window.addEventListener('load', () => {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => { delete root.dataset.arriving; }));
    }, { once: true });
  }

})();
