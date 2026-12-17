// ============================================================================
// Privacy-Safe Interaction Analytics (Vercel Blob)
// ============================================================================
(function () {
  const SESSION_KEY = "rs_sid";
  const UTM_SOURCE_KEY = "rs_utm_source";
  const UTM_CAMPAIGN_KEY = "rs_utm_campaign";
  const ENTRY_REF_KEY = "rs_entry_ref";

  function captureAttribution() {
    try {
      const params = new URLSearchParams(window.location.search);
      const utmSource = (params.get("utm_source") || "").trim().slice(0, 64);
      const utmCampaign = (params.get("utm_campaign") || "").trim().slice(0, 64);
      if (utmSource) sessionStorage.setItem(UTM_SOURCE_KEY, utmSource);
      if (utmCampaign) sessionStorage.setItem(UTM_CAMPAIGN_KEY, utmCampaign);

      if (!sessionStorage.getItem(ENTRY_REF_KEY) && document.referrer) {
        const refHost = new URL(document.referrer).hostname.replace(/^www\./, "");
        const curHost = (window.location.hostname || "").replace(/^www\./, "");
        if (refHost && refHost !== curHost) {
          sessionStorage.setItem(ENTRY_REF_KEY, refHost.slice(0, 128));
        }
      }
    } catch (_) {}
  }

  function getAttribution() {
    try {
      const utmSource = sessionStorage.getItem(UTM_SOURCE_KEY) || "";
      const utmCampaign = sessionStorage.getItem(UTM_CAMPAIGN_KEY) || "";
      const entryReferrer = sessionStorage.getItem(ENTRY_REF_KEY) || "";
      return {
        ...(utmSource ? { utmSource } : {}),
        ...(utmCampaign ? { utmCampaign } : {}),
        ...(entryReferrer ? { entryReferrer } : {})
      };
    } catch (_) {
      return {};
    }
  }

  captureAttribution();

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

  function isTrackingExcluded() {
    try {
      const host = window.location.hostname || "";
      if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") return true;
      if (typeof localStorage !== "undefined" && localStorage.getItem("va_exclude") === "1") return true;
    } catch (_) {}
    return false;
  }

  window.rsTrack = function rsTrack(event, details = {}) {
    if (!event || typeof event !== "string") return;
    if (isTrackingExcluded()) return;
    try {
      const payload = JSON.stringify({
        event,
        source: details.source || "ui",
        label: details.label || "",
        ...(details.response ? { response: String(details.response).slice(0, 1200) } : {}),
        page: window.location.pathname || "/",
        referrer: document.referrer || "",
        sessionId: getSessionId(),
        ...getAttribution()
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

    const linkedinLink = e.target.closest('a[href*="linkedin.com/in/ryan-f-schmidt"]');
    if (linkedinLink) {
      window.rsTrack("linkedin_click", {
        source: linkedinLink.closest(".site-header") ? "header_nav" : "page_link",
        label: linkedinLink.getAttribute("href") || ""
      });
    }

    const githubLink = e.target.closest('a[href*="github.com/ryanschmidtdesign"]');
    if (githubLink) {
      window.rsTrack("github_click", {
        source: "page_link",
        label: githubLink.getAttribute("href") || ""
      });
    }

    const card = e.target.closest(".home-project-card");
    if (card) {
      window.rsTrack("case_study_click", {
        source: "home_grid",
        label: card.querySelector(".home-project-card__link")?.getAttribute("href") || ""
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
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }
  });
})();

// ============================================================================
// Shared interactive modules
// ============================================================================
(function () {
  [...document.querySelectorAll("[data-compare]")].forEach((wrapper) => {
    const buttons = [...wrapper.querySelectorAll("[data-compare-button]")];
    const panels = [...wrapper.querySelectorAll("[data-compare-state]")];
    if (!panels.length || !buttons.length) return;

    const initial = wrapper.dataset.compareDefault || buttons[0].dataset.compareButton;
    const stateButtons = buttons;

    function updateState(state) {
      const current = state || initial;
      wrapper.dataset.compareActive = current;
      stateButtons.forEach((button) => {
        const pressed = button.dataset.compareButton === current;
        if (button.getAttribute("role") === "tab") {
          button.setAttribute("aria-selected", pressed ? "true" : "false");
          button.tabIndex = pressed ? 0 : -1;
        } else {
          button.setAttribute("aria-pressed", pressed ? "true" : "false");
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
        } else if (e.key === "Home") {
          newIndex = 0;
        } else if (e.key === "End") {
          newIndex = buttons.length - 1;
        }
        if (newIndex >= 0) {
          e.preventDefault();
          activateButton(newIndex);
        }
      });
    });
    updateState(initial);
  });

  // Copy email address button in top nav (inline 150ms crossfade to "Copied", 2s hold, crossfade back + polite live region)
  let copyLiveRegion = null;
  function ensureCopyLiveRegion() {
    if (copyLiveRegion || !document.body) return copyLiveRegion;
    copyLiveRegion = document.createElement("div");
    copyLiveRegion.id = "rs-copy-live";
    copyLiveRegion.className = "sr-only";
    copyLiveRegion.setAttribute("role", "status");
    copyLiveRegion.setAttribute("aria-live", "polite");
    copyLiveRegion.setAttribute("aria-atomic", "true");
    document.body.appendChild(copyLiveRegion);
    return copyLiveRegion;
  }
  ensureCopyLiveRegion();

  function announceCopyStatus(message) {
    const region = ensureCopyLiveRegion();
    if (!region) return;
    region.textContent = "";
    requestAnimationFrame(() => {
      if (copyLiveRegion) copyLiveRegion.textContent = message;
    });
    clearTimeout(copyLiveRegion._clearTimer);
    copyLiveRegion._clearTimer = setTimeout(() => {
      if (copyLiveRegion) copyLiveRegion.textContent = "";
    }, 2600);
  }

  document.addEventListener("click", (e) => {
    const copyBtn = e.target.closest("[data-copy-email]");
    if (!copyBtn) return;

    const email = copyBtn.getAttribute("data-copy-email");
    if (!email) return;

    window.rsTrack?.("copy_email", { source: "header_nav", label: email });

    const showCopied = () => {
      copyBtn.classList.add("is-copied");
      announceCopyStatus("Email address copied to clipboard");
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
  // Decision Bridges hover highlight (pages/dashboard.html — non-clickable)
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
  // Inventory State Machine Stepper (pages/inventory)
  // ==========================================================================
  const inventoryStepper = document.querySelector('[data-inventory-stepper]');
  if (inventoryStepper) {
    const tablist = inventoryStepper.querySelector('.stepper-track');
    const nodes = Array.from(inventoryStepper.querySelectorAll('.stepper-node'));
    const panels = Array.from(inventoryStepper.querySelectorAll('[data-step-panel]'));

    const activateStep = (node) => {
      const step = node.dataset.step;
      if (!step) return;

      nodes.forEach((n) => {
        const active = n === node;
        n.classList.toggle('is-active', active);
        n.setAttribute('aria-selected', active ? 'true' : 'false');
        n.setAttribute('tabindex', active ? '0' : '-1');
      });

      panels.forEach((panel) => {
        const active = panel.dataset.stepPanel === step;
        panel.hidden = !active;
        if (active) {
          const simGrid = panel.querySelector('.sim-grid');
          if (simGrid) {
            simGrid.classList.remove('is-switching');
            void simGrid.offsetWidth;
            simGrid.classList.add('is-switching');
          }
        }
      });
    };

    nodes.forEach((node) => {
      node.addEventListener('click', () => activateStep(node));
    });

    setupAriaTabs({ tablist, tabs: nodes, panels });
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
  // After / Before Comparison Tabs (pages/member-portal-overhaul.html)
  // ==========================================================================
  const baTabGroups = document.querySelectorAll('[data-ba-tabs]');
  baTabGroups.forEach((group) => {
    const tablist = group.querySelector('.ba-tabs__tablist');
    const tabs = Array.from(group.querySelectorAll('.ba-tabs__tab'));
    const panels = Array.from(group.querySelectorAll('.ba-tabs__panel'));
    if (!tablist || !tabs.length || !panels.length) return;

    const activateTab = (targetTab) => {
      const targetPanelId = targetTab.getAttribute('aria-controls');
      tabs.forEach((t) => {
        const active = t === targetTab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
        t.setAttribute('tabindex', active ? '0' : '-1');
      });
      panels.forEach((p) => {
        const active = p.id === targetPanelId;
        p.classList.toggle('is-active', active);
        p.hidden = !active;
      });
    };

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => activateTab(tab));
    });

    setupAriaTabs({ tablist, tabs, panels });
    const initialTab = tabs.find((t) => t.classList.contains('is-active')) || tabs[0];
    if (initialTab) activateTab(initialTab);
  });

  // ==========================================================================
  // Click-to-Zoom Accessible Lightbox (.rs-lightbox) for Case Study Media
  // ==========================================================================
  const caseStudyRoot = document.querySelector('article.case-study');
  let openLightbox = null;

  if (caseStudyRoot) {
    let lightboxEl = null;
    let mediaSlot = null;
    let captionEl = null;
    let closeBtn = null;
    let lastFocusedEl = null;
    let sourceVideoEl = null;
    let sourceVideoWasPlaying = false;
    let lightboxInertSiblings = [];

    function ensureLightbox() {
      if (lightboxEl) return lightboxEl;
      lightboxEl = document.createElement('div');
      lightboxEl.className = 'rs-lightbox';
      lightboxEl.setAttribute('role', 'dialog');
      lightboxEl.setAttribute('aria-modal', 'true');
      lightboxEl.setAttribute('aria-label', 'Enlarged media view');
      lightboxEl.hidden = true;

      lightboxEl.innerHTML =
        '<div class="rs-lightbox__backdrop" data-lightbox-close></div>' +
        '<div class="rs-lightbox__dialog">' +
          '<button type="button" class="rs-lightbox__close" data-lightbox-close aria-label="Close enlarged view">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
          '</button>' +
          '<div class="rs-lightbox__media"></div>' +
          '<p class="rs-lightbox__caption" hidden></p>' +
        '</div>';

      document.body.appendChild(lightboxEl);
      mediaSlot = lightboxEl.querySelector('.rs-lightbox__media');
      captionEl = lightboxEl.querySelector('.rs-lightbox__caption');
      closeBtn = lightboxEl.querySelector('.rs-lightbox__close');

      lightboxEl.addEventListener('click', (e) => {
        if (e.target.closest('[data-lightbox-close]')) {
          closeLightbox();
        }
      });

      document.addEventListener('keydown', (e) => {
        if (!lightboxEl || lightboxEl.hidden) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          closeLightbox();
          return;
        }
        if (e.key === 'Tab') {
          const focusables = Array.from(
            lightboxEl.querySelectorAll('button, [href], video[controls], [tabindex]:not([tabindex="-1"])')
          ).filter((el) => !el.hidden && el.offsetParent !== null);
          if (!focusables.length) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (!focusables.includes(document.activeElement)) {
            e.preventDefault();
            (e.shiftKey ? last : first).focus();
          } else if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      });

      return lightboxEl;
    }

    function getFigureCaption(el) {
      const localCol = el.closest('.mobile-duo-col, .template-duo-col');
      const localCap = localCol && localCol.querySelector('figcaption');
      const fig = el.closest('figure');
      const figCap = localCap || (fig && fig.querySelector('figcaption'));
      const baseText = figCap ? figCap.textContent.trim().replace(/\s+/g, ' ') : '';

      const baPanel = el.closest('.ba-tabs__panel');
      if (baPanel && baPanel.id) {
        const baGroup = el.closest('.ba-tabs');
        const activeTab = baGroup && baGroup.querySelector(`.ba-tabs__tab[aria-controls="${baPanel.id}"]`);
        const stateLabel = activeTab ? activeTab.textContent.trim() : '';
        if (stateLabel && baseText) return `${stateLabel} — ${baseText}`;
        if (stateLabel) return stateLabel;
      }
      return baseText;
    }

    let lightboxCloseTimer = null;

    function finishCloseLightbox() {
      if (!lightboxEl || lightboxEl.classList.contains('is-open')) return;
      lightboxEl.hidden = true;
      if (mediaSlot) mediaSlot.innerHTML = '';
      if (lightboxCloseTimer) {
        clearTimeout(lightboxCloseTimer);
        lightboxCloseTimer = null;
      }
    }

    function closeLightbox() {
      if (!lightboxEl || lightboxEl.hidden) return;
      const activeVideo = mediaSlot && mediaSlot.querySelector('video');
      if (activeVideo) {
        const resumeTime = activeVideo.currentTime;
        activeVideo.pause();
        if (sourceVideoEl) {
          try { sourceVideoEl.currentTime = resumeTime; } catch (_) {}
          if (sourceVideoWasPlaying) {
            const p = sourceVideoEl.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          }
        }
      }
      sourceVideoEl = null;
      sourceVideoWasPlaying = false;

      if (lightboxCloseTimer) {
        clearTimeout(lightboxCloseTimer);
        lightboxCloseTimer = null;
      }

      lightboxEl.classList.remove('is-open');
      document.body.classList.remove('rs-lightbox-open');
      lightboxInertSiblings.forEach((el) => { el.inert = false; });
      lightboxInertSiblings = [];

      if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
        lastFocusedEl.focus();
      }
      lastFocusedEl = null;

      const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        finishCloseLightbox();
      } else {
        const onEnd = (e) => {
          if (e.target !== lightboxEl || e.propertyName !== 'opacity') return;
          lightboxEl.removeEventListener('transitionend', onEnd);
          finishCloseLightbox();
        };
        lightboxEl.addEventListener('transitionend', onEnd);
        lightboxCloseTimer = setTimeout(() => {
          lightboxEl.removeEventListener('transitionend', onEnd);
          finishCloseLightbox();
        }, 210);
      }
    }

    openLightbox = function ({ type, src, alt, caption, videoEl }) {
      ensureLightbox();
      if (lightboxCloseTimer) {
        clearTimeout(lightboxCloseTimer);
        lightboxCloseTimer = null;
      }
      lastFocusedEl = document.activeElement;
      mediaSlot.innerHTML = '';

      if (type === 'video' && videoEl) {
        sourceVideoEl = videoEl;
        sourceVideoWasPlaying = !videoEl.paused;
        if (sourceVideoWasPlaying) videoEl.pause();

        const lbVideo = document.createElement('video');
        lbVideo.className = 'rs-lightbox__video';
        lbVideo.controls = true;
        lbVideo.playsInline = true;
        lbVideo.loop = videoEl.loop;
        lbVideo.muted = true;
        if (videoEl.poster) lbVideo.poster = videoEl.poster;
        if (videoEl.getAttribute('aria-label')) {
          lbVideo.setAttribute('aria-label', videoEl.getAttribute('aria-label'));
        }

        const sources = videoEl.querySelectorAll('source');
        if (sources.length) {
          sources.forEach((s) => {
            const clone = document.createElement('source');
            clone.src = s.src || s.getAttribute('src') || s.getAttribute('data-src') || '';
            if (s.type) clone.type = s.type;
            lbVideo.appendChild(clone);
          });
        } else if (videoEl.currentSrc || videoEl.src) {
          lbVideo.src = videoEl.currentSrc || videoEl.src;
        }

        mediaSlot.appendChild(lbVideo);
        const startAt = videoEl.currentTime || 0;
        const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        lbVideo.addEventListener('loadedmetadata', () => {
          try { lbVideo.currentTime = startAt; } catch (_) {}
          if (sourceVideoWasPlaying && !prefersReduced) {
            const p = lbVideo.play();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          }
        }, { once: true });
      } else {
        const lbImg = document.createElement('img');
        lbImg.className = 'rs-lightbox__img';
        lbImg.src = src;
        lbImg.alt = alt || '';
        lbImg.decoding = 'async';
        mediaSlot.appendChild(lbImg);
      }

      if (captionEl) {
        if (caption) {
          captionEl.textContent = caption;
          captionEl.hidden = false;
        } else {
          captionEl.textContent = '';
          captionEl.hidden = true;
        }
      }

      lightboxInertSiblings = Array.from(document.body.children).filter(
        (el) => el !== lightboxEl && !el.inert
      );
      lightboxInertSiblings.forEach((el) => { el.inert = true; });
      lightboxEl.hidden = false;
      document.body.classList.add('rs-lightbox-open');
      requestAnimationFrame(() => {
        if (lightboxEl) lightboxEl.classList.add('is-open');
        if (closeBtn) closeBtn.focus();
      });
    };

    // Attach click & keyboard zoom to all case study figure images (including .ba-tabs images)
    const zoomableImages = caseStudyRoot.querySelectorAll('figure img, .ba-tabs img');
    zoomableImages.forEach((img) => {
      if (img.dataset.lightboxBound) return;
      img.dataset.lightboxBound = '1';
      img.setAttribute('tabindex', '0');
      img.setAttribute('role', 'button');
      img.setAttribute('aria-haspopup', 'dialog');
      img.setAttribute('aria-label', img.alt ? `Enlarge image: ${img.alt}` : 'Enlarge image');
      if (!img.getAttribute('title')) {
        img.setAttribute('title', 'Click to enlarge');
      }

      const triggerZoom = () => {
        const resolvedSrc = img.currentSrc || img.getAttribute('src') || '';
        if (!resolvedSrc) return;
        openLightbox({
          type: 'image',
          src: resolvedSrc,
          alt: img.alt || '',
          caption: getFigureCaption(img)
        });
      };

      img.addEventListener('click', triggerZoom);
      img.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerZoom();
        }
      });
    });
  }

  // ==========================================================================
  // Looping Video Accessibility Controls (prefers-reduced-motion, lazy IO hydration, Pause pill & Expand)
  // ==========================================================================
  const loopingVideos = document.querySelectorAll('.case-study-media video');
  if (loopingVideos.length) {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hydrateVideo = (video) => {
      const pendingSources = video.querySelectorAll('source[data-src]');
      if (!pendingSources.length) return;
      pendingSources.forEach((s) => {
        const src = s.getAttribute('data-src');
        if (src) {
          s.setAttribute('src', src);
          s.removeAttribute('data-src');
        }
      });
      video.preload = 'metadata';
      video.load();
    };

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
    const EXPAND_ICON = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="7.5 1.5 10.5 1.5 10.5 4.5"/><polyline points="4.5 10.5 1.5 10.5 1.5 7.5"/><line x1="10.5" y1="1.5" x2="6.8" y2="5.2"/><line x1="1.5" y1="10.5" x2="5.2" y2="6.8"/></svg>';

    const videoControllers = new WeakMap();
    const videoObserver = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            const video = entry.target;
            if (entry.isIntersecting) {
              hydrateVideo(video);
              const wantsAutoplay = video.hasAttribute('autoplay') || video.dataset.autoplay === 'true';
              if (wantsAutoplay && !motionQuery.matches && !video.dataset.userPaused && video.paused) {
                const p = video.play();
                if (p && typeof p.catch === 'function') p.catch(() => {});
              }
            } else if (!video.paused) {
              video.pause();
            }
          });
        }, { rootMargin: '300px 0px' })
      : null;

    loopingVideos.forEach((video) => {
      video.setAttribute('title', 'Click to enlarge video');
      video.setAttribute('role', 'button');
      video.setAttribute('tabindex', '0');

      // Wrap video statically if present, or dynamically as fallback
      let wrap = video.parentElement;
      if (!wrap || !wrap.classList.contains('case-study-video-wrap')) {
        wrap = document.createElement('div');
        wrap.className = 'case-study-video-wrap';
        video.parentNode.insertBefore(wrap, video);
        wrap.appendChild(video);
      }

      const bar = document.createElement('div');
      bar.className = 'case-study-video-bar';

      const zoomPill = document.createElement('button');
      zoomPill.type = 'button';
      zoomPill.className = 'video-zoom-pill';
      zoomPill.setAttribute('aria-label', 'Expand video in enlarged view');
      zoomPill.innerHTML = `${EXPAND_ICON}<span>Expand</span>`;
      bar.appendChild(zoomPill);

      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'video-loop-pill';
      bar.appendChild(pill);

      wrap.insertBefore(bar, video);

      const openVideoZoom = () => {
        if (typeof openLightbox !== 'function') return;
        hydrateVideo(video);
        const fig = video.closest('figure');
        const cap = fig && fig.querySelector('figcaption');
        openLightbox({
          type: 'video',
          videoEl: video,
          caption: cap ? cap.textContent.trim().replace(/\s+/g, ' ') : ''
        });
      };

      const syncState = () => {
        const paused = video.paused;
        pill.setAttribute('aria-label', paused ? 'Paused — Play looping video demonstration' : 'Pause looping video demonstration');
        pill.setAttribute('aria-pressed', paused ? 'true' : 'false');
        pill.classList.toggle('is-paused', paused);
        pill.innerHTML = paused ? `${PLAY_ICON}<span>Paused</span>` : `${PAUSE_ICON}<span>Pause</span>`;
      };

      const togglePlay = () => {
        if (video.paused) {
          delete video.dataset.userPaused;
          hydrateVideo(video);
          const playPromise = video.play();
          if (playPromise !== undefined) {
            playPromise.catch(() => {});
          }
        } else {
          video.dataset.userPaused = '1';
          video.pause();
        }
        syncState();
      };

      syncState();
      videoControllers.set(video, { syncState });
      video.addEventListener('play', syncState);
      video.addEventListener('pause', syncState);
      video.addEventListener('click', openVideoZoom);
      pill.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePlay();
      });
      zoomPill.addEventListener('click', (e) => {
        e.stopPropagation();
        openVideoZoom();
      });
      video.addEventListener('keydown', (e) => {
        if (e.key === ' ') {
          e.preventDefault();
          togglePlay();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          openVideoZoom();
        }
      });

      if (videoObserver) {
        videoObserver.observe(video);
      } else {
        hydrateVideo(video);
      }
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
      left,
      width: wordRect.width,
      y: baselineY + 8
    };
  }

  function applyUnderline(targetLink, { preview = false, instant = false } = {}) {
    const box = measureWordBox(targetLink);
    if (!box) return false;

    const wasReady = nav.classList.contains("is-ready");
    if (instant) {
      nav.classList.remove("is-ready");
    }

    nav.style.setProperty("--nav-ul-x", `${box.left.toFixed(2)}px`);
    nav.style.setProperty("--nav-ul-w", `${box.width.toFixed(2)}`);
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
    }, 80);
  }

  function activateUnderlineTarget(link) {
    clearTimeout(returnTimer);
    returnTimer = null;
    activePreviewTarget = link;
    applyUnderline(link, { preview: link !== getCurrentLink() });
  }

  allNavItems.forEach((item) => {
    const isUnderlineTarget = item.hasAttribute("data-nav-underline");
    item.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "touch") return;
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

  nav.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "touch") return;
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
    const syncStepperBounds = () => {
      stepperBtns.forEach((btn) => {
        const delta = parseInt(btn.getAttribute('data-step-delta'), 10) || 0;
        const atLimit = (delta < 0 && currentQty <= 0) || (delta > 0 && currentQty >= maxQty);
        btn.setAttribute('aria-disabled', atLimit ? 'true' : 'false');
      });
    };
    syncStepperBounds();

    stepperBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = parseInt(btn.getAttribute('data-step-delta'), 10) || 0;
        currentQty = Math.max(0, Math.min(maxQty, currentQty + delta));
        stepperVal.textContent = `${currentQty} / ${maxQty}`;
        stepperVal.classList.remove('is-pulsing');
        void stepperVal.offsetWidth;
        stepperVal.classList.add('is-pulsing');
        setTimeout(() => stepperVal.classList.remove('is-pulsing'), 220);
        syncStepperBounds();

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
    'dashboard',
    'member-portal-overhaul',
    'inventory',
    'ai-coding-portfolio'
  ];

  function extractCaseSlug(urlStr) {
    if (!urlStr) return null;
    try {
      const path = new URL(urlStr, window.location.href).pathname.replace(/\.html$/i, '').replace(/\/+$/, '');
      return CASE_STUDIES.find((slug) => path.endsWith('/' + slug)) || null;
    } catch (_) {
      return null;
    }
  }

  function isHomeUrl(urlStr) {
    if (!urlStr) return false;
    try {
      const path = new URL(urlStr, window.location.href).pathname;
      return path === '/' || path === '/index' || path.endsWith('/index.html') || path === '';
    } catch (_) {
      return false;
    }
  }

  function findHomeCardBySlug(slug) {
    if (!slug) return null;
    const base = slug.replace(/\.html$/i, '');
    return Array.from(document.querySelectorAll('.home-project-card')).find((card) => {
      const link = card.querySelector('a.home-project-card__link');
      const href = link ? link.getAttribute('href') || '' : '';
      return href.includes(base);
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

  // N7: 1.5px Terracotta Reading-Progress Hairline on subpages (direct subpage H1s paint immediately at opacity: 1)
  if (!document.body.classList.contains('is-home') && !document.querySelector('.reading-progress-hairline')) {
    const bar = document.createElement('div');
    bar.className = 'reading-progress-hairline';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);

    const supportsScrollTimeline = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('animation-timeline: scroll()');
    if (!supportsScrollTimeline) {
      let raf = false;
      let maxBarScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const refreshMaxBarScroll = () => {
        maxBarScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      };
      const updateBar = () => {
        raf = false;
        const pct = Math.min(1, Math.max(0, (window.scrollY || 0) / maxBarScroll));
        bar.style.setProperty('--read-progress', pct.toFixed(4));
      };
      updateBar();
      window.addEventListener('scroll', () => {
        if (!raf) {
          raf = true;
          requestAnimationFrame(updateBar);
        }
      }, { passive: true });
      window.addEventListener('resize', () => {
        refreshMaxBarScroll();
        requestAnimationFrame(updateBar);
      }, { passive: true });
      window.addEventListener('load', () => {
        refreshMaxBarScroll();
        requestAnimationFrame(updateBar);
      }, { once: true });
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
      let maxDepthScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const refreshMaxDepthScroll = () => {
        maxDepthScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      };
      const onResizeDepth = () => refreshMaxDepthScroll();
      const checkReadDepth = () => {
        checkRaf = false;
        const progress = (window.scrollY || window.pageYOffset || 0) / maxDepthScroll;
        if (progress >= 0.72) {
          markSlugRead(currentSlug);
          window.removeEventListener('scroll', onScroll);
          window.removeEventListener('resize', onResizeDepth);
        }
      };
      const onScroll = () => {
        if (!checkRaf) {
          checkRaf = true;
          requestAnimationFrame(checkReadDepth);
        }
      };
      window.addEventListener('resize', onResizeDepth, { passive: true });
      window.addEventListener('load', refreshMaxDepthScroll, { once: true });
      window.addEventListener('scroll', onScroll, { passive: true });
    }
  }
})();

