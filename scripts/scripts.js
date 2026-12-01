// ============================================================================
// Privacy-Safe Interaction Analytics (Vercel Blob)
// ============================================================================
(function () {
  const SESSION_KEY = "rs_sid";

  function getSessionId() {
    try {
      let sid = sessionStorage.getItem(SESSION_KEY);
      if (!sid) {
        sid = (window.crypto && typeof window.crypto.randomUUID === "function")
          ? window.crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
        sessionStorage.setItem(SESSION_KEY, sid);
      }
      return sid;
    } catch (_) {
      return "";
    }
  }

  window.rsTrack = function rsTrack(event, details = {}) {
    if (!event || typeof event !== "string") return;
    try {
      const payload = JSON.stringify({
        event,
        source: details.source || "ui",
        label: details.label || "",
        ...(details.response ? { response: String(details.response).slice(0, 1200) } : {}),
        page: window.location.pathname || "/",
        referrer: document.referrer || "",
        sessionId: getSessionId()
      });

      if (navigator.sendBeacon && typeof Blob === "function") {
        const sent = navigator.sendBeacon("/api/track", new Blob([payload], { type: "application/json" }));
        if (sent) return;
      }

      if (typeof fetch === "function") {
        fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true
        }).catch(() => {});
      }
    } catch (_) {}
  };

  document.addEventListener("click", (e) => {
    const resumeLink = e.target.closest('a[href*="ryan-schmidt-resume.pdf"], a[href="/resume"], a[href="/resume.pdf"]');
    if (resumeLink) {
      window.rsTrack("resume_click", {
        source: resumeLink.closest(".site-header") ? "header_nav" : "page_link",
        label: resumeLink.getAttribute("href") || ""
      });
    }

    const linkedinLink = e.target.closest('a[href*="linkedin.com/in/ryanschmidt1989"]');
    if (linkedinLink) {
      window.rsTrack("linkedin_click", {
        source: linkedinLink.closest(".site-header") ? "header_nav" : "page_link",
        label: linkedinLink.getAttribute("href") || ""
      });
    }

    const card = e.target.closest(".home-project-card");
    if (card) {
      window.rsTrack("case_study_click", {
        source: "home_grid",
        label: card.getAttribute("href") || ""
      });
    }
  });
})();

// ============================================================================
// Header Scroll State (activates borderless progressive blur scrim when scrolled)
// ============================================================================
(function () {
  const header = document.querySelector(".site-header");
  if (!header) return;

  let rafPending = false;
  function syncHeaderScrollState() {
    rafPending = false;
    const isScrolled = (window.scrollY || window.pageYOffset || 0) > 8;
    header.classList.toggle("is-scrolled", isScrolled);
  }

  syncHeaderScrollState();
  window.addEventListener("scroll", () => {
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(syncHeaderScrollState);
    }
  }, { passive: true });
})();

// ============================================================================
// Native Fast Scrolling & Hash Link Handling (Zero Scroll Hijacking)
// ============================================================================
(function () {
  document.addEventListener("click", (e) => {
    const anchor = e.target.closest('a[href^="#"]');
    if (!anchor) return;

    const href = anchor.getAttribute("href");
    if (href === "#") return;

    let target = null;
    try {
      target = document.querySelector(href);
    } catch (_) {
      try {
        const id = href.replace(/^#/, '');
        target = document.getElementById(id);
      } catch (_) {}
    }

    if (target) {
      e.preventDefault();
      const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
    }
  });
})();

// ============================================================================
// Parallax functionality
// ============================================================================
(function () {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const parallaxEls = [...document.querySelectorAll("[data-parallax]")].filter((el) => {
    // Avoid shifting large layout containers; keep parallax to small elements only.
    return !["SECTION", "ARTICLE", "MAIN"].includes(el.tagName);
  });

  if (parallaxEls.length === 0) return;

  let ticking = false;

  function updateParallax() {
    ticking = false;
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const maxOffset = 16; // px clamp to prevent overlap/jank on long pages
    parallaxEls.forEach((el) => {
      const speed = parseFloat(el.dataset.parallax) || 0.05;
      const rawOffset = scrollTop * speed * -1;
      const offset = Math.max(-maxOffset, Math.min(maxOffset, rawOffset));
      el.style.transform = `translate3d(0, ${offset}px, 0)`;
    });
  }

  function onScroll() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateParallax);
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  updateParallax();
})();

// ============================================================================
// Section reveal functionality
// ============================================================================
(function () {
  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) {
    document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-revealed'));
    return;
  }

  const revealSelector = '[data-reveal]';
  const els = document.querySelectorAll(revealSelector);
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-revealed'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      const intersecting = entries.filter((entry) => entry.isIntersecting || entry.intersectionRatio > 0);
      intersecting.forEach((entry, idx) => {
        const el = entry.target;
        el.style.transitionDelay = `${Math.min(idx * 40, 120)}ms`;
        el.classList.add('is-revealed');
        observer.unobserve(el);
        setTimeout(() => {
          el.style.transitionDelay = '';
        }, 500);
      });
    },
    { threshold: [0, 0.15], rootMargin: '0px 0px -20px 0px' }
  );

  const observeElement = (el) => {
    if (el.classList.contains('is-revealed')) return;
    observer.observe(el);
  };

  const observeAll = (scope = document) => {
    scope.querySelectorAll(revealSelector).forEach(observeElement);
  };

  observeAll();

  // Safety fallback: ensure above-the-fold / in-view elements never stay hidden if observer stalls
  setTimeout(() => {
    const cutoff = window.innerHeight + 80;
    document.querySelectorAll('[data-reveal]:not(.is-revealed)').forEach((el) => {
      if (el.getBoundingClientRect().top < cutoff) {
        el.classList.add('is-revealed');
      }
    });
  }, 1200);

  const mutationObserver = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        if (node.hasAttribute('data-reveal')) {
          observeElement(node);
        }
        if (node.childElementCount > 0) {
          node.querySelectorAll(revealSelector).forEach(observeElement);
        }
      });
    });
  });

  mutationObserver.observe(document.body, {
    childList: true,
    subtree: true,
  });
})();

