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
  const lampHitEl = document.getElementById('desk-lamp-hit');
  const mugHitEl = document.getElementById('desk-mug-hit');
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

  // H6: Subtle Lamp-Cone Ambient Dust Motes (14 particles, DPR-scaled, dt-based laminar wake, paused off-screen)
  let dustRafId = null;
  let dustCanvas = null;
  let dustCtx = null;
  let lastDustAt = 0;
  const dustParticles = Array.from({ length: 14 }, (_, i) => ({
    x: 0.56 + ((i * 0.031) % 0.22),
    y: 0.45 + ((i * 0.073) % 0.28),
    r: 0.95 + (i % 3) * 0.45,
    vx: (i % 2 === 0 ? 1 : -1) * (0.0022 + (i % 4) * 0.0008),
    vy: 0.0026 + (i % 3) * 0.0011,
    vxWake: 0,
    vyWake: 0,
    phase: i * 1.17
  }));

  // Subtle damped whole-scene pointer parallax (±4px) + counter-drifting lamp wash
  const parallaxState = {
    targetX: 0,
    targetY: 0,
    curX: 0,
    curY: 0
  };

  // Shared passive pointer state for laminar dust wake & limestone specular card hairline
  const pointerState = {
    x: -9999,
    y: -9999,
    prevX: null,
    prevY: null,
    vx: 0,
    vy: 0,
    lastMoveAt: 0,
    specRaf: false
  };

  function updateCardSpecular() {
    pointerState.specRaf = false;
    if (!cards.length || prefersReducedMotion || !finePointerQuery.matches) return;
    const px = pointerState.x;
    const py = pointerState.y;
    const proximity = 150;
    // Batch all geometry reads before mutating styles (prevents layout thrashing)
    const rects = cards.map((card) => card.getBoundingClientRect());
    cards.forEach((card, i) => {
      const rect = rects[i];
      const localX = px - rect.left;
      const localY = py - rect.top;
      const dx = Math.max(rect.left - px, 0, px - rect.right);
      const dy = Math.max(rect.top - py, 0, py - rect.bottom);
      const dist = Math.hypot(dx, dy);
      if (dist <= proximity) {
        const strength = dist === 0 ? 1 : Math.max(0, 1 - dist / proximity);
        card.style.setProperty('--spec-x', `${localX.toFixed(1)}px`);
        card.style.setProperty('--spec-y', `${localY.toFixed(1)}px`);
        card.style.setProperty('--spec-o', (strength * 0.92).toFixed(3));
      } else if (card.style.getPropertyValue('--spec-o') !== '0') {
        card.style.setProperty('--spec-o', '0');
      }
    });
  }

  if (finePointerQuery.matches) {
    document.addEventListener('pointermove', (e) => {
      if (prefersReducedMotion || isTabHidden) return;
      const now = performance.now();
      if (pointerState.prevX !== null) {
        pointerState.vx = Math.max(-42, Math.min(42, e.clientX - pointerState.prevX));
        pointerState.vy = Math.max(-42, Math.min(42, e.clientY - pointerState.prevY));
      }
      pointerState.prevX = e.clientX;
      pointerState.prevY = e.clientY;
      pointerState.x = e.clientX;
      pointerState.y = e.clientY;
      pointerState.lastMoveAt = now;

      if (window.innerWidth >= 1024) {
        parallaxState.targetX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
        parallaxState.targetY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
      }

      if (!pointerState.specRaf && !isHeroOutOfView) {
        pointerState.specRaf = true;
        requestAnimationFrame(updateCardSpecular);
      }
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
      pointerState.x = -9999;
      pointerState.y = -9999;
      pointerState.prevX = null;
      pointerState.prevY = null;
      parallaxState.targetX = 0;
      parallaxState.targetY = 0;
      cards.forEach((card) => card.style.setProperty('--spec-o', '0'));
    }, { passive: true });
  }

  if (deskSceneEl) {
    // Subtle time-of-day ambient warmth (morning / afternoon / evening)
    const hour = new Date().getHours();
    const timeOfDay = (hour >= 6 && hour < 12)
      ? 'morning'
      : (hour >= 12 && hour < 18)
        ? 'afternoon'
        : 'evening';
    deskSceneEl.setAttribute('data-time-of-day', timeOfDay);

    dustCanvas = document.createElement('canvas');
    dustCanvas.className = 'desk-dust-canvas';
    dustCanvas.setAttribute('aria-hidden', 'true');
    deskSceneEl.appendChild(dustCanvas);
    dustCtx = dustCanvas.getContext('2d');
  }

  // Ambient monitor shimmer when visitor copies email or opens ⌘K
  function pulseMonitorAmbient() {
    if (!monitorScreenEl || prefersReducedMotion) return;
    monitorScreenEl.classList.remove('is-ambient-ack');
    void monitorScreenEl.offsetWidth;
    monitorScreenEl.classList.add('is-ambient-ack');
    clearTimeout(monitorScreenEl._ackTimer);
    monitorScreenEl._ackTimer = setTimeout(() => {
      monitorScreenEl.classList.remove('is-ambient-ack');
    }, 380);
  }

  document.addEventListener('rs:email-copied', pulseMonitorAmbient);
  document.addEventListener('rs:cmdk-open', pulseMonitorAmbient);

  function renderDustFrame(now) {
    if (!dustCanvas || !dustCtx || isScenePaused() || window.innerWidth < 1024) {
      dustRafId = null;
      lastDustAt = 0;
      return;
    }
    const dt = lastDustAt ? Math.min(0.05, Math.max(0.001, (now - lastDustAt) / 1000)) : 0.016;
    lastDustAt = now;

    // Smoothly update whole-scene pointer parallax (±4px X, ±2px Y) & counter-drifting lamp wash
    if (deskSceneEl && finePointerQuery.matches) {
      const pAlpha = 1 - Math.exp(-5.5 * dt);
      parallaxState.curX += (parallaxState.targetX - parallaxState.curX) * pAlpha;
      parallaxState.curY += (parallaxState.targetY - parallaxState.curY) * pAlpha;
      deskSceneEl.style.setProperty('--scene-px', `${(parallaxState.curX * 4).toFixed(2)}px`);
      deskSceneEl.style.setProperty('--scene-py', `${(parallaxState.curY * 2).toFixed(2)}px`);
      deskSceneEl.style.setProperty('--lamp-px', `${(-parallaxState.curX * 2.5).toFixed(2)}px`);
      deskSceneEl.style.setProperty('--lamp-py', `${(-parallaxState.curY * 1.5).toFixed(2)}px`);
    }

    const w = dustCanvas.clientWidth;
    const h = dustCanvas.clientHeight;
    if (w > 0 && h > 0) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (dustCanvas.width !== targetW || dustCanvas.height !== targetH) {
        dustCanvas.width = targetW;
        dustCanvas.height = targetH;
      }
      dustCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const tod = deskSceneEl ? deskSceneEl.getAttribute('data-time-of-day') : 'afternoon';
      const isEvening = tod === 'evening';
      const moteRgb = isEvening ? '255, 224, 174' : '255, 242, 220';
      const hasRecentCursor = finePointerQuery.matches && (now - pointerState.lastMoveAt) < 180;
      let cursorNormX = -1;
      let cursorNormY = -1;
      if (hasRecentCursor) {
        const rect = dustCanvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          cursorNormX = (pointerState.x - rect.left) / rect.width;
          cursorNormY = (pointerState.y - rect.top) / rect.height;
        }
      }

      const wakeDamp = Math.pow(0.94, dt * 60);
      dustCtx.clearRect(0, 0, w, h);
      dustParticles.forEach((p) => {
        // Laminar cursor wake inside the lamp cone
        if (hasRecentCursor && cursorNormX >= 0.45 && cursorNormX <= 0.88 && cursorNormY >= 0.35 && cursorNormY <= 0.85) {
          const dx = p.x - cursorNormX;
          const dy = p.y - cursorNormY;
          const dist = Math.hypot(dx, dy);
          const radius = 0.14;
          if (dist < radius) {
            const falloff = (1 - dist / radius) * (1 - dist / radius);
            p.vxWake += (pointerState.vx / Math.max(w, 1)) * falloff * 0.14;
            p.vyWake += (pointerState.vy / Math.max(h, 1)) * falloff * 0.14;
            p.vxWake += (-dy * 0.0022) * falloff;
            p.vyWake += (dx * 0.0022) * falloff;
          }
        }
        p.vxWake *= wakeDamp;
        p.vyWake *= wakeDamp;

        p.x += p.vx * dt + p.vxWake * (dt * 60);
        p.y += p.vy * dt + p.vyWake * (dt * 60);
        if (p.x > 0.78) p.x -= 0.22;
        if (p.x < 0.56) p.x += 0.22;
        if (p.y > 0.73) p.y = 0.45;
        if (p.y < 0.44) p.y = 0.72;
        const driftX = p.x + Math.sin(now * 0.0005 + p.phase) * 0.009;
        // Soft radial falloff so motes glow warmest right inside the lamp cone
        const coneDist = Math.hypot((driftX - 0.67) / 0.12, (p.y - 0.59) / 0.14);
        const coneWeight = Math.max(0, 1 - coneDist * coneDist);
        const baseAlpha = isEvening ? 0.18 : tod === 'morning' ? 0.08 : 0.13;
        const alpha = coneWeight * (baseAlpha + 0.10 * (0.5 + 0.5 * Math.sin(now * 0.0009 + p.phase)));
        if (alpha > 0.008) {
          dustCtx.beginPath();
          dustCtx.fillStyle = `rgba(${moteRgb}, ${alpha.toFixed(3)})`;
          dustCtx.arc(driftX * w, p.y * h, p.r, 0, Math.PI * 2);
          dustCtx.fill();
        }
      });
    }
    dustRafId = requestAnimationFrame(renderDustFrame);
  }

  function syncConnectorHighlight() {
    connectorItems.forEach(({ line, pulse, dot }, idx) => {
      const active = activeCardIndex === idx;
      line.classList.toggle('is-active', active);
      dot.classList.toggle('is-active', active);
      if (pulse) {
        if (active && !prefersReducedMotion) {
          if (typeof pulse.animate === 'function') {
            pulse.getAnimations().forEach((a) => a.cancel());
            const len = parseFloat(pulse.style.getPropertyValue('--path-len')) || 360;
            pulse.animate(
              [
                { strokeDashoffset: '26px', opacity: 0 },
                { opacity: 0.95, offset: 0.18 },
                { opacity: 0.85, offset: 0.82 },
                { strokeDashoffset: `${-len}px`, opacity: 0 }
              ],
              { duration: 520, delay: 180, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
            );
          } else {
            pulse.classList.remove('is-active');
            pulse.classList.add('is-active');
          }
        } else {
          if (typeof pulse.getAnimations === 'function') {
            pulse.getAnimations().forEach((a) => a.cancel());
          }
          pulse.classList.remove('is-active');
        }
      }
    });
  }

  function updateCardOrigins() {
    if (!monitorScreenEl || !cards.length) return;
    const vw = window.innerWidth;
    if (vw < 1024) return;

    ensureConnectors();

    // Prevent wrapped card tag lines from ever starting with a leading middot separator
    document.querySelectorAll('.home-project-card__tags').forEach((list) => {
      const items = Array.from(list.querySelectorAll('li'));
      items.forEach((li) => li.classList.remove('is-wrapped'));
      items.forEach((li, i) => {
        if (i === 0) return;
        const prevRect = items[i - 1].getBoundingClientRect();
        const currRect = li.getBoundingClientRect();
        if (currRect.top > prevRect.top + 2) {
          li.classList.add('is-wrapped');
        }
      });
    });

    const monRect = monitorScreenEl.getBoundingClientRect();
    const monViewportCenterX = monRect.left + monRect.width * 0.5;
    const monViewportCenterY = monRect.top + monRect.height * 0.5;
    const gridRect = workGridEl ? workGridEl.getBoundingClientRect() : null;
    const svgRect = connectorsSvgEl ? connectorsSvgEl.getBoundingClientRect() : null;

    if (connectorsSvgEl && svgRect && svgRect.width > 0 && svgRect.height > 0) {
      connectorsSvgEl.setAttribute('viewBox', `0 0 ${svgRect.width.toFixed(1)} ${svgRect.height.toFixed(1)}`);
    }

    const anyCardActive = activeCardIndex !== null || cards.some((c) => c.matches(':hover') || c.matches(':focus-within'));
    if (gridRect && workGridEl && !anyCardActive) {
      workGridEl.style.removeProperty('--work-grid-rest-h');
      const maxRestH = Math.max(
        ...cards.map((c) => c.offsetHeight || 120)
      );
      if (maxRestH > 0) {
        workGridEl.style.setProperty('--work-grid-rest-h', `${maxRestH}px`);
      }
    }

    const updatedGridRect = workGridEl ? workGridEl.getBoundingClientRect() : gridRect;
    const monRectUpdated = monitorScreenEl.getBoundingClientRect();

    cards.forEach((card, idx) => {
      let restCenterX;
      let restCenterY;
      let restBottomY;

      if (updatedGridRect && card.offsetWidth > 0) {
        const comp = window.getComputedStyle(card);
        const arcY = parseFloat(comp.getPropertyValue('--card-arc-y')) || 0;
        const summaryEl = card.querySelector('.home-project-card__summary');
        let summaryExtraH = 0;
        if (card.matches(':hover') || card.matches(':focus-within')) {
          if (summaryEl && summaryEl.offsetHeight > 0) {
            const sumComp = window.getComputedStyle(summaryEl);
            summaryExtraH = summaryEl.offsetHeight + (parseFloat(sumComp.marginTop) || 0);
          }
        }
        const restW = card.offsetWidth;
        const restH = Math.max(120, card.offsetHeight - summaryExtraH);
        const restLeft = updatedGridRect.left + card.offsetLeft;
        const alignedBottom = updatedGridRect.top + updatedGridRect.height + arcY;
        const restTop = alignedBottom - restH;

        restCenterX = restLeft + restW * 0.5;
        restCenterY = restTop + restH * 0.5;
        // Connect cleanly to the pinned bottom-center border edge (hovered card grows upward, bottom stays aligned)
        restBottomY = alignedBottom - 1;
      } else {
        const rect = card.getBoundingClientRect();
        restCenterX = rect.left + rect.width * 0.5;
        restCenterY = rect.top + rect.height * 0.5;
        restBottomY = rect.bottom - 4;
      }

      const dx = Math.round(monViewportCenterX - restCenterX);
      const dy = Math.round(monViewportCenterY - restCenterY);
      card.style.setProperty('--from-mon-x', `${dx}px`);
      card.style.setProperty('--from-mon-y', `${dy}px`);

      // Compute single smooth upward curve from visible monitor screen point to card bottom-center
      // For outer right Card 3 (idx === 3), rise steeply first to stay completely clear of the lamp shade
      const item = connectorItems[idx];
      if (item && svgRect && monRectUpdated.width > 0) {
        const anchorPct = MONITOR_ANCHOR_PCTS[idx] ?? 0.5;
        const startX = monRectUpdated.left + monRectUpdated.width * anchorPct - svgRect.left;
        const startY = monRectUpdated.top + monRectUpdated.height * 0.24 - svgRect.top;
        const endX = restCenterX - svgRect.left;
        const endY = restBottomY - svgRect.top;
        const vSpan = Math.max(40, startY - endY);
        const hSpan = endX - startX;

        const cp1X = idx === 3 ? startX + 8 : startX + hSpan * 0.24;
        const cp1Y = idx === 3 ? startY - vSpan * 0.78 : startY - vSpan * 0.56;
        const cp2X = idx === 3 ? endX - hSpan * 0.30 : endX - hSpan * 0.12;
        const cp2Y = idx === 3 ? endY + vSpan * 0.26 : endY + vSpan * 0.42;

        const dAttr = `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${cp1X.toFixed(1)} ${cp1Y.toFixed(1)}, ${cp2X.toFixed(1)} ${cp2Y.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`;
        item.line.setAttribute('d', dAttr);
        if (item.pulse) item.pulse.setAttribute('d', dAttr);
        item.dot.setAttribute('cx', startX.toFixed(1));
        item.dot.setAttribute('cy', startY.toFixed(1));

        const pathLen = Math.ceil(item.line.getTotalLength() || 360);
        item.line.style.setProperty('--path-len', `${pathLen}px`);
        if (item.pulse) item.pulse.style.setProperty('--path-len', `${pathLen}px`);
      }
    });
  }

  // =========================================================================
  // 2. Once-Per-Session Load Sequence (<= 1.5s total)
  // =========================================================================
  function runSessionLoadSequence() {
    updateCardOrigins();
    if (prefersReducedMotion) return;

    let alreadySeen = false;
    try {
      alreadySeen = sessionStorage.getItem(SESSION_INTRO_KEY) === '1';
      if (!alreadySeen) {
        sessionStorage.setItem(SESSION_INTRO_KEY, '1');
      }
    } catch (_) {}

    if (alreadySeen) return;

    document.body.classList.add('is-desk-intro');
    requestAnimationFrame(() => {
      setTimeout(() => {
        document.body.classList.remove('is-desk-intro');
        updateCardOrigins();
      }, 1360);
    });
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

  // Clickable Lamp: toggles warm evening / daylight studio lighting
  if (lampHitEl && deskSceneEl) {
    lampHitEl.addEventListener('click', () => {
      const current = deskSceneEl.getAttribute('data-time-of-day') || 'afternoon';
      const next = current === 'evening' ? 'morning' : 'evening';
      deskSceneEl.setAttribute('data-time-of-day', next);
      if (scene3DController && typeof scene3DController.syncTimeOfDay === 'function') {
        scene3DController.syncTimeOfDay();
      }
    });
  }

  // Clickable Mug: emits a fresh warm puff of steam
  if (mugHitEl && steamEl) {
    let steamPuffTimer = null;
    mugHitEl.addEventListener('click', () => {
      if (prefersReducedMotion) return;
      steamEl.classList.remove('is-puffing');
      // Next frame ensures CSS transition replays smoothly without synchronous reflow
      requestAnimationFrame(() => {
        steamEl.classList.add('is-puffing');
      });
      clearTimeout(steamPuffTimer);
      steamPuffTimer = setTimeout(() => {
        steamEl.classList.remove('is-puffing');
      }, 760);
    });
  }

  // Clickable Monitor: cycles workspace preview with subtle shimmer acknowledgement
  if (monitorScreenEl) {
    monitorScreenEl.addEventListener('click', () => {
      uiStep = (uiStep + 1) % 4;
      applyMonitorWorkspace(uiStep, false);
      pulseMonitorAmbient();
      if (scene3DController && typeof scene3DController.setCardTarget === 'function') {
        scene3DController.setCardTarget(uiStep);
      }
      scheduleNextMonitorStep();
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
      if (dustRafId) {
        cancelAnimationFrame(dustRafId);
        dustRafId = null;
        lastDustAt = 0;
      }
      if (deskSceneEl && prefersReducedMotion) {
        deskSceneEl.style.setProperty('--scene-px', '0px');
        deskSceneEl.style.setProperty('--scene-py', '0px');
        deskSceneEl.style.setProperty('--lamp-px', '0px');
        deskSceneEl.style.setProperty('--lamp-py', '0px');
      }
    } else {
      scheduleNextMonitorStep();
      if (!dustRafId && dustCanvas && window.innerWidth >= 1024) {
        dustRafId = requestAnimationFrame(renderDustFrame);
      }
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

    import('./desk-scene.js?v=168')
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
            updateCardOrigins();
            if (scene3DController && typeof scene3DController.syncOverlaysAndResize === 'function') {
              scene3DController.syncOverlaysAndResize();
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
  }

  // Initialize immediately for HTML layout and start desk scene in parallel (preloaded in <head>)
  runSessionLoadSequence();
  updateActiveNav();
  syncPauseState();
  lazyLoad3DScene();
})();
