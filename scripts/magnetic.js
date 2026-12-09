// ============================================================================
// Tactile Motion: Dynamic Ambient Spotlight + Spring Magnetic Physics
// ============================================================================
(function () {
  'use strict';

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasFinePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;

  // 1. Dynamic Cursor-Following Ambient Illumination across Cards & Docks
  const spotlightSelector = [
    '.home-project-card',
    '.case-study-next'
  ].join(', ');

  const cards = document.querySelectorAll(spotlightSelector);
  const magneticTargets = document.querySelectorAll('#ai-mini-send, .home-omnibar-send');
  const cachedRects = new WeakMap();

  if (hasFinePointer && !prefersReduced && (cards.length || magneticTargets.length)) {
    const clearCachedRects = () => {
      cards.forEach((el) => cachedRects.delete(el));
      magneticTargets.forEach((el) => cachedRects.delete(el));
    };
    window.addEventListener('scroll', clearCachedRects, { passive: true });
    window.addEventListener('resize', clearCachedRects, { passive: true });
  }

  function getCachedRect(el) {
    let rect = cachedRects.get(el);
    if (!rect) {
      rect = el.getBoundingClientRect();
      cachedRects.set(el, rect);
    }
    return rect;
  }

  if (cards.length && !prefersReduced && hasFinePointer) {
    cards.forEach((card) => {
      let isHovered = false;
      let rafId = null;

      card.addEventListener('pointerenter', () => {
        isHovered = true;
        cachedRects.set(card, card.getBoundingClientRect());
      });

      card.addEventListener('pointermove', (e) => {
        if (!isHovered) return;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          const rect = getCachedRect(card);
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;

          card.style.setProperty('--mouse-x', `${x.toFixed(0)}px`);
          card.style.setProperty('--mouse-y', `${y.toFixed(0)}px`);
        });
      });

      card.addEventListener('pointerleave', () => {
        isHovered = false;
        cachedRects.delete(card);
        if (rafId) cancelAnimationFrame(rafId);
      });
    });
  }

  // 2. Spring Magnetic Micro-Pull for Primary Controls
  if (hasFinePointer && !prefersReduced) {
    magneticTargets.forEach((el) => {
      let rafId = null;

      el.addEventListener('pointerenter', () => {
        el.classList.add('is-magnetic-active');
        cachedRects.set(el, el.getBoundingClientRect());
      });

      el.addEventListener('pointermove', (e) => {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          const rect = getCachedRect(el);
          const centerX = rect.left + rect.width / 2;
          const centerY = rect.top + rect.height / 2;
          const deltaX = e.clientX - centerX;
          const deltaY = e.clientY - centerY;

          const maxPull = 3.5;
          const pullX = Math.max(-maxPull, Math.min(maxPull, deltaX * 0.22));
          const pullY = Math.max(-maxPull, Math.min(maxPull, deltaY * 0.22));

          el.style.setProperty('--mag-x', `${pullX.toFixed(2)}px`);
          el.style.setProperty('--mag-y', `${pullY.toFixed(2)}px`);
        });
      });

      el.addEventListener('pointerleave', () => {
        if (rafId) cancelAnimationFrame(rafId);
        cachedRects.delete(el);
        el.classList.remove('is-magnetic-active');
        el.style.setProperty('--mag-x', '0px');
        el.style.setProperty('--mag-y', '0px');
      });
    });
  }
})();