// ============================================================================
// Metric count-up animation using IntersectionObserver
// ============================================================================
(function () {
  const metrics = document.querySelectorAll(".metric[data-animate]");
  if (!metrics.length) return;

  function parseMetric(text) {
    const match = text.replace(/,/g, "").match(/(-?\d+(\.\d+)?)/);
    return match ? parseFloat(match[1]) : null;
  }

  function formatMetric(original, value) {
    const trimmed = original.trim();
    const match = trimmed.match(/^([^\d-]*)(-?\d+(?:\.\d+)?)(.*)$/);
    if (!match) return original;
    const prefix = match[1];
    const numPart = match[2];
    const suffix = match[3];

    let v = value.toFixed(numPart.includes(".") ? 1 : 0);
    if (!numPart.includes(".")) {
      v = v.replace(/\.0$/, "");
    }

    return prefix + v + suffix;
  }

  function animateMetric(el) {
    el.classList.add("is-counting");
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.classList.add("metric--animated");
      return;
    }
    const targetNode = el.querySelector('.metric-highlight') || el;
    const original = targetNode.textContent.trim();
    const target = parseMetric(original);
    if (target === null) {
      el.classList.add("metric--animated");
      return;
    }

    const duration = 700;
    const start = performance.now();

    function step(now) {
      const t = Math.min((now - start) / duration, 1);
      // ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const current = target * eased;
      targetNode.textContent = formatMetric(original, current);
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        el.classList.add("metric--animated");
      }
    }

    requestAnimationFrame(step);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const el = entry.target;
          observer.unobserve(el);
          animateMetric(el);
        }
      });
    },
    { threshold: 0.4 }
  );

  metrics.forEach((el) => observer.observe(el));
})();


