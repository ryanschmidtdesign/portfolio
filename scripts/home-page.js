/**
 * Ryan Schmidt Portfolio: Homepage "Desk Scene" Controller
 * Manages the above-the-fold desk scene, multi-mode live monitor workspace,
 * head-tracking delegation, search bar interaction, parallax, and lazy 3D runtime loading.
 */

(function () {
  'use strict';

  const SESSION_INTRO_KEY = 'rs_desk_intro_seen_v1';

  const deskSceneEl = document.getElementById('desk-scene');
  const connectorsSvgEl = document.getElementById('desk-connectors-svg');
  const monitorScreenEl = document.getElementById('desk-monitor-screen');
  const monitorSpillEl = document.getElementById('desk-monitor-spill');
  const monitorUiCanvasEl = document.querySelector('.desk-monitor__ui-canvas');
  const steamEl = document.getElementById('desk-steam');
  const codeTabs = Array.from(document.querySelectorAll('.desk-code-tab'));
  const codeLines = Array.from(document.querySelectorAll('.desk-code-line'));
  const workGridEl = document.querySelector('.home-work-grid');
  const cards = Array.from(document.querySelectorAll('.home-project-card'));
  const omnibarInput = document.getElementById('home-omnibar-input');
  const omnibarForm = document.getElementById('home-omnibar-form');
  const poseFallbackEl = document.getElementById('desk-pose-fallback');

  const motionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };
  const finePointerQuery = window.matchMedia
    ? window.matchMedia('(pointer: fine)')
    : { matches: false };

  let prefersReducedMotion = Boolean(motionQuery.matches);
  let isTabHidden = Boolean(document.hidden);
  let isHeroOutOfView = false;
  let scene3DController = null;
  let activeCardIndex = null;
  let headTurnDelayTimeout = null;
  let headResetTimeout = null;

  // Distinct abstract workspace configurations for the 4 projects / 4 idle modes (zero text)
  const WORKSPACE_MODES = [
    {
      codeProfile: [
        { w: 64, w2: 22, indent: 0, c: 'var(--code-accent)', c2: 'var(--code-sand)' },
        { w: 78, w2: 16, indent: 1, c: 'var(--code-sand)', c2: 'var(--code-sage)' },
        { w: 52, w2: 28, indent: 2, c: 'var(--code-sage)', c2: 'var(--code-accent)' },
        { w: 86, w2: 12, indent: 2, c: 'var(--code-sand)', c2: 'var(--code-muted)' },
        { w: 60, w2: 24, indent: 1, c: 'var(--code-accent)', c2: 'var(--code-sand)' },
        { w: 42, w2: 18, indent: 0, c: 'var(--code-muted)', c2: 'var(--code-sage)' },
        { w: 74, w2: 20, indent: 1, c: 'var(--code-sage)', c2: 'var(--code-sand)' },
        { w: 82, w2: 14, indent: 2, c: 'var(--code-sand)', c2: 'var(--code-accent)' }
      ]
    },
    {
      codeProfile: [
        { w: 48, w2: 32, indent: 0, c: 'var(--code-accent)', c2: 'var(--code-sage)' },
        { w: 84, w2: 14, indent: 1, c: 'var(--code-sage)', c2: 'var(--code-sand)' },
        { w: 68, w2: 22, indent: 2, c: 'var(--code-sand)', c2: 'var(--code-accent)' },
        { w: 54, w2: 30, indent: 3, c: 'var(--code-accent)', c2: 'var(--code-sand)' },
        { w: 76, w2: 18, indent: 2, c: 'var(--code-sand)', c2: 'var(--code-sage)' },
        { w: 62, w2: 24, indent: 1, c: 'var(--code-sage)', c2: 'var(--code-muted)' },
        { w: 40, w2: 28, indent: 0, c: 'var(--code-muted)', c2: 'var(--code-accent)' },
        { w: 72, w2: 20, indent: 1, c: 'var(--code-accent)', c2: 'var(--code-sand)' }
      ]
    },
    {
      codeProfile: [
        { w: 72, w2: 18, indent: 0, c: 'var(--code-sage)', c2: 'var(--code-sand)' },
        { w: 56, w2: 26, indent: 1, c: 'var(--code-sand)', c2: 'var(--code-accent)' },
        { w: 82, w2: 14, indent: 1, c: 'var(--code-accent)', c2: 'var(--code-sage)' },
        { w: 64, w2: 24, indent: 2, c: 'var(--code-sage)', c2: 'var(--code-sand)' },
        { w: 88, w2: 10, indent: 2, c: 'var(--code-sand)', c2: 'var(--code-muted)' },
        { w: 50, w2: 28, indent: 1, c: 'var(--code-muted)', c2: 'var(--code-sage)' },
        { w: 66, w2: 22, indent: 0, c: 'var(--code-sage)', c2: 'var(--code-accent)' },
        { w: 76, w2: 16, indent: 1, c: 'var(--code-sand)', c2: 'var(--code-sage)' }
      ]
    },
    {
      codeProfile: [
        { w: 44, w2: 34, indent: 0, c: 'var(--code-accent)', c2: 'var(--code-sand)' },
        { w: 62, w2: 26, indent: 1, c: 'var(--code-sand)', c2: 'var(--code-accent)' },
        { w: 58, w2: 28, indent: 1, c: 'var(--code-sage)', c2: 'var(--code-sand)' },
        { w: 66, w2: 24, indent: 1, c: 'var(--code-sand)', c2: 'var(--code-sage)' },
        { w: 52, w2: 30, indent: 1, c: 'var(--code-accent)', c2: 'var(--code-sand)' },
        { w: 36, w2: 18, indent: 0, c: 'var(--code-muted)', c2: 'var(--code-muted)' },
        { w: 70, w2: 22, indent: 1, c: 'var(--code-sage)', c2: 'var(--code-accent)' },
        { w: 60, w2: 26, indent: 1, c: 'var(--code-sand)', c2: 'var(--code-sage)' }
      ]
    }
  ];

  function isScenePaused() {
    return isTabHidden || isHeroOutOfView || prefersReducedMotion;
  }

  // =========================================================================
  // 1. Card Origin Offsets & Hover-Only Terracotta SVG Connectors
  //    Left cards (0, 1) start on visible left half of monitor (0.14, 0.29);
  //    Right cards (2, 3) start on visible right half of monitor (0.80, 0.87).
  //    Card 3 routes cleanly upward above the lamp before curving right.
  // =========================================================================
  const MONITOR_ANCHOR_PCTS = [0.14, 0.29, 0.80, 0.87];
  let connectorItems = [];

  function ensureConnectors() {
    if (!connectorsSvgEl || connectorItems.length === cards.length) return;
    connectorsSvgEl.innerHTML = '';
    connectorItems = cards.map((_, idx) => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      line.setAttribute('class', 'desk-connector__line');
      line.setAttribute('data-card', String(idx));
      const pulse = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      pulse.setAttribute('class', 'desk-connector__pulse');
      pulse.setAttribute('data-card', String(idx));
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('class', 'desk-connector__dot');
      dot.setAttribute('data-card', String(idx));
      dot.setAttribute('r', '2.5');
      connectorsSvgEl.appendChild(line);
      connectorsSvgEl.appendChild(pulse);
      connectorsSvgEl.appendChild(dot);
      return { line, pulse, dot };
    });
  }

  // H6: Removed dead perpetual dust-mote canvas variables & loop

  if (deskSceneEl) {
    // Subtle time-of-day ambient warmth (morning / afternoon / evening)
    const hour = new Date().getHours();
    const timeOfDay = (hour >= 6 && hour < 12)
      ? 'morning'
      : (hour >= 12 && hour < 18)
        ? 'afternoon'
        : 'evening';
    deskSceneEl.setAttribute('data-time-of-day', timeOfDay);
  }

  // Ambient monitor shimmer when visitor copies email (skip on keyboard-triggered ⌘K to avoid forced reflow)
  function pulseMonitorAmbient() {
    if (!monitorScreenEl || prefersReducedMotion) return;
    monitorScreenEl.classList.remove('is-ambient-ack');
    requestAnimationFrame(() => {
      monitorScreenEl.classList.add('is-ambient-ack');
    });
    clearTimeout(monitorScreenEl._ackTimer);
    monitorScreenEl._ackTimer = setTimeout(() => {
      monitorScreenEl.classList.remove('is-ambient-ack');
    }, 380);
  }

  document.addEventListener('rs:email-copied', pulseMonitorAmbient);

  function syncConnectorHighlight() {
    connectorItems.forEach(({ line, pulse, dot }, idx) => {
      const active = activeCardIndex === idx;
      line.classList.toggle('is-active', active);
      dot.classList.toggle('is-active', active);
      if (pulse) {
        if (typeof pulse.getAnimations === 'function') {
          pulse.getAnimations().forEach((a) => a.cancel());
        }
        pulse.classList.remove('is-active');
      }
    });
  }

  function updateCardOrigins() {
    if (!monitorScreenEl || !cards.length) return;
    const vw = window.innerWidth;
    if (vw < 1024) return;

    ensureConnectors();

    // Phase 1: Batch initial reset writes before any geometry reads
    const tagLists = Array.from(document.querySelectorAll('.home-project-card__tags')).map((list) => ({
      items: Array.from(list.querySelectorAll('li'))
    }));
    tagLists.forEach(({ items }) => {
      items.forEach((li) => li.classList.remove('is-wrapped'));
    });

    const anyCardActive = activeCardIndex !== null || cards.some((c) => c.matches(':hover') || c.matches(':focus-within'));
    if (workGridEl && !anyCardActive) {
      workGridEl.style.removeProperty('--work-grid-rest-h');
    }

    // Phase 2: Batch reads for tag wrapping and grid rest height
    const wrappedToApply = [];
    tagLists.forEach(({ items }) => {
      const tops = items.map((li) => li.getBoundingClientRect().top);
      for (let i = 1; i < items.length; i++) {
        if (tops[i] > tops[i - 1] + 2) {
          wrappedToApply.push(items[i]);
        }
      }
    });
    const maxRestH = (workGridEl && !anyCardActive)
      ? Math.max(...cards.map((c) => c.offsetHeight || 120))
      : 0;

    // Phase 3: Batch writes for wrapped tag state & grid rest height
    wrappedToApply.forEach((li) => li.classList.add('is-wrapped'));
    if (workGridEl && !anyCardActive && maxRestH > 0) {
      workGridEl.style.setProperty('--work-grid-rest-h', `${maxRestH}px`);
    }

    // Phase 4: Batch all remaining DOM geometry & computed style reads before writing CSS vars / SVG paths
    const monRect = monitorScreenEl.getBoundingClientRect();
    const updatedGridRect = workGridEl ? workGridEl.getBoundingClientRect() : null;
    const svgRect = connectorsSvgEl ? connectorsSvgEl.getBoundingClientRect() : null;
    const monViewportCenterX = monRect.left + monRect.width * 0.5;
    const monViewportCenterY = monRect.top + monRect.height * 0.5;

    const cardLayouts = cards.map((card) => {
      const ow = card.offsetWidth;
      if (updatedGridRect && ow > 0) {
        const comp = window.getComputedStyle(card);
        const arcY = parseFloat(comp.getPropertyValue('--card-arc-y')) || 0;
        const oh = card.offsetHeight;
        const ol = card.offsetLeft;
        const summaryEl = card.querySelector('.home-project-card__summary');
        let summaryExtraH = 0;
        if ((card.matches(':hover') || card.matches(':focus-within')) && summaryEl && summaryEl.offsetHeight > 0) {
          const sumComp = window.getComputedStyle(summaryEl);
          summaryExtraH = summaryEl.offsetHeight + (parseFloat(sumComp.marginTop) || 0);
        }
        const restH = Math.max(120, oh - summaryExtraH);
        const restLeft = updatedGridRect.left + ol;
        const alignedBottom = updatedGridRect.top + updatedGridRect.height + arcY;
        const restTop = alignedBottom - restH;
        return {
          restCenterX: restLeft + ow * 0.5,
          restCenterY: restTop + restH * 0.5,
          restBottomY: alignedBottom - 1
        };
      }
      const rect = card.getBoundingClientRect();
      return {
        restCenterX: rect.left + rect.width * 0.5,
        restCenterY: rect.top + rect.height * 0.5,
        restBottomY: rect.bottom - 4
      };
    });

    // Phase 5: Batch all style & SVG attribute writes
    if (connectorsSvgEl && svgRect && svgRect.width > 0 && svgRect.height > 0) {
      connectorsSvgEl.setAttribute('viewBox', `0 0 ${svgRect.width.toFixed(1)} ${svgRect.height.toFixed(1)}`);
    }

    const linesToMeasure = [];
    cards.forEach((card, idx) => {
      const { restCenterX, restCenterY, restBottomY } = cardLayouts[idx];
      const dx = Math.round(monViewportCenterX - restCenterX);
      const dy = Math.round(monViewportCenterY - restCenterY);
      card.style.setProperty('--from-mon-x', `${dx}px`);
      card.style.setProperty('--from-mon-y', `${dy}px`);

      const item = connectorItems[idx];
      if (item && svgRect && monRect.width > 0) {
        const anchorPct = MONITOR_ANCHOR_PCTS[idx] ?? 0.5;
        const startX = monRect.left + monRect.width * anchorPct - svgRect.left;
        const startY = monRect.top + monRect.height * 0.24 - svgRect.top;
        const endX = restCenterX - svgRect.left;
        const endY = restBottomY - svgRect.top;
        const vSpan = Math.max(40, startY - endY);
        const hSpan = endX - startX;

        const cp1X = idx === 3 ? startX + 8 : startX + hSpan * 0.24;
        const cp1Y = idx === 3 ? startY - vSpan * 0.78 : startY - vSpan * 0.56;
        const cp2X = idx === 3 ? endX - hSpan * 0.30 : endX - hSpan * 0.12;
        const cp2Y = idx === 3 ? endY + vSpan * 0.26 : endY + vSpan * 0.42;

        const dAttr = `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${cp1X.toFixed(1)} ${cp1Y.toFixed(1)}, ${cp2X.toFixed(1)} ${cp2Y.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`;
        if (item.lastD !== dAttr) {
          item.lastD = dAttr;
          item.line.setAttribute('d', dAttr);
          if (item.pulse) item.pulse.setAttribute('d', dAttr);
          linesToMeasure.push(item);
        }
        item.dot.setAttribute('cx', startX.toFixed(1));
        item.dot.setAttribute('cy', startY.toFixed(1));
      }
    });

    // Phase 6: Measure path lengths once for changed SVG paths, then apply CSS vars
    if (linesToMeasure.length) {
      const lengths = linesToMeasure.map((item) => Math.ceil(item.line.getTotalLength() || 360));
      linesToMeasure.forEach((item, i) => {
        const lenPx = `${lengths[i]}px`;
        item.line.style.setProperty('--path-len', lenPx);
        if (item.pulse) item.pulse.style.setProperty('--path-len', lenPx);
      });
    }
  }

  // =========================================================================
  // 2. Immediate First-Paint Layout Sync (zero artificial intro delay)
  // =========================================================================
  function runSessionLoadSequence() {
    updateCardOrigins();
  }

  // =========================================================================
  // 3. Fallback 5-Pose Crossfade Mode (if rigged 3D is disabled or WebGL fails)
  // =========================================================================
  function activatePoseFallback() {
    if (deskSceneEl) deskSceneEl.classList.add('is-fallback');
    if (!poseFallbackEl) return;
    poseFallbackEl.hidden = false;
    poseFallbackEl.querySelectorAll('img[data-src]').forEach((img) => {
      const src = img.getAttribute('data-src');
      if (src && img.getAttribute('src') !== src) {
        img.setAttribute('src', src);
      }
    });
  }

  // =========================================================================
  // 4. Monitor Workspace Renderer (Shared by Idle Loop & Card Hover/Focus)
  // =========================================================================
  function applyMonitorWorkspace(modeIndex, isCardActive) {
    const idx = ((modeIndex % 4) + 4) % 4;
    const cfg = WORKSPACE_MODES[idx];

    if (monitorScreenEl) {
      monitorScreenEl.setAttribute('data-layout', String(idx));
      if (isCardActive) {
        monitorScreenEl.setAttribute('data-active-card', String(idx));
      } else {
        monitorScreenEl.removeAttribute('data-active-card');
      }
    }

    if (monitorSpillEl) {
      if (isCardActive) {
        monitorSpillEl.setAttribute('data-active-card', String(idx));
      } else {
        monitorSpillEl.removeAttribute('data-active-card');
      }
    }

    if (monitorUiCanvasEl) {
      monitorUiCanvasEl.setAttribute('data-layout', String(idx));
    }

    // Switch active file tab bar in the code pane (abstract color only)
    codeTabs.forEach((tab, i) => {
      tab.classList.toggle('is-active', i === idx);
    });

    // Update syntax line structure in the code pane
    codeLines.forEach((line, i) => {
      const token = cfg.codeProfile[i % cfg.codeProfile.length];
      line.style.setProperty('--w', `${token.w}%`);
      line.style.setProperty('--w2', `${token.w2}%`);
      line.style.setProperty('--indent', String(token.indent));
      line.style.setProperty('--c', token.c);
      line.style.setProperty('--c2', token.c2);
    });
  }

  // =========================================================================
  // 5. Card Hover & Keyboard Focus -> Monitor & Bounce Tint Sync
  // =========================================================================
  function activateCard(index) {
    const switchingCards = headResetTimeout !== null;
    if (headResetTimeout) {
      clearTimeout(headResetTimeout);
      headResetTimeout = null;
    }
    if (headTurnDelayTimeout) {
      clearTimeout(headTurnDelayTimeout);
      headTurnDelayTimeout = null;
    }
    activeCardIndex = index;

    syncConnectorHighlight();
    applyMonitorWorkspace(index, true);

    const delayMs = prefersReducedMotion || switchingCards ? 0 : 25;
    if (delayMs === 0) {
      if (scene3DController) {
        scene3DController.setCardTarget(index);
      }
      return;
    }
    headTurnDelayTimeout = setTimeout(() => {
      headTurnDelayTimeout = null;
      if (activeCardIndex !== index) return;
      if (scene3DController) {
        scene3DController.setCardTarget(index);
      }
    }, delayMs);
  }

  function deactivateCard() {
    if (headTurnDelayTimeout) {
      clearTimeout(headTurnDelayTimeout);
      headTurnDelayTimeout = null;
    }
    activeCardIndex = null;

    syncConnectorHighlight();

    // Return monitor & bounce tint to rest together after 220ms with no card hovered
    if (headResetTimeout) clearTimeout(headResetTimeout);
    headResetTimeout = setTimeout(() => {
      headResetTimeout = null;
      if (activeCardIndex === null) {
        if (monitorScreenEl) {
          monitorScreenEl.removeAttribute('data-active-card');
        }
        if (monitorSpillEl) {
          monitorSpillEl.removeAttribute('data-active-card');
        }
        applyMonitorWorkspace(uiStep % 4, false);
        if (scene3DController) {
          scene3DController.setCardTarget('rest');
        }
      }
    }, 220);
  }

  cards.forEach((card, idx) => {
    card.addEventListener('pointerenter', () => activateCard(idx));
    card.addEventListener('pointerleave', () => deactivateCard());
    card.addEventListener('focusin', () => activateCard(idx));
    card.addEventListener('focusout', (e) => {
      if (!card.contains(e.relatedTarget)) {
        deactivateCard();
      }
    });
  });

  // =========================================================================
  // 6. Monitor Idle Loop (Jittered 3.8s-5.8s) + Tactile Prop Clicks
  // =========================================================================
  let uiStep = 0;
  let monitorTimeoutId = null;

  function scheduleNextMonitorStep() {
    if (monitorTimeoutId) clearTimeout(monitorTimeoutId);
    if (isScenePaused()) {
      monitorTimeoutId = null;
      return;
    }
    const nextDelay = 3800 + Math.random() * 2000;
    monitorTimeoutId = setTimeout(() => {
      monitorTimeoutId = null;
      if (!isScenePaused() && activeCardIndex === null && headResetTimeout === null) {
        uiStep = (uiStep + 1) % 4;
        applyMonitorWorkspace(uiStep, false);
      }
      scheduleNextMonitorStep();
    }, nextDelay);
  }

  // Subtle organic steam cycle variation on each animation iteration
  if (steamEl && !prefersReducedMotion) {
    steamEl.querySelectorAll('.desk-steam__wisp').forEach((wisp) => {
      wisp.addEventListener('animationiteration', () => {
        wisp.style.animationDuration = `${(3.1 + Math.random() * 1.7).toFixed(2)}s`;
      });
    });
  }

  // =========================================================================
  // 7. Search Bar Focus Interaction (Monitor Thinking Pulse)
  // =========================================================================
  function handleOmnibarFocus(focused) {
    document.body.classList.toggle('is-omnibar-focused', focused);
    if (focused) {
      if (headResetTimeout) {
        clearTimeout(headResetTimeout);
        headResetTimeout = null;
      }
      if (headTurnDelayTimeout) {
        clearTimeout(headTurnDelayTimeout);
        headTurnDelayTimeout = null;
      }
      activeCardIndex = null;
      syncConnectorHighlight();
      if (monitorScreenEl) {
        monitorScreenEl.removeAttribute('data-active-card');
      }
      if (monitorSpillEl) {
        monitorSpillEl.removeAttribute('data-active-card');
      }
      if (scene3DController && typeof scene3DController.setCardTarget === 'function') {
        scene3DController.setCardTarget('rest');
      }
    }
  }

  if (omnibarForm) {
    omnibarForm.addEventListener('pointerenter', () => {
      if (activeCardIndex === null) {
        if (headResetTimeout) {
          clearTimeout(headResetTimeout);
          headResetTimeout = null;
          if (monitorScreenEl) {
            monitorScreenEl.removeAttribute('data-active-card');
          }
          if (monitorSpillEl) {
            monitorSpillEl.removeAttribute('data-active-card');
          }
          applyMonitorWorkspace(uiStep % 4, false);
        }
        if (scene3DController && typeof scene3DController.setCardTarget === 'function') {
          scene3DController.setCardTarget('rest');
        }
      }
    });
    omnibarForm.addEventListener('focusin', () => handleOmnibarFocus(true));
    omnibarForm.addEventListener('focusout', (e) => {
      if (!omnibarForm.contains(e.relatedTarget)) {
        handleOmnibarFocus(false);
      }
    });
  } else if (omnibarInput) {
    omnibarInput.addEventListener('focus', () => handleOmnibarFocus(true));
    omnibarInput.addEventListener('blur', () => handleOmnibarFocus(false));
  }

  // =========================================================================
  // 8. Reduced Motion, Tab Visibility & Viewport Pause Management
  // =========================================================================
  function syncPauseState() {
    const paused = isScenePaused();
    document.body.classList.toggle('is-scene-paused', paused);

    if (paused) {
      if (monitorTimeoutId) {
        clearTimeout(monitorTimeoutId);
        monitorTimeoutId = null;
      }
      if (deskSceneEl && prefersReducedMotion) {
        deskSceneEl.style.setProperty('--scene-px', '0px');
        deskSceneEl.style.setProperty('--scene-py', '0px');
        deskSceneEl.style.setProperty('--lamp-px', '0px');
        deskSceneEl.style.setProperty('--lamp-py', '0px');
      }
    } else {
      scheduleNextMonitorStep();
    }

    if (scene3DController) {
      scene3DController.setPaused(isTabHidden || isHeroOutOfView);
      scene3DController.setReducedMotion(prefersReducedMotion);
    }
  }

  document.addEventListener('visibilitychange', () => {
    isTabHidden = Boolean(document.hidden);
    syncPauseState();
  });

  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', (e) => {
      prefersReducedMotion = Boolean(e.matches);
      syncPauseState();
    });
  }

  if ('IntersectionObserver' in window && deskSceneEl) {
    const heroObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isHeroOutOfView = !entry.isIntersecting && entry.intersectionRatio <= 0;
          syncPauseState();
        });
      },
      { threshold: [0, 0.05] }
    );
    heroObserver.observe(deskSceneEl);
  }

  // =========================================================================
  // 10. Header Active Nav & Resize Listeners
  // =========================================================================
  function updateActiveNav() {
    const headerNavLinks = document.querySelectorAll('.site-header__link');
    headerNavLinks.forEach((link) => {
      const href = link.getAttribute('href');
      if (href === '#work' || href === '#top') {
        link.classList.add('is-current');
        link.setAttribute('aria-current', 'page');
      } else if (href && href.startsWith('#')) {
        link.classList.remove('is-current');
        link.removeAttribute('aria-current');
      }
    });
  }

  window.addEventListener('hashchange', updateActiveNav);
  window.addEventListener('resize', () => {
    requestAnimationFrame(updateCardOrigins);
    syncPauseState();
  });

  // =========================================================================
  // 11. Lazy-Load 3D Runtime After Text and Cards Render
  // =========================================================================
  function lazyLoad3DScene() {
    if (!deskSceneEl) return;
    const mode = deskSceneEl.getAttribute('data-scene-mode') || 'three';
    if (mode === 'poses') {
      activatePoseFallback();
      return;
    }

    let sceneBooted = false;
    const bootScene = () => {
      if (sceneBooted) return;
      sceneBooted = true;
      import('./desk-scene.js?v=178')
        .then((mod) => {
          if (mod && typeof mod.initDeskScene3D === 'function') {
            scene3DController = mod.initDeskScene3D({
              onMonitorSync: updateCardOrigins,
              onFallback: activatePoseFallback
            });
            syncPauseState();
            if (scene3DController && activeCardIndex !== null) {
              scene3DController.setCardTarget(activeCardIndex);
            }
            const resyncSceneAndCards = () => {
              if (scene3DController && typeof scene3DController.syncOverlaysAndResize === 'function') {
                scene3DController.syncOverlaysAndResize();
              } else {
                updateCardOrigins();
              }
            };
            if (document.fonts) {
              if (document.fonts.ready) {
                document.fonts.ready.then(resyncSceneAndCards);
              }
              if (typeof document.fonts.addEventListener === 'function') {
                document.fonts.addEventListener('loadingdone', resyncSceneAndCards);
              }
            }
            if (document.readyState !== 'complete') {
              window.addEventListener('load', resyncSceneAndCards, { once: true });
            } else {
              requestAnimationFrame(resyncSceneAndCards);
            }
            if (typeof ResizeObserver === 'function' && workGridEl) {
              let tagResyncRaf = null;
              const ro = new ResizeObserver(() => {
                if (activeCardIndex !== null) return;
                if (tagResyncRaf) return;
                tagResyncRaf = requestAnimationFrame(() => {
                  tagResyncRaf = null;
                  if (activeCardIndex === null) {
                    resyncSceneAndCards();
                  }
                });
              });
              document.querySelectorAll('.home-project-card__tags').forEach((t) => ro.observe(t));
            }
          }
        })
        .catch(() => {
          activatePoseFallback();
        });
    };

    if (window.innerWidth < 1024 && typeof IntersectionObserver === 'function') {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          io.disconnect();
          bootScene();
        }
      }, { rootMargin: '250px 0px' });
      io.observe(deskSceneEl);
      return;
    }

    bootScene();
  }

  // Initialize immediately for HTML layout and start desk scene in parallel (preloaded in <head>)
  runSessionLoadSequence();
  updateActiveNav();
  syncPauseState();
  lazyLoad3DScene();
})();