// ============================================================================
// Idle Legacy Service Worker Cleanup (deferred off critical head path)
// ============================================================================
(function () {
  const purgeLegacyServiceWorker = () => {
    try {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((reg) => { reg.unregister(); });
        }).catch(() => {});
      }
      if ('caches' in window) {
        caches.keys().then((keys) => {
          keys.forEach((k) => {
            if (k.indexOf('rs-portfolio') === 0) caches.delete(k);
          });
        }).catch(() => {});
      }
    } catch (_) {}
  };

  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(purgeLegacyServiceWorker, { timeout: 3000 });
  } else {
    setTimeout(purgeLegacyServiceWorker, 1500);
  }
})();

// ============================================================================
// Accessible Escape Dismissal & Expanded State for Micro-Polaroids (pages/about)
// ============================================================================
(function () {
  const wraps = document.querySelectorAll('.polaroid-wrap');
  if (!wraps.length) return;

  const getParts = (wrap) => {
    const trigger = wrap.querySelector('.polaroid-trigger');
    const popupId = trigger?.getAttribute('aria-controls');
    const popup = (popupId && document.getElementById(popupId)) || wrap.querySelector('.polaroid-popup');
    return { trigger, popup };
  };

  const syncAria = (wrap) => {
    const { trigger, popup } = getParts(wrap);
    const active = wrap.classList.contains('is-open') || wrap.classList.contains('is-hover');
    if (trigger) trigger.setAttribute('aria-expanded', active ? 'true' : 'false');
    if (popup) popup.setAttribute('aria-hidden', active ? 'false' : 'true');
  };

  const trackedPolaroids = new Set();

  const openWrap = (wrap, mode = 'open') => {
    wrap.classList.remove('is-dismissed');
    wrap.classList.add(mode === 'hover' ? 'is-hover' : 'is-open');
    syncAria(wrap);
    const { popup } = getParts(wrap);
    const key = popup?.id || 'polaroid';
    if (!trackedPolaroids.has(key) && typeof window.rsTrack === 'function') {
      trackedPolaroids.add(key);
      window.rsTrack('polaroid_open', {
        source: mode === 'hover' ? 'about_hover' : 'about_click',
        label: key
      });
    }
  };

  const closeWrap = (wrap, dismiss, mode = 'all') => {
    if (mode === 'hover') {
      wrap.classList.remove('is-hover');
    } else {
      wrap.classList.remove('is-open', 'is-hover');
    }
    if (dismiss) wrap.classList.add('is-dismissed');
    syncAria(wrap);
  };

  wraps.forEach((wrap) => {
    const { trigger, popup } = getParts(wrap);
    const img = popup?.querySelector('img');
    if (img) {
      if (img.complete && img.naturalWidth === 0) img.classList.add('is-missing');
      img.addEventListener('error', () => img.classList.add('is-missing'));
    }

    wrap.addEventListener('mouseenter', () => openWrap(wrap, 'hover'));
    wrap.addEventListener('mouseleave', () => {
      wrap.classList.remove('is-dismissed');
      closeWrap(wrap, false, 'hover');
    });

    if (trigger) {
      trigger.addEventListener('blur', () => {
        wrap.classList.remove('is-dismissed');
        closeWrap(wrap, false, 'all');
      });
      trigger.addEventListener('click', () => {
        if (wrap.classList.contains('is-open')) {
          closeWrap(wrap, true, 'all');
        } else {
          openWrap(wrap, 'open');
        }
      });
      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeWrap(wrap, true, 'all');
        }
      });
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    wraps.forEach((wrap) => {
      const { trigger } = getParts(wrap);
      if (trigger?.getAttribute('aria-expanded') === 'true' || wrap.matches(':hover') || wrap.matches(':focus-within')) {
        closeWrap(wrap, true, 'all');
      }
    });
  });
})();