// ============================================================================
// Shared interactive modules
// ============================================================================
(function () {
  const progressWrappers = [...document.querySelectorAll("[data-progress-story]")];
  if (progressWrappers.length) {
    const wrappers = progressWrappers.map((wrapper) => {
      const steps = [...wrapper.querySelectorAll("[data-story-step]")];
      if (!steps.length) return null;
      const indicator = document.createElement("div");
      indicator.className = "progress-story-indicator";
      wrapper.appendChild(indicator);
      return { wrapper, steps, indicator };
    }).filter(Boolean);

    function refreshProgress() {
      wrappers.forEach(({ wrapper, steps, indicator }) => {
        const activeIndex = steps.reduce((active, step, index) => {
          const rect = step.getBoundingClientRect();
          return rect.top < window.innerHeight * 0.75 ? index : active;
        }, 0);
        const pct = steps.length > 1 ? (activeIndex / (steps.length - 1)) * 100 : 100;
        indicator.style.width = `${pct}%`;
        steps.forEach((step, index) => step.classList.toggle("is-active", index === activeIndex));
      });
    }

    window.addEventListener("scroll", () => requestAnimationFrame(refreshProgress), { passive: true });
    window.addEventListener("resize", () => requestAnimationFrame(refreshProgress));
    refreshProgress();
  }

  [...document.querySelectorAll("[data-compare]")].forEach((wrapper) => {
    const buttons = [...wrapper.querySelectorAll("[data-compare-button]")];
    const panels = [...wrapper.querySelectorAll("[data-compare-state]")];
    if (!panels.length) return;

    // Auto-generate buttons from panels when .compare-tabs is empty
    if (!buttons.length) {
      const tabs = wrapper.querySelector(".compare-tabs");
      if (tabs) {
        panels.forEach((panel) => {
          const state = panel.dataset.compareState;
          const heading = panel.querySelector("h3");
          const label = heading ? heading.textContent.trim() : state.charAt(0).toUpperCase() + state.slice(1);
          const btn = document.createElement("button");
          btn.setAttribute("data-compare-button", state);
          btn.setAttribute("aria-pressed", "false");
          btn.textContent = label;
          tabs.appendChild(btn);
        });
        // Re-collect buttons now that they exist
        buttons.push(...tabs.querySelectorAll("[data-compare-button]"));
      }
    }

    if (!buttons.length) return;

    const initial = wrapper.dataset.compareDefault || buttons[0].dataset.compareButton;
    const stateButtons = buttons;

    function updateState(state) {
      const current = state || initial;
      wrapper.dataset.compareActive = current;
      stateButtons.forEach((button) => {
        const pressed = button.dataset.compareButton === current;
        button.setAttribute("aria-pressed", pressed ? "true" : "false");
        if (button.getAttribute("role") === "tab") {
          button.setAttribute("aria-selected", pressed ? "true" : "false");
          button.tabIndex = pressed ? 0 : -1;
        }
      });
      panels.forEach((panel) => {
        const active = panel.dataset.compareState === current;
        panel.classList.toggle("is-active", active);
      });
    }

    function activateButton(index) {
      if (index < 0 || index >= buttons.length) return;
      updateState(buttons[index].dataset.compareButton);
      buttons[index].focus();
    }

    buttons.forEach((button, i) => {
      button.addEventListener("click", () => updateState(button.dataset.compareButton));
      button.addEventListener("keydown", (e) => {
        let newIndex = -1;
        if (e.key === "ArrowRight") {
          newIndex = i + 1 < buttons.length ? i + 1 : 0;
        } else if (e.key === "ArrowLeft") {
          newIndex = i - 1 >= 0 ? i - 1 : buttons.length - 1;
        }
        if (newIndex >= 0) {
          e.preventDefault();
          activateButton(newIndex);
        }
      });
    });
    updateState(initial);
  });

  // Copy email address button in top nav (inline 150ms crossfade to "Copied", 2s hold, crossfade back)
  document.addEventListener("click", (e) => {
    const copyBtn = e.target.closest("[data-copy-email]");
    if (!copyBtn) return;

    const email = copyBtn.getAttribute("data-copy-email");
    if (!email) return;

    window.rsTrack?.("copy_email", { source: "header_nav", label: email });

    const showCopied = () => {
      copyBtn.classList.add("is-copied");
      document.dispatchEvent(new CustomEvent("rs:email-copied", { detail: { email } }));
      clearTimeout(copyBtn._copyTimer);
      copyBtn._copyTimer = setTimeout(() => {
        copyBtn.classList.remove("is-copied");
      }, 2150);
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(email).then(showCopied).catch(() => {
        fallbackCopy(email);
        showCopied();
      });
    } else {
      fallbackCopy(email);
      showCopied();
    }

    function fallbackCopy(text) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      } catch (_) {}
    }
  });

  // ==========================================================================
  // Interactive Decision Bridges (pages/dashboard.html)
  // ==========================================================================
  const bridgesContainer = document.querySelector('.decision-bridges');
  if (bridgesContainer) {
    const bridgeItems = bridgesContainer.querySelectorAll('.bridge-item[data-bridge]');
    bridgeItems.forEach((item) => {
      const bridgeKey = item.dataset.bridge;
      const highlight = (activate) => {
        bridgesContainer.classList.toggle('has-hover', activate);
        bridgeItems.forEach((other) => {
          other.classList.toggle('is-linked', activate && other.dataset.bridge === bridgeKey);
        });
      };
      item.addEventListener('mouseenter', () => highlight(true));
      item.addEventListener('mouseleave', () => highlight(false));
      item.addEventListener('focus', () => highlight(true));
      item.addEventListener('blur', () => highlight(false));
    });
  }

  // ==========================================================================
  // WAI-ARIA Tablist Keyboard Navigation & Roving Focus Helper
  // ==========================================================================
  function setupAriaTabs({ tablist, tabs, panels }) {
    if (!tablist || !tabs || !tabs.length) return;

    tablist.setAttribute('role', 'tablist');

    tabs.forEach((tab, index) => {
      const panel = panels ? (panels[index] || (panels.length === 1 ? panels[0] : null)) : null;

      tab.setAttribute('role', 'tab');
      if (panel && panel.id) {
        tab.setAttribute('aria-controls', panel.id);
      }
      if (panel && tab.id && panels.length > 1) {
        panel.setAttribute('aria-labelledby', tab.id);
      }
      if (panel) {
        panel.setAttribute('role', 'tabpanel');
        if (!panel.hasAttribute('tabindex')) {
          panel.setAttribute('tabindex', '0');
        }
      }

      tab.addEventListener('keydown', (e) => {
        let targetIndex = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          targetIndex = (index + 1) % tabs.length;
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          targetIndex = (index - 1 + tabs.length) % tabs.length;
        } else if (e.key === 'Home') {
          targetIndex = 0;
        } else if (e.key === 'End') {
          targetIndex = tabs.length - 1;
        }

        if (targetIndex !== null) {
          e.preventDefault();
          tabs[targetIndex].focus();
          tabs[targetIndex].click();
        }
      });
    });
  }

  // ==========================================================================
  // Inventory State Machine Stepper (pages/inventory.html)
  // ==========================================================================
  const inventoryStepper = document.querySelector('[data-inventory-stepper]');
  if (inventoryStepper) {
    const tablist = inventoryStepper.querySelector('.stepper-track');
    const nodes = Array.from(inventoryStepper.querySelectorAll('.stepper-node'));
    const simCard = inventoryStepper.querySelector('.stepper-sim-card');
    const statusBadge = document.getElementById('simStatusBadge');
    const locationEl = document.getElementById('simLocation');
    const availableEl = document.getElementById('simAvailableCount');
    const scheduleEl = document.getElementById('simSchedule');
    const ruleTextEl = document.getElementById('simRuleText');

    const stateData = {
      order: {
        badgeClass: 'badge--order',
        badgeText: '● Inbound: PO #4892',
        location: 'En Route (FedEx Freight · ETA Tomorrow)',
        available: '0 units (6 expected)',
        schedule: 'Visible on calendar for install staging',
        rule: '<strong>The Rule:</strong> Incoming POs display on project planning boards before physical arrival so PMs don\'t re-order hardware already on trucks.'
      },
      available: {
        badgeClass: 'badge--success',
        badgeText: '● Verified: Shelf A-12',
        location: 'Main Warehouse (Bay 1 · Shelf A-12)',
        available: '6 units in stock',
        schedule: 'Ready for immediate staging & checkout',
        rule: '<strong>The Rule:</strong> Checking items in against a PO updates central warehouse stock immediately in the database.'
      },
      allocated: {
        badgeClass: 'badge--warning',
        badgeText: '● Locked: Job #309',
        location: 'Staged: Warehouse Bay 2 (Apex Corporate HQ)',
        available: '2 units (4 locked for Job #309)',
        schedule: 'Locked against duplicate reservations by other PMs',
        rule: '<strong>The Rule:</strong> Staging equipment for an active project immediately deducts it from the available pool while preserving physical count.'
      },
      lowstock: {
        badgeClass: 'badge--alert',
        badgeText: '● Low Stock: Threshold Warning',
        location: 'Main Warehouse Shelf A-12 (1 unit left)',
        available: '1 unit (< 3 safety minimum)',
        schedule: 'Triggers purchasing alert while allocations stay active',
        rule: '<strong>The Rule:</strong> Low stock is a threshold warning that coexists with active allocations, alerting purchasing before field crews arrive empty-handed.'
      }
    };

    const activateStep = (node) => {
      const step = node.dataset.step;
      if (!stateData[step]) return;

      nodes.forEach((n) => {
        const active = n === node;
        n.classList.toggle('is-active', active);
        n.setAttribute('aria-selected', active ? 'true' : 'false');
        n.setAttribute('tabindex', active ? '0' : '-1');
      });

      const data = stateData[step];
      if (statusBadge) {
        statusBadge.className = 'sim-status-badge ' + data.badgeClass;
        statusBadge.textContent = data.badgeText;
      }
      if (locationEl) locationEl.textContent = data.location;
      if (availableEl) availableEl.textContent = data.available;
      if (scheduleEl) scheduleEl.textContent = data.schedule;
      if (ruleTextEl) ruleTextEl.innerHTML = data.rule;

      const simGrid = simCard && simCard.querySelector('.sim-grid');
      if (simGrid) {
        simGrid.classList.remove('is-switching');
        void simGrid.offsetWidth;
        simGrid.classList.add('is-switching');
      }
    };

    nodes.forEach((node) => {
      node.addEventListener('click', () => activateStep(node));
    });

    setupAriaTabs({ tablist, tabs: nodes, panels: [simCard] });
  }

  // ==========================================================================
  // Dual-Track Receiving Switcher (pages/inventory.html)
  // ==========================================================================
  const dualTrackDemo = document.querySelector('[data-dual-track]');
  if (dualTrackDemo) {
    const tablist = dualTrackDemo.querySelector('.dual-track-tabs');
    const tabs = Array.from(dualTrackDemo.querySelectorAll('.dual-tab-btn'));
    const panels = Array.from(dualTrackDemo.querySelectorAll('.dual-panel'));

    const activateTrack = (tab) => {
      const track = tab.dataset.track;
      tabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
        t.setAttribute('tabindex', active ? '0' : '-1');
      });
      panels.forEach((p) => {
        p.classList.toggle('is-active', p.dataset.panel === track);
      });
    };

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => activateTrack(tab));
    });

    setupAriaTabs({ tablist, tabs, panels });
  }

  // ==========================================================================
  // IA Cascading Drilldown Explorer (pages/member-portal-overhaul.html)
  // ==========================================================================
  const iaExplorer = document.querySelector('[data-ia-explorer]');
  if (iaExplorer) {
    const tablist = iaExplorer.querySelector('.ia-breadcrumb-trail');
    const crumbs = Array.from(iaExplorer.querySelectorAll('.crumb-segment'));
    const compareWrapper = iaExplorer.querySelector('[data-compare]');
    const panels = Array.from(iaExplorer.querySelectorAll('.compare-panel'));

    const activateCrumb = (targetCrumb) => {
      const targetState = targetCrumb.dataset.crumb;
      crumbs.forEach((c) => {
        const active = c === targetCrumb;
        c.classList.toggle('is-active', active);
        c.setAttribute('aria-selected', active ? 'true' : 'false');
        c.setAttribute('tabindex', active ? '0' : '-1');
      });

      if (compareWrapper) {
        compareWrapper.dataset.compareActive = targetState;
      }
      panels.forEach((p) => {
        p.classList.toggle('is-active', p.dataset.compareState === targetState);
      });
    };

    crumbs.forEach((crumb) => {
      crumb.addEventListener('click', () => activateCrumb(crumb));
    });

    // Also allow clicking or activating an ia-card inside an active panel to advance to the next crumb
    panels.forEach((panel, pIdx) => {
      const cards = panel.querySelectorAll('.ia-card');
      cards.forEach((card) => {
        card.style.cursor = 'pointer';
        card.setAttribute('role', 'button');
        card.tabIndex = 0;
        const advance = () => {
          const nextCrumb = crumbs[pIdx + 1] || crumbs[0];
          activateCrumb(nextCrumb);
        };
        card.addEventListener('click', advance);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            advance();
          }
        });
      });
    });

    setupAriaTabs({ tablist, tabs: crumbs, panels });
    const initialCrumb = crumbs.find(c => c.classList.contains('is-active')) || crumbs[0];
    if (initialCrumb) {
      activateCrumb(initialCrumb);
    }
  }

  // ==========================================================================
  // Looping Video Accessibility Controls (prefers-reduced-motion & click-to-pause)
  // ==========================================================================
  const loopingVideos = document.querySelectorAll('.case-study-media video');
  if (loopingVideos.length) {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleMotion = (mq) => {
      if (mq.matches) {
        loopingVideos.forEach((v) => {
          v.pause();
          v.removeAttribute('autoplay');
        });
      }
    };
    handleMotion(motionQuery);
    if (typeof motionQuery.addEventListener === 'function') {
      motionQuery.addEventListener('change', handleMotion);
    }

    const PAUSE_ICON = '<svg viewBox="0 0 10 10" aria-hidden="true"><rect x="1.5" y="1" width="2.5" height="8" rx="0.6"/><rect x="6" y="1" width="2.5" height="8" rx="0.6"/></svg>';
    const PLAY_ICON = '<svg viewBox="0 0 10 10" aria-hidden="true"><polygon points="2,1 9,5 2,9"/></svg>';

    loopingVideos.forEach((video) => {
      video.style.cursor = 'pointer';
      video.setAttribute('title', 'Click to play or pause video');
      video.setAttribute('tabindex', '0');

      // Wrap video so the low-profile pill stays anchored to the video corner (never over figcaption)
      let wrap = video.parentElement;
      if (!wrap || !wrap.classList.contains('case-study-video-wrap')) {
        wrap = document.createElement('div');
        wrap.className = 'case-study-video-wrap';
        video.parentNode.insertBefore(wrap, video);
        wrap.appendChild(video);
      }

      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'video-loop-pill';
      wrap.appendChild(pill);

      const syncState = () => {
        const paused = video.paused;
        video.setAttribute('aria-label', paused ? 'Video demonstration (paused): click to play' : 'Video demonstration (playing): click to pause');
        pill.setAttribute('aria-label', paused ? 'Play looping video demonstration' : 'Pause looping video demonstration');
        pill.setAttribute('aria-pressed', paused ? 'true' : 'false');
        pill.classList.toggle('is-paused', paused);
        pill.innerHTML = paused ? `${PLAY_ICON}<span>Paused</span>` : `${PAUSE_ICON}<span>Pause</span>`;
      };

      const togglePlay = () => {
        if (video.paused) {
          const playPromise = video.play();
          if (playPromise !== undefined) {
            playPromise.catch(() => {});
          }
        } else {
          video.pause();
        }
        syncState();
      };

      syncState();
      video.addEventListener('play', syncState);
      video.addEventListener('pause', syncState);
      video.addEventListener('click', togglePlay);
      pill.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePlay();
      });
      video.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          togglePlay();
        }
      });
    });
  }

  // C5: Interactive 12-Column Grid & Role-Permission Spec with Animated View-Transition Reflow
  const rbacSpecs = document.querySelectorAll('[data-grid-rbac]');
  rbacSpecs.forEach((spec) => {
    const tabs = Array.from(spec.querySelectorAll('[data-rbac-role]'));
    const panels = Array.from(spec.querySelectorAll('[data-rbac-panel]'));
    if (!tabs.length || !panels.length) return;

    const tagPanelNames = (panel, assign) => {
      if (!panel) return;
      const sm = panel.querySelectorAll('.rbac-card--sm');
      const md = panel.querySelectorAll('.rbac-card--md');
      const lg = panel.querySelectorAll('.rbac-card--lg');
      const status = panel.querySelector('.grid-rbac-status');
      sm.forEach((el, i) => { el.style.viewTransitionName = assign ? `rbac-sm-${i}` : ''; });
      md.forEach((el, i) => { el.style.viewTransitionName = assign ? `rbac-md-${i}` : ''; });
      lg.forEach((el, i) => { el.style.viewTransitionName = assign ? `rbac-lg-${i}` : ''; });
      if (status) status.style.viewTransitionName = assign ? 'rbac-status' : '';
    };

    const applyRole = (role, focusTab) => {
      tabs.forEach((tab) => {
        const active = tab.getAttribute('data-rbac-role') === role;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
        tab.tabIndex = active ? 0 : -1;
        if (active && focusTab) tab.focus();
      });
      panels.forEach((panel) => {
        const active = panel.getAttribute('data-rbac-panel') === role;
        panel.classList.toggle('is-active', active);
        panel.hidden = !active;
      });
    };

    const activate = (role, focusTab = false) => {
      const currentPanel = panels.find((p) => p.classList.contains('is-active'));
      const nextPanel = panels.find((p) => p.getAttribute('data-rbac-panel') === role);
      if (!nextPanel || currentPanel === nextPanel) {
        if (focusTab) applyRole(role, true);
        return;
      }

      const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (typeof document.startViewTransition === 'function' && !prefersReduced) {
        tagPanelNames(currentPanel, true);
        const vt = document.startViewTransition(() => {
          tagPanelNames(currentPanel, false);
          applyRole(role, focusTab);
          tagPanelNames(nextPanel, true);
        });
        vt.finished.finally(() => {
          tagPanelNames(nextPanel, false);
        });
      } else {
        applyRole(role, focusTab);
      }
    };

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => {
        activate(tab.getAttribute('data-rbac-role'));
      });
      tab.addEventListener('keydown', (e) => {
        let nextIdx = null;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tabs.length - 1;
        if (nextIdx !== null) {
          e.preventDefault();
          activate(tabs[nextIdx].getAttribute('data-rbac-role'), true);
        }
      });
    });
  });
})();

// ============================================================================
// Shared Navigation Sliding Underline Controller
// ============================================================================
(function () {
  const nav = document.querySelector(".site-header__nav");
  if (!nav) return;

  let underlineEl = nav.querySelector(".site-header__underline");
  if (!underlineEl) {
    underlineEl = document.createElement("span");
    underlineEl.className = "site-header__underline";
    underlineEl.setAttribute("aria-hidden", "true");
    nav.appendChild(underlineEl);
  }

  const underlineTargets = Array.from(nav.querySelectorAll("[data-nav-underline]"));
  const allNavItems = Array.from(nav.querySelectorAll(".site-header__link"));
  if (!underlineTargets.length) return;

  const BASE_WIDTH = 100;
  let activePreviewTarget = null;
  let returnTimer = null;
  let baselineOffsetCache = new WeakMap();

  function invalidateBaselineCache() {
    baselineOffsetCache = new WeakMap();
  }

  function getCurrentLink() {
    return nav.querySelector(".site-header__link.is-current[data-nav-underline]") || underlineTargets[0];
  }

  function getBaselineOffset(wordSpan, wordRect) {
    if (baselineOffsetCache.has(wordSpan)) {
      return baselineOffsetCache.get(wordSpan);
    }
    // Measure exact font text baseline offset relative to wordSpan top once per font/layout pass
    const probe = document.createElement("span");
    probe.style.cssText =
      "display:inline-block;width:0;height:0;overflow:hidden;vertical-align:baseline;pointer-events:none;";
    wordSpan.appendChild(probe);
    const offset = probe.getBoundingClientRect().bottom - wordRect.top;
    wordSpan.removeChild(probe);
    baselineOffsetCache.set(wordSpan, offset);
    return offset;
  }

  function measureWordBox(linkEl) {
    const wordSpan = linkEl && linkEl.querySelector("span");
    if (!wordSpan) return null;

    const navRect = nav.getBoundingClientRect();
    const wordRect = wordSpan.getBoundingClientRect();
    if (!navRect.width || !wordRect.width) return null;

    const baselineY = (wordRect.top - navRect.top) + getBaselineOffset(wordSpan, wordRect);
    const left = wordRect.left - navRect.left;
    const right = navRect.width - (left + wordRect.width);

    return {
      x: left,
      left,
      right,
      scaleX: wordRect.width / BASE_WIDTH,
      y: baselineY + 8
    };
  }

  let lastUnderlineLeft = null;

  function applyUnderline(targetLink, { preview = false, instant = false } = {}) {
    const box = measureWordBox(targetLink);
    if (!box) return false;

    const wasReady = nav.classList.contains("is-ready");
    if (instant) {
      nav.classList.remove("is-ready", "is-moving-right", "is-moving-left");
    } else if (lastUnderlineLeft !== null && Math.abs(box.left - lastUnderlineLeft) > 1) {
      const movingRight = box.left > lastUnderlineLeft;
      nav.classList.toggle("is-moving-right", movingRight);
      nav.classList.toggle("is-moving-left", !movingRight);
    } else {
      nav.classList.remove("is-moving-right", "is-moving-left");
    }
    lastUnderlineLeft = box.left;

    nav.style.setProperty("--nav-ul-left", `${box.left.toFixed(2)}px`);
    nav.style.setProperty("--nav-ul-right", `${Math.max(0, box.right).toFixed(2)}px`);
    nav.style.setProperty("--nav-ul-y", `${box.y.toFixed(2)}px`);
    nav.classList.add("has-underline");
    nav.classList.toggle("is-previewing", Boolean(preview));

    if (instant && wasReady) {
      void underlineEl.offsetWidth;
      nav.classList.add("is-ready");
    }
    return true;
  }

  function scheduleReturn() {
    clearTimeout(returnTimer);
    returnTimer = setTimeout(() => {
      returnTimer = null;
      const focusedTarget = underlineTargets.find((el) => el === document.activeElement);
      const hoveredTarget = underlineTargets.find((el) => el.matches(":hover"));
      if (hoveredTarget || focusedTarget) {
        const active = hoveredTarget || focusedTarget;
        activePreviewTarget = active;
        applyUnderline(active, { preview: active !== getCurrentLink() });
        return;
      }
      activePreviewTarget = null;
      applyUnderline(getCurrentLink(), { preview: false });
    }, 150);
  }

  function activateUnderlineTarget(link) {
    clearTimeout(returnTimer);
    returnTimer = null;
    activePreviewTarget = link;
    applyUnderline(link, { preview: link !== getCurrentLink() });
  }

  allNavItems.forEach((item) => {
    const isUnderlineTarget = item.hasAttribute("data-nav-underline");
    item.addEventListener("pointerenter", () => {
      if (isUnderlineTarget) {
        activateUnderlineTarget(item);
      } else {
        scheduleReturn();
      }
    });
    item.addEventListener("focusin", () => {
      if (isUnderlineTarget) {
        activateUnderlineTarget(item);
      } else {
        scheduleReturn();
      }
    });
  });

  nav.addEventListener("pointerleave", () => {
    scheduleReturn();
  });

  nav.addEventListener("focusout", () => {
    requestAnimationFrame(() => {
      if (!nav.contains(document.activeElement)) {
        scheduleReturn();
      }
    });
  });

  function syncInitialPosition() {
    nav.classList.remove("is-ready");
    const target = activePreviewTarget || getCurrentLink();
    applyUnderline(target, { preview: Boolean(activePreviewTarget && activePreviewTarget !== getCurrentLink()) });
    void underlineEl.offsetWidth;
    nav.classList.add("is-ready");
  }

  function reposition(instant = false) {
    const target = activePreviewTarget || getCurrentLink();
    applyUnderline(target, { preview: Boolean(activePreviewTarget && activePreviewTarget !== getCurrentLink()), instant });
  }

  syncInitialPosition();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      invalidateBaselineCache();
      reposition(true);
    });
  }

  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(() => {
      invalidateBaselineCache();
      reposition(true);
    });
    ro.observe(nav);
  } else {
    window.addEventListener("resize", () => {
      invalidateBaselineCache();
      reposition(true);
    }, { passive: true });
  }

  window.addEventListener("pagereveal", syncInitialPosition);
  window.addEventListener("hashchange", () => reposition(false));
  nav.addEventListener("transitionend", (e) => {
    if (e.target === nav && e.propertyName === "gap") {
      reposition(true);
    }
  });

  // N3 (Loop-Through External Arrows) & N4 (Trim-Paths Checkmark on Email Copy)
  const navLinks = nav.querySelectorAll(".site-header__link");
  navLinks.forEach((link) => {
    // N3: Loop-through external arrow glyph (exit top-right, re-enter bottom-left)
    if (link.classList.contains("site-header__link--ext")) {
      const arrowEl = link.querySelector(".site-header__arrow");
      if (arrowEl && !arrowEl.querySelector(".site-header__arrow-glyph")) {
        const glyph = arrowEl.textContent.trim() || "↗";
        arrowEl.innerHTML =
          `<span class="site-header__arrow-glyph site-header__arrow-glyph--primary">${glyph}</span>` +
          `<span class="site-header__arrow-glyph site-header__arrow-glyph--clone">${glyph}</span>`;
      }
    }

    // N4: Trim-Paths checkmark overlay inside Email copy icon
    if (link.classList.contains("site-header__copy-email")) {
      const iconWrap = link.querySelector(".site-header__copy-icon");
      if (iconWrap && !iconWrap.querySelector(".copy-icon-check")) {
        const existingSvg = iconWrap.querySelector("svg");
        if (existingSvg) existingSvg.classList.add("copy-icon-doc");
        const checkSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        checkSvg.setAttribute("class", "copy-icon-check");
        checkSvg.setAttribute("viewBox", "0 0 24 24");
        checkSvg.setAttribute("fill", "none");
        checkSvg.setAttribute("stroke", "currentColor");
        checkSvg.setAttribute("stroke-width", "2.6");
        checkSvg.setAttribute("stroke-linecap", "round");
        checkSvg.setAttribute("stroke-linejoin", "round");
        checkSvg.setAttribute("aria-hidden", "true");
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", "M5 13l4 4L19 7");
        checkSvg.appendChild(path);
        iconWrap.appendChild(checkSvg);
      }
    }
  });

  // Re-sync underline geometry after wrapping roll spans
  invalidateBaselineCache();
  syncInitialPosition();
})();

// --- EASTER EGG: Console Message for Tech Recruiters / EMs ---
setTimeout(() => {
  console.log("%c👋 Ah, an Engineering Manager or DevTools snooper!", "font-size: 18px; font-weight: bold; color: #fff; background: #111; padding: 8px 12px; border-radius: 6px;");
  console.log("%cSince you're looking under the hood: I built this entire site custom without a CMS, using semantic HTML, vanilla CSS/JS, and AI tooling. I don't just design systems: I can help your team ship them. Let's talk: ryanschmidt1989@gmail.com", "font-size: 14px; color: #444; padding-top: 8px; line-height: 1.5;");
}, 1000);

// ============================================================================
// Interactive Case Study Microinteractions (Stepper, Spotlight)
// ============================================================================
(function () {
  // 1. Inventory Receiving Quantity Stepper (pages/inventory.html)
  const stepperBtns = document.querySelectorAll('.stepper-btn[data-step-delta]');
  const stepperVal = document.getElementById('simStepperVal');
  const stepperDone = document.getElementById('simStepperDone');
  if (stepperBtns.length && stepperVal) {
    let currentQty = 8;
    const maxQty = 8;
    stepperBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = parseInt(btn.getAttribute('data-step-delta'), 10) || 0;
        currentQty = Math.max(0, Math.min(maxQty, currentQty + delta));
        stepperVal.textContent = `${currentQty} / ${maxQty}`;
        stepperVal.classList.remove('is-pulsing');
        void stepperVal.offsetWidth;
        stepperVal.classList.add('is-pulsing');
        setTimeout(() => stepperVal.classList.remove('is-pulsing'), 220);

        if (stepperDone) {
          if (currentQty === maxQty) {
            stepperDone.textContent = '✓ All 8 Received';
            stepperDone.style.opacity = '1';
          } else if (currentQty === 0) {
            stepperDone.textContent = 'Pending Receipt (0/8)';
            stepperDone.style.opacity = '0.75';
          } else {
            stepperDone.textContent = `Partial Receipt (${currentQty}/${maxQty} logged)`;
            stepperDone.style.opacity = '0.9';
          }
        }
      });
    });
  }
})();

// ============================================================================
// Phase 2 Signature Motion: T1 Match-Cut View Transitions, C1 Headline Reveal, N7 Reading Progress
// ============================================================================
(function () {
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CASE_STUDIES = [
    'dashboard.html',
    'member-portal-overhaul.html',
    'inventory.html',
    'ai-coding-portfolio.html'
  ];

  function extractCaseSlug(urlStr) {
    if (!urlStr) return null;
    try {
      const path = new URL(urlStr, window.location.href).pathname;
      return CASE_STUDIES.find((slug) => path.endsWith('/' + slug) || path.endsWith('/' + slug.replace('.html', ''))) || null;
    } catch (_) {
      return null;
    }
  }

  function isHomeUrl(urlStr) {
    if (!urlStr) return false;
    try {
      const path = new URL(urlStr, window.location.href).pathname;
      return path === '/' || path.endsWith('/index.html') || path === '';
    } catch (_) {
      return false;
    }
  }

  function findHomeCardBySlug(slug) {
    if (!slug) return null;
    const base = slug.replace('.html', '');
    return Array.from(document.querySelectorAll('.home-project-card')).find((card) => {
      const link = card.querySelector('a.home-project-card__link');
      const href = link ? link.getAttribute('href') || '' : '';
      return href.includes(slug) || href.includes(base);
    }) || null;
  }

  function setHeroNames(mediaEl, titleEl, active) {
    if (mediaEl) mediaEl.style.viewTransitionName = active ? 'hero-media' : '';
    if (titleEl) titleEl.style.viewTransitionName = active ? 'hero-title' : '';
  }

  // T1: Cross-document Card <-> Case Study Hero Match Cut
  if (!prefersReduced) {
    window.addEventListener('pageswap', (e) => {
      if (!e.viewTransition || !e.activation) return;
      const toUrl = e.activation.entry && e.activation.entry.url;
      if (document.body.classList.contains('is-home')) {
        const slug = extractCaseSlug(toUrl);
        const card = findHomeCardBySlug(slug);
        if (card) {
          setHeroNames(card.querySelector('.home-project-card__media'), card.querySelector('.home-project-card__title'), true);
        }
      } else if (document.querySelector('article.case-study') && isHomeUrl(toUrl)) {
        const media = document.querySelector('article.case-study .case-study-media');
        const title = document.querySelector('article.case-study h1#title');
        setHeroNames(media, title, true);
      }
    });

    window.addEventListener('pagereveal', (e) => {
      if (!e.viewTransition) return;
      const fromUrl = window.navigation && window.navigation.activation && window.navigation.activation.from && window.navigation.activation.from.url;
      if (!fromUrl) return;

      if (document.querySelector('article.case-study') && isHomeUrl(fromUrl)) {
        const media = document.querySelector('article.case-study .case-study-media');
        const title = document.querySelector('article.case-study h1#title');
        window.__rsHeroMorphed = true;
        setHeroNames(media, title, true);
        e.viewTransition.finished.finally(() => setHeroNames(media, title, false));
      } else if (document.body.classList.contains('is-home')) {
        const slug = extractCaseSlug(fromUrl);
        const card = findHomeCardBySlug(slug);
        if (card) {
          const media = card.querySelector('.home-project-card__media');
          const title = card.querySelector('.home-project-card__title');
          setHeroNames(media, title, true);
          e.viewTransition.finished.finally(() => setHeroNames(media, title, false));
        }
      }
    });
  }

  // C1: Track-Matte Masked Headline Reveal on direct subpage visits (deferred 1 frame so pagereveal sets __rsHeroMorphed first)
  if (!prefersReduced && !document.body.classList.contains('is-home')) {
    const heroHeading = document.querySelector('article.case-study h1#title, main h1#about-title');
    if (heroHeading) {
      requestAnimationFrame(() => {
        if (window.__rsHeroMorphed) return;
        heroHeading.classList.add('is-headline-reveal');
        heroHeading.addEventListener('animationend', () => {
          heroHeading.classList.remove('is-headline-reveal');
        }, { once: true });
      });
    }
  }

  // N7: 1.5px Terracotta Reading-Progress Hairline on subpages
  if (!document.body.classList.contains('is-home') && !document.querySelector('.reading-progress-hairline')) {
    const bar = document.createElement('div');
    bar.className = 'reading-progress-hairline';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);

    const supportsScrollTimeline = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('animation-timeline: scroll()');
    if (!supportsScrollTimeline) {
      let raf = false;
      const updateBar = () => {
        raf = false;
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const pct = Math.min(1, Math.max(0, (window.scrollY || 0) / max));
        bar.style.setProperty('--read-progress', pct.toFixed(4));
      };
      updateBar();
      window.addEventListener('scroll', () => {
        if (!raf) {
          raf = true;
          requestAnimationFrame(updateBar);
        }
      }, { passive: true });
      window.addEventListener('resize', () => requestAnimationFrame(updateBar), { passive: true });
    }
  }
})();

// ============================================================================
// Return-Visit Case Study "Read" Continuity & Per-Case-Study Tinted SVG Favicon
// ============================================================================
(function () {
  const READ_KEY = 'rs_read_cases_v1';
  const CASE_THEMES = {
    'dashboard': { back: '#E07844', front: '#C85A32' },
    'member-portal-overhaul': { back: '#7E9EB8', front: '#5A7D9A' },
    'inventory': { back: '#7CA88D', front: '#568368' },
    'ai-coding-portfolio': { back: '#B89882', front: '#8C4B32' }
  };

  function getCaseSlugFromPath(pathname) {
    const clean = String(pathname || '').toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '');
    const seg = clean.split('/').pop() || '';
    return Object.prototype.hasOwnProperty.call(CASE_THEMES, seg) ? seg : null;
  }

  function readSet() {
    try {
      const raw = localStorage.getItem(READ_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch (_) {
      return new Set();
    }
  }

  function markSlugRead(slug) {
    try {
      const set = readSet();
      if (set.has(slug)) return;
      set.add(slug);
      localStorage.setItem(READ_KEY, JSON.stringify(Array.from(set)));
    } catch (_) {}
  }

  const currentSlug = getCaseSlugFromPath(window.location.pathname);

  // 1. Per-case-study tinted SVG favicon (exact brand mark geometry, case-matched matte palette)
  if (currentSlug && CASE_THEMES[currentSlug]) {
    const { back, front } = CASE_THEMES[currentSlug];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="bloom" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#F5E6DF" stop-opacity="0.30"/><stop offset="100%" stop-color="#F5E6DF" stop-opacity="0"/></radialGradient></defs><rect width="64" height="64" rx="14.08" fill="#131211"/><circle cx="32" cy="32" r="28.8" fill="url(#bloom)"/><path d="M27.968 51.2L44.596 41.6V22.4L27.968 12.8L11.34 22.4V41.6Z" fill="${back}" stroke="${back}" stroke-width="5.376" stroke-linejoin="round" opacity="0.85"/><path d="M36.032 51.2L52.66 41.6V22.4L36.032 12.8L19.404 22.4V41.6Z" fill="${front}" stroke="${front}" stroke-width="5.376" stroke-linejoin="round"/></svg>`;
    const dataUri = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    const iconLink = document.querySelector('link[rel="icon"][type="image/svg+xml"]');
    if (iconLink) {
      iconLink.setAttribute('href', dataUri);
    }
  }

  // 2. Track case study completion (>= 72% scroll depth)
  if (currentSlug && document.querySelector('article.case-study')) {
    if (!readSet().has(currentSlug)) {
      let checkRaf = false;
      const checkReadDepth = () => {
        checkRaf = false;
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const progress = (window.scrollY || window.pageYOffset || 0) / maxScroll;
        if (progress >= 0.72) {
          markSlugRead(currentSlug);
          window.removeEventListener('scroll', onScroll);
        }
      };
      const onScroll = () => {
        if (!checkRaf) {
          checkRaf = true;
          requestAnimationFrame(checkReadDepth);
        }
      };
      window.addEventListener('scroll', onScroll, { passive: true });
    }
  }

  // 3. Surface understated "Read" continuity indicator on homepage cards on return visits
  if (document.body.classList.contains('is-home')) {
    const completed = readSet();
    if (completed.size > 0) {
      document.querySelectorAll('.home-project-card').forEach((card) => {
        const link = card.querySelector('.home-project-card__link');
        const row = card.querySelector('.home-project-card__eyebrow-row');
        if (!link || !row) return;
        const slug = getCaseSlugFromPath(link.getAttribute('href'));
        if (!slug || !completed.has(slug)) return;
        if (row.querySelector('.home-project-card__read-badge')) return;

        card.classList.add('is-read');
        const badge = document.createElement('span');
        badge.className = 'home-project-card__read-badge';
        badge.setAttribute('aria-label', 'Previously read');
        badge.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3.2 8.5 6.5 11.8 12.8 4.6"/></svg><span>Read</span>';
        row.appendChild(badge);
      });
    }
  }
})();
