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
        source: githubLink.closest(".site-footer") ? "footer_link" : "page_link",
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
    }
  });
})();

// ============================================================================
// Metrics: Render final static values immediately (no scroll-lag count-ups)
// ============================================================================
(function () {
  const metrics = document.querySelectorAll(".metric[data-animate]");
  if (!metrics.length) return;
  metrics.forEach((el) => {
    el.classList.add("metric--animated");
    el.style.opacity = "1";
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

  // Copy email address button in top nav (inline 150ms crossfade to "Copied", 2s hold, crossfade back + polite live region)
  let copyLiveRegion = null;
  function announceCopyStatus(message) {
    if (!copyLiveRegion) {
      copyLiveRegion = document.createElement("div");
      copyLiveRegion.className = "sr-only";
      copyLiveRegion.setAttribute("aria-live", "polite");
      copyLiveRegion.setAttribute("aria-atomic", "true");
      document.body.appendChild(copyLiveRegion);
    }
    copyLiveRegion.textContent = "";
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
  // IA Cascading Drilldown Explorer (pages/member-portal-overhaul.html)
  // ==========================================================================
  const iaExplorer = document.querySelector('[data-ia-explorer]');
  if (iaExplorer) {
    const tablist = iaExplorer.querySelector('.ia-breadcrumb-trail');
    const crumbs = Array.from(iaExplorer.querySelectorAll('.crumb-segment[data-crumb]'));
    const compareWrapper = iaExplorer.querySelector('[data-compare]');
    const panels = Array.from(iaExplorer.querySelectorAll('.compare-panel'));
    const prioritiesLabel = iaExplorer.querySelector('[data-ia-label="priorities"]');
    const topicsLabel = iaExplorer.querySelector('[data-ia-label="topics"]');
    const contentLabel = iaExplorer.querySelector('[data-ia-label="content"]');
    const areasList = iaExplorer.querySelector('[data-ia-list="areas"]');
    const prioritiesList = iaExplorer.querySelector('[data-ia-list="priorities"]');
    const topicsList = iaExplorer.querySelector('[data-ia-list="topics"]');
    const contentList = iaExplorer.querySelector('[data-ia-list="content"]');
    const resetBtn = iaExplorer.querySelector('[data-ia-reset]');

    const REPORT_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-1.5px;margin-right:5px;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>';
    const TOOL_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-1.5px;margin-right:5px;"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>';
    const ROUNDTABLE_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-1.5px;margin-right:5px;"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>';

    const IA_TAXONOMY = {
      talent: {
        name: 'Talent Lifecycle',
        priorities: [
          {
            title: 'Executive Succession Planning',
            desc: 'Preparing bench strength for critical C-suite seats',
            topics: [
              { title: 'C-Suite Turnover Benchmarks', desc: 'Tenure data and unplanned departure trends', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: '2026 Executive Succession Benchmark', desc: '38 pages · Defensible peer comparisons' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Succession Pipeline Risk Calculator', desc: 'Model bench strength across your leadership team' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Board Succession Best Practices', desc: 'Peer insights from Fortune 500 CHROs' }
              ]},
              { title: 'Internal vs. External Fill Ratios', desc: 'Cost and time-to-productivity comparisons', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Build vs. Buy Executive Talent Study', desc: '24 pages · 5-year leadership fill outcomes' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Executive Ramp Cost Estimator', desc: 'Compare internal promotion vs. external search ROI' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Accelerating Ready-Now VP Pipelines', desc: 'Case takeaways from global talent VPs' }
              ]},
              { title: 'Boardroom Readiness Criteria', desc: 'Evaluation rubrics for potential CEOs', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'CEO & C-Suite Readiness Framework', desc: 'Competency signals boards evaluate 24 months out' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Executive Readiness Scorecard', desc: 'Structured assessment template for talent reviews' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Partnering with the Nominating Committee', desc: 'CHRO playbook for board succession briefings' }
              ]}
            ]
          },
          {
            title: 'High-Potential Retention',
            desc: 'Mitigating flight risk for mission-critical leaders',
            topics: [
              { title: 'Key-Role Attrition Drivers', desc: 'Exit telemetry and manager impact patterns', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Retaining Critical-Skill Leaders', desc: '31 pages · Retention levers beyond base pay' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Flight-Risk Early Warning Checklist', desc: 'Quarterly review rubric for HR business partners' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Stay Interviews That Surface Real Risk', desc: 'Peer discussion with enterprise HR leads' }
              ]},
              { title: 'Internal Mobility & Career Paths', desc: 'Cross-functional stretch assignments and transparency', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Talent Marketplaces in Practice', desc: 'How high-performing orgs retain top 10% talent' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Internal Mobility Audit Guide', desc: 'Diagnose manager hoarding and transfer friction' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Scaling Rotational Leadership Programs', desc: 'Lessons from multi-region enterprise pilots' }
              ]},
              { title: 'Total Rewards Differentiation', desc: 'Long-term incentives and recognition design', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Pay-for-Impact Benchmark Brief', desc: 'Equity and retention bonus trends across peers' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Retention Investment Prioritizer', desc: 'Map budget to hardest-to-replace role families' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Communicating Total Rewards Clearly', desc: 'CHRO & Total Rewards VP working group notes' }
              ]}
            ]
          },
          {
            title: 'Manager Coaching Effectiveness',
            desc: 'Scaling people leader impact across business units',
            topics: [
              { title: 'First-Line Manager Enablement', desc: 'Core habits for newly promoted people leaders', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'The Manager Capacity Crisis', desc: 'Why span-of-control shifts stall team execution' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: '90-Day New Manager Toolkit', desc: 'Ready-to-run coaching cadences and guides' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Redesigning Manager Load at Scale', desc: 'Peer exchange with L&D and Talent leaders' }
              ]},
              { title: 'Coaching Cadence & Feedback', desc: 'Turning annual reviews into continuous check-ins', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Continuous Performance Enablement', desc: 'Metrics from organizations moving past ratings' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Coaching Conversation Playbook', desc: 'Structured prompts for quarterly career reviews' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Measuring Coaching Quality', desc: 'Upward feedback methods that leaders trust' }
              ]},
              { title: 'AI-Assisted Manager Copilots', desc: 'Practical guardrails for AI coaching workflows', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'AI Tools in People Leadership', desc: 'Early enterprise adoption and governance lessons' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Manager AI Readiness Rubric', desc: 'Evaluate safe use cases for feedback prep' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Human Judgment vs. AI Summaries', desc: 'CHRO & Legal perspectives on HR AI pilots' }
              ]}
            ]
          }
        ]
      },
      culture: {
        name: 'Culture & Employee Experience',
        priorities: [
          {
            title: 'Culture Renovation & Change',
            desc: 'Aligning daily behaviors with post-transformation goals',
            topics: [
              { title: 'Culture Diagnostics & Signals', desc: 'Measuring actual norms vs. stated values', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Culture Renovation Blueprint', desc: '18 actions proven in enterprise turnarounds' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Culture Health Pulse Template', desc: 'Diagnostic survey items tied to business outcomes' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Sustaining Culture Through M&A', desc: 'Peer lessons from Chief People Officers' }
              ]},
              { title: 'Hybrid Norms & Cohesion', desc: 'Team agreements across distributed hubs', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Flexible Work Productivity Study', desc: 'Data from 1,100+ enterprise HR leaders' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Hybrid Operating Agreement Canvas', desc: 'Team-level collaboration charter workshop' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Balancing In-Office Mandates & Trust', desc: 'Unfiltered peer exchange summary' }
              ]},
              { title: 'Leader Behavior Modeling', desc: 'Holding executives accountable for culture shifts', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Executive Accountability in Culture Change', desc: 'Linking leadership incentives to team health' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Leadership Behavior Audit', desc: 'Quarterly reflection tool for exec teams' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Closing the Say-Do Gap', desc: 'CHRO peer forum highlights' }
              ]}
            ]
          },
          {
            title: 'Employee Listening & Action',
            desc: 'Turning pulse data into visible team improvements',
            topics: [
              { title: 'Continuous Listening Architecture', desc: 'Balancing survey cadence with action fatigue', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Modern Employee Listening Benchmarks', desc: 'Cadence, response rates, and action velocity' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Survey-to-Action Planner', desc: '30-day manager follow-through framework' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Preventing Survey Fatigue', desc: 'People Analytics & EX leader working group' }
              ]},
              { title: 'Psychological Safety at Work', desc: 'Enabling candid upward escalation on risk', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'High-Trust Team Practices', desc: 'How top-quartile teams surface blockers early' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Team Safety Check-In Guide', desc: 'Facilitator script for quarterly retros' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Building Speak-Up Cultures Globally', desc: 'Cross-region case insights' }
              ]},
              { title: 'Onboarding Moments That Matter', desc: 'Accelerating clarity in the first 90 days', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Enterprise Onboarding Impact Report', desc: 'Retention curves tied to first-month milestones' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: '30-60-90 Experience Map', desc: 'Cross-functional onboarding checklist' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Remote New-Hire Belonging', desc: 'Peer ideas from distributed HR teams' }
              ]}
            ]
          },
          {
            title: 'Inclusion & Workforce Belonging',
            desc: 'Embedding fair talent processes across every lifecycle stage',
            topics: [
              { title: 'Fairness in Promotion Decisions', desc: 'Structured criteria that reduce calibration drift', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Merit & Calibration Benchmarks', desc: 'Structured review standards across enterprises' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Calibration Bias-Check Rubric', desc: 'Pre-meeting facilitator guide for HRBPs' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Auditing Advancement Pipelines', desc: 'CHRO & Talent VP peer exchange' }
              ]},
              { title: 'Employee Resource Group Impact', desc: 'Aligning ERGs with mentorship and business goals', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'High-Impact ERG Governance', desc: 'Funding, executive sponsorship, and metrics' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'ERG Charter & Sponsor Guide', desc: 'Annual planning template for ERG leads' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Measuring ERG Business Value', desc: 'Peer sharing across Fortune 500 networks' }
              ]},
              { title: 'Accessibility & Workplace Design', desc: 'Practical accommodations for digital and physical work', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Inclusive Workplace Operations', desc: 'Streamlining accommodation workflows' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Accessibility Readiness Checklist', desc: 'HR and IT coordination guide' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Neurodiversity Hiring & Support', desc: 'Practitioner roundtable notes' }
              ]}
            ]
          }
        ]
      },
      readiness: {
        name: 'Workforce Readiness',
        priorities: [
          {
            title: 'Enterprise AI Upskilling',
            desc: 'Building practical AI fluency across non-technical roles',
            topics: [
              { title: 'Role-Based AI Curricula', desc: 'Moving past generic prompt workshops', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Workforce AI Readiness Benchmark', desc: 'Adoption gaps across job families and levels' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'AI Fluency Role Matrix', desc: 'Map learning tiers from foundational to builder' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Proving AI Training ROI', desc: 'CLO peer exchange takeaways' }
              ]},
              { title: 'Workflow Redesign for AI', desc: 'Rebalancing tasks before changing headcount', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Deconstructing Jobs for AI Augmentation', desc: 'Case patterns from early enterprise adopters' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Task-Level Redesign Worksheet', desc: 'Identify high-leverage augmentation candidates' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Partnering HR & IT on AI Rollouts', desc: 'Joint leadership discussion notes' }
              ]},
              { title: 'Safe Usage & Governance Literacy', desc: 'Clear employee guardrails for proprietary data', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Responsible AI Policy Trends', desc: 'How 400+ orgs communicate acceptable use' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Employee AI Policy Quick-Start', desc: 'Plain-language template for enterprise teams' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Balancing Experimentation & Risk', desc: 'CHRO & General Counsel briefing' }
              ]}
            ]
          },
          {
            title: 'Strategic Workforce Planning',
            desc: 'Forecasting critical capability gaps 12–36 months ahead',
            topics: [
              { title: 'Skills-Based Demand Modeling', desc: 'Linking business strategy to capability supply', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Strategic Workforce Planning Maturity', desc: 'What separates top-tier planning teams' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: '3-Year Capability Gap Model', desc: 'Scenario planning workbook for HR & Finance' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Connecting SWP to Annual Budgeting', desc: 'Peer forum with CFO & CHRO partners' }
              ]},
              { title: 'Skills Taxonomy Governance', desc: 'Keeping skill libraries usable without bloat', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Practical Skills Architecture', desc: 'Why lean taxonomies outperform 10,000-skill graphs' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Taxonomy Scope Audit', desc: 'Start with 5 critical job families first' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Lessons from Skills-First Pilots', desc: 'Enterprise Talent & L&D exchange' }
              ]},
              { title: 'Reskilling & Redeployment', desc: 'Moving displaced talent into growth functions', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Internal Redeployment Outcomes', desc: 'Cost savings vs. external hiring benchmarks' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Adjacent-Skills Matcher Guide', desc: 'Framework for mapping transferable roles' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Funding Reskilling at Scale', desc: 'Executive working group summary' }
              ]}
            ]
          },
          {
            title: 'Learning Ecosystem Modernization',
            desc: 'Embedding learning directly into flow-of-work tools',
            topics: [
              { title: 'L&D Portfolio Rationalization', desc: 'Retiring unused course catalogs to fund impact', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Learning Tech Stack Benchmarks', desc: 'Consolidation trends across enterprise L&D' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'L&D Program Impact Rubric', desc: 'Score offerings by business capability lift' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Cutting Low-Impact Content Libraries', desc: 'CLO peer exchange notes' }
              ]},
              { title: 'Cohort & Peer Learning Models', desc: 'Applying new skills on live business problems', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Action-Learning Transfer Rates', desc: 'Why cohort sprints beat self-paced video' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Executive Cohort Design Canvas', desc: '6-week applied sprint blueprint' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Scaling Peer Coaching Circles', desc: 'Practitioner insights from global orgs' }
              ]},
              { title: 'Measuring Capability Gains', desc: 'Moving past completion hours to behavior metrics', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Next-Practice Learning Analytics', desc: 'Linking L&D programs to productivity KPIs' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Learning Outcome Dashboard Spec', desc: 'Executive reporting metrics for board packs' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Demonstrating L&D Value to Finance', desc: 'CLO & People Analytics session' }
              ]}
            ]
          }
        ]
      },
      strategy: {
        name: 'HR Strategy',
        priorities: [
          {
            title: 'HR Operating Model Evolution',
            desc: 'Rebalancing HRBPs, COEs, and shared services',
            topics: [
              { title: 'HRBP Strategic Capacity', desc: 'Shifting transactional work out of advisor roles', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Next-Gen HR Operating Models', desc: 'Ratios, spans, and agile talent pools' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'HRBP Time-Allocation Diagnostic', desc: 'Pinpoint administrative drag in business units' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Rebuilding the HRBP Mandate', desc: 'CHRO peer group takeaways' }
              ]},
              { title: 'Agile Cross-Functional COEs', desc: 'Deploying specialists to top enterprise priorities', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Fluid COE Deployment Patterns', desc: 'Breaking down silos across Talent and Rewards' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'HR Initiative Prioritization Matrix', desc: 'Align COE capacity to annual CEO goals' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Running HR Like a Product Org', desc: 'Case discussion with transformation leads' }
              ]},
              { title: 'Tier-0 Self-Service Automation', desc: 'Resolving routine policy questions instantly', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'HR Service Delivery Benchmarks', desc: 'Case deflection and resolution time norms' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Service Tiering Blueprint', desc: 'Route requests cleanly across portal and agents' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'AI Knowledge Agents in HR Ops', desc: 'Peer lessons from early deployments' }
              ]}
            ]
          },
          {
            title: 'Board & C-Suite Advisory',
            desc: 'Elevating human capital reporting for board agendas',
            topics: [
              { title: 'Human Capital Board Packs', desc: 'Concise people metrics tied to enterprise risk', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'What Boards Ask CHROs in 2026', desc: 'Top governance themes from Fortune 500 boards' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Board Human Capital Deck Template', desc: '6-slide executive narrative structure' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Presenting Workforce Risk Clearly', desc: 'CHRO Boardroom Exchange notes' }
              ]},
              { title: 'M&A People Due Diligence', desc: 'Evaluating leadership retention and culture fit early', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'People Factors in M&A Success', desc: 'Where integration timelines slip post-close' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Day-1 Integration Playbook', desc: 'Critical HR milestones before announcement' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Retaining Acquired Engineering Talent', desc: 'Executive peer forum summary' }
              ]},
              { title: 'HR Budget & Value Storytelling', desc: 'Defending strategic investments in tight cycles', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'HR Spend & Efficiency Benchmarks', desc: 'Cost-per-employee ratios by company size' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'HR Business Case Calculator', desc: 'Frame people programs in CFO terms' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Partnering With Finance on Headcount', desc: 'CHRO & FP&A joint briefing' }
              ]}
            ]
          },
          {
            title: 'Change & Transformation Leadership',
            desc: 'Guiding enterprise restructurings without losing momentum',
            topics: [
              { title: 'Change Saturation Management', desc: 'Sequencing initiatives so teams can absorb shifts', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Overcoming Change Fatigue', desc: 'Practices from high-agility enterprises' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Enterprise Change Heatmap', desc: 'Spot overlapping rollouts hitting managers' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Pacing Multi-Year Transformations', desc: 'OD & Change leader roundtable' }
              ]},
              { title: 'Executive Alignment Cadences', desc: 'Eliminating mixed signals across senior leaders', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Top-Team Alignment Signals', desc: 'Why mid-level resistance mirrors exec gaps' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Leadership Alignment Charter', desc: 'Pre-launch decision-rights worksheet' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Equipping VPs to Lead Ambiguity', desc: 'Peer exchange summary' }
              ]},
              { title: 'Transparent Workforce Transitions', desc: 'Preserving trust and productivity during redesigns', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'High-Trust Restructuring Practices', desc: 'Communication timing and survivor engagement' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Transition Communication Kit', desc: 'Manager briefing scripts and FAQ checklist' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Rebuilding Momentum Post-Reorg', desc: 'CHRO peer reflections' }
              ]}
            ]
          }
        ]
      },
      analytics: {
        name: 'HR Analytics, Tech, & AI',
        priorities: [
          {
            title: 'People Analytics Maturity',
            desc: 'Moving from descriptive headcount reports to predictive insight',
            topics: [
              { title: 'Executive People Dashboards', desc: 'Decision-ready views for BU presidents', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'High-Impact People Analytics Study', desc: 'Metrics executives actually act on monthly' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'People KPI Dictionary', desc: 'Standardized formulas for attrition and span' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Driving Self-Service Analytics Adoption', desc: 'People Analytics VP working group' }
              ]},
              { title: 'Data Hygiene & Governance', desc: 'Fixing foundational HRIS quality before AI', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'HR Data Readiness for AI', desc: 'Top data blockers delaying generative pilots' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'HRIS Data Quality Scorecard', desc: 'Audit job architecture and manager hierarchies' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Establishing People Data Stewardship', desc: 'Peer exchange with HR Tech leads' }
              ]},
              { title: 'Workforce Productivity Signals', desc: 'Connecting people patterns to revenue and quality', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Linking People Data to P&L Outcomes', desc: 'Case studies from top-performing orgs' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Analytics Project Intake Brief', desc: 'Scope studies around business decisions first' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Ethical Use of Workplace Telemetry', desc: 'Privacy & Analytics leader panel' }
              ]}
            ]
          },
          {
            title: 'HR Tech Stack Consolidation',
            desc: 'Simplifying fragmented point tools into coherent workflows',
            topics: [
              { title: 'Vendor Rationalization Audits', desc: 'Eliminating overlapping talent and learning tools', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Enterprise HR Tech Spend Report', desc: 'Consolidation playbooks and renewal benchmarks' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'HR Tech Overlap Matrix', desc: 'Map active licenses against employee journeys' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Renegotiating Suite vs. Point Vendors', desc: 'HR Tech & Procurement peer session' }
              ]},
              { title: 'Employee Portal Integration', desc: 'Reducing login sprawl across daily HR tasks', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Unified Employee Experience Layers', desc: 'Adoption gains from consolidated front doors' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Digital Workplace Friction Audit', desc: 'Measure clicks and task time for top 10 flows' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Designing Intuitive HR Portals', desc: 'EX & IT architecture exchange' }
              ]},
              { title: 'Implementation Adoption Playbooks', desc: 'Preventing shelfware after HRIS go-live', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Why HR Tech Rollouts Stall', desc: 'Post-launch enablement factors that drive use' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Go-Live Adoption Readiness Plan', desc: 'Manager comms and hypercare checklist' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Sustaining Adoption 6 Months Post-Launch', desc: 'HR Ops peer group notes' }
              ]}
            ]
          },
          {
            title: 'AI Governance in HR Workflows',
            desc: 'Evaluating compliance, bias audits, and transparency',
            topics: [
              { title: 'AI in Talent Acquisition Audits', desc: 'Navigating global hiring-tool regulations safely', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Regulated AI in Hiring Compliance', desc: 'Audit standards across US, EU, and local laws' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'AI Vendor Evaluation Questionnaire', desc: 'Security, bias-testing, and explainability checks' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Human-in-the-Loop Screening Standards', desc: 'TA & Legal peer exchange' }
              ]},
              { title: 'HR AI Council Governance', desc: 'Cross-functional intake for safe HR automation', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Enterprise HR AI Governance Models', desc: 'How leading orgs review and approve use cases' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'AI Risk Tiering Matrix', desc: 'Classify low-risk drafts vs. high-risk decisions' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Launching an HR AI Review Board', desc: 'CHRO & CISO joint lessons' }
              ]},
              { title: 'Generative Knowledge Assistants', desc: 'Grounding HR answers in verified internal policy', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Enterprise RAG Assistants in HR', desc: 'Accuracy benchmarks and citation design patterns' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'HR Assistant Refusal Test Suite', desc: 'Guardrail scenarios for sensitive policy topics' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Building Trust in HR Copilots', desc: 'Peer case studies from early adopters' }
              ]}
            ]
          }
        ]
      },
      effectiveness: {
        name: 'Organization Effectiveness',
        priorities: [
          {
            title: 'Org Design & Spans of Control',
            desc: 'Flattening decision bottlenecks without overloading managers',
            topics: [
              { title: 'Layers & Span Benchmarks', desc: 'Healthy manager-to-IC ratios by function', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Org Structure & Agility Benchmarks', desc: 'Delayering outcomes across 600+ enterprises' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Span-of-Control Analyzer', desc: 'Spot over-layered functions and bottleneck nodes' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Delayering Without Burnout', desc: 'OD & CHRO peer roundtable' }
              ]},
              { title: 'Decision-Rights Clarity', desc: 'Removing matrix ambiguity across regions and BUs', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Accelerating Matrix Decision Velocity', desc: 'How clear owners cut approval cycles by 40%' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Decision Rights Charter Template', desc: 'Clarify decider, input, and execution roles' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Untangling Matrix Friction', desc: 'Global OD leader working group' }
              ]},
              { title: 'Operating Cadence Design', desc: 'Streamlining governance meetings and handoffs', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'High-Velocity Operating Rhythms', desc: 'Quarterly planning rituals that keep teams synced' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Governance Meeting Audit', desc: 'Cut redundant status reviews across leadership' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Reclaiming Executive Focus Time', desc: 'Chief of Staff & OD peer session' }
              ]}
            ]
          },
          {
            title: 'Performance Management Redesign',
            desc: 'Connecting individual goals cleanly to quarterly outcomes',
            topics: [
              { title: 'Goal Alignment & OKR Discipline', desc: 'Focusing teams on 3 measurable priorities', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Next-Practice Performance Systems', desc: 'What drives clarity vs. bureaucracy in reviews' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Quarterly Goal Quality Rubric', desc: 'Shift from activity lists to measurable outcomes' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Simplifying Annual Review Cycles', desc: 'Talent & Rewards peer forum' }
              ]},
              { title: 'Differentiating Top Performance', desc: 'Rewarding outsized impact transparently', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Pay-for-Performance Differentiation', desc: 'Calibration practices in high-growth firms' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Impact Calibration Guide', desc: 'Consistent criteria across diverse departments' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Addressing Underperformance Early', desc: 'HRBP & Legal peer discussion' }
              ]},
              { title: 'Team-Level Accountability', desc: 'Balancing individual ratings with shared delivery', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Cross-Functional Team Incentives', desc: 'How collaborative metrics improve product speed' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Shared Outcome Scorecard', desc: 'Template for joint engineering/sales KPIs' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Rewarding Cross-Silo Collaboration', desc: 'Executive exchange highlights' }
              ]}
            ]
          },
          {
            title: 'Team Agility & Productivity',
            desc: 'Removing systemic friction so teams ship faster',
            topics: [
              { title: 'Cross-Functional Pod Models', desc: 'Structuring durable squads around customer flows', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Enterprise Agile Beyond Engineering', desc: 'How HR, Marketing, and Ops adopt pod structures' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Pod Readiness Assessment', desc: 'Check sponsorship, funding, and handoff clarity' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Scaling Durable Product Teams', desc: 'OD & Transformation peer notes' }
              ]},
              { title: 'Workload & Capacity Hygiene', desc: 'Protecting deep work from constant escalation', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'Sustainable High-Performance Habits', desc: 'Preventing top-performer exhaustion' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'Team Capacity Triage Canvas', desc: 'Explicit stop-doing list for quarterly planning' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Killing Low-Value Work Streams', desc: 'Enterprise leadership roundtable' }
              ]},
              { title: 'Executive Team Effectiveness', desc: 'Improving candor and speed in the C-suite', assets: [
                { badge: 'Research Report', icon: REPORT_ICON, title: 'High-Performing Executive Teams', desc: 'Traits distinguishing top-quartile enterprise peers' },
                { badge: 'Interactive Tool', icon: TOOL_ICON, title: 'C-Suite Operating Norms Diagnostic', desc: 'Anonymous pulse for senior leadership offsites' },
                { badge: 'Member Roundtable', icon: ROUNDTABLE_ICON, title: 'Facilitating Productive Exec Debate', desc: 'CHRO peer exchange summary' }
              ]}
            ]
          }
        ]
      }
    };

    let selectedAreaKey = 'talent';
    let selectedPriorityIdx = 0;
    let selectedTopicIdx = 0;

    function createDrillCard(title, desc, isActive, onSelect) {
      const li = document.createElement('li');
      li.className = isActive ? 'ia-card ia-card--active' : 'ia-card';
      li.setAttribute('role', 'button');
      li.tabIndex = 0;
      li.style.cursor = 'pointer';
      const strong = document.createElement('strong');
      strong.textContent = title;
      const span = document.createElement('span');
      span.textContent = desc;
      li.appendChild(strong);
      li.appendChild(span);
      li.addEventListener('click', onSelect);
      li.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      });
      return li;
    }

    function renderLevel4() {
      const area = IA_TAXONOMY[selectedAreaKey] || IA_TAXONOMY.talent;
      const priority = area.priorities[selectedPriorityIdx] || area.priorities[0];
      const topic = priority.topics[selectedTopicIdx] || priority.topics[0];
      if (contentLabel) {
        contentLabel.textContent = `Level 4: Delivered Content Assets (under ${topic.title})`;
      }
      if (!contentList) return;
      contentList.innerHTML = '';
      topic.assets.forEach((asset) => {
        const li = document.createElement('li');
        li.className = 'ia-card ia-card--deliverable';
        const badge = document.createElement('span');
        badge.className = 'deliv-badge';
        badge.innerHTML = `${asset.icon}${asset.badge}`;
        const strong = document.createElement('strong');
        strong.textContent = asset.title;
        const span = document.createElement('span');
        span.textContent = asset.desc;
        li.appendChild(badge);
        li.appendChild(strong);
        li.appendChild(span);
        contentList.appendChild(li);
      });
    }

    function renderLevel3() {
      const area = IA_TAXONOMY[selectedAreaKey] || IA_TAXONOMY.talent;
      const priority = area.priorities[selectedPriorityIdx] || area.priorities[0];
      if (topicsLabel) {
        topicsLabel.textContent = `Level 3: Specific Subject Clusters (under ${priority.title})`;
      }
      if (!topicsList) return;
      topicsList.innerHTML = '';
      priority.topics.forEach((topic, tIdx) => {
        const card = createDrillCard(topic.title, topic.desc, tIdx === selectedTopicIdx, () => {
          selectedTopicIdx = tIdx;
          renderLevel3();
          renderLevel4();
          if (crumbs[3]) activateCrumb(crumbs[3]);
        });
        topicsList.appendChild(card);
      });
    }

    function renderLevel2() {
      const area = IA_TAXONOMY[selectedAreaKey] || IA_TAXONOMY.talent;
      if (prioritiesLabel) {
        prioritiesLabel.textContent = `Level 2: Strategic Business Priorities (under ${area.name})`;
      }
      if (!prioritiesList) return;
      prioritiesList.innerHTML = '';
      area.priorities.forEach((priority, pIdx) => {
        const card = createDrillCard(priority.title, priority.desc, pIdx === selectedPriorityIdx, () => {
          selectedPriorityIdx = pIdx;
          selectedTopicIdx = 0;
          renderLevel2();
          renderLevel3();
          renderLevel4();
          if (crumbs[2]) activateCrumb(crumbs[2]);
        });
        prioritiesList.appendChild(card);
      });
    }

    function syncAreaHighlight() {
      if (!areasList) return;
      areasList.querySelectorAll('.ia-card[data-ia-area]').forEach((card) => {
        card.classList.toggle('ia-card--active', card.dataset.iaArea === selectedAreaKey);
      });
    }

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
        const active = p.dataset.compareState === targetState;
        p.classList.toggle('is-active', active);
        p.hidden = !active;
      });
    };

    crumbs.forEach((crumb) => {
      crumb.addEventListener('click', () => activateCrumb(crumb));
    });

    // Wire Level 1 Area cards honestly so each card drills into its own domain path
    if (areasList) {
      areasList.querySelectorAll('.ia-card[data-ia-area]').forEach((card) => {
        const areaKey = card.dataset.iaArea;
        card.style.cursor = 'pointer';
        card.setAttribute('role', 'button');
        card.tabIndex = 0;
        const selectArea = () => {
          if (IA_TAXONOMY[areaKey]) {
            selectedAreaKey = areaKey;
            selectedPriorityIdx = 0;
            selectedTopicIdx = 0;
            syncAreaHighlight();
            renderLevel2();
            renderLevel3();
            renderLevel4();
          }
          if (crumbs[1]) activateCrumb(crumbs[1]);
        };
        card.addEventListener('click', selectArea);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            selectArea();
          }
        });
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (crumbs[0]) {
          activateCrumb(crumbs[0]);
          crumbs[0].focus();
        }
      });
    }

    renderLevel2();
    renderLevel3();
    renderLevel4();

    setupAriaTabs({ tablist, tabs: crumbs, panels });
    const initialCrumb = crumbs.find((c) => c.classList.contains('is-active')) || crumbs[0];
    if (initialCrumb) {
      activateCrumb(initialCrumb);
    }
  }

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
          if (e.shiftKey && document.activeElement === first) {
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

      lightboxEl.classList.remove('is-open');
      lightboxEl.hidden = true;
      document.body.classList.remove('rs-lightbox-open');
      if (mediaSlot) mediaSlot.innerHTML = '';

      if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
        lastFocusedEl.focus();
      }
      lastFocusedEl = null;
    }

    openLightbox = function ({ type, src, alt, caption, videoEl }) {
      ensureLightbox();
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
            clone.src = s.src || s.getAttribute('src') || '';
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

      lightboxEl.hidden = false;
      requestAnimationFrame(() => {
        if (lightboxEl) lightboxEl.classList.add('is-open');
      });
      document.body.classList.add('rs-lightbox-open');
      if (closeBtn) closeBtn.focus();
    };

    // Attach click & keyboard zoom to all case study figure images (including .ba-tabs images)
    const zoomableImages = caseStudyRoot.querySelectorAll('figure img, .ba-tabs img');
    zoomableImages.forEach((img) => {
      if (img.dataset.lightboxBound) return;
      img.dataset.lightboxBound = '1';
      img.setAttribute('tabindex', '0');
      img.setAttribute('aria-haspopup', 'dialog');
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
  // Looping Video Accessibility Controls (prefers-reduced-motion, Pause pill & Expand trigger)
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
    const EXPAND_ICON = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="7.5 1.5 10.5 1.5 10.5 4.5"/><polyline points="4.5 10.5 1.5 10.5 1.5 7.5"/><line x1="10.5" y1="1.5" x2="6.8" y2="5.2"/><line x1="1.5" y1="10.5" x2="5.2" y2="6.8"/></svg>';

    loopingVideos.forEach((video) => {
      video.setAttribute('title', 'Click to enlarge video');
      video.setAttribute('tabindex', '0');

      // Wrap video so control pills stay anchored to the video corner (never over figcaption)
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

      const zoomPill = document.createElement('button');
      zoomPill.type = 'button';
      zoomPill.className = 'video-zoom-pill';
      zoomPill.setAttribute('aria-label', 'Expand video in enlarged view');
      zoomPill.innerHTML = `${EXPAND_ICON}<span>Expand</span>`;
      wrap.appendChild(zoomPill);

      const openVideoZoom = () => {
        if (typeof openLightbox !== 'function') return;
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

  // Unify nav icons as crisp 1.8px-stroke SVGs (external arrow-up-right + copy doc + checkmark)
  const navLinks = nav.querySelectorAll(".site-header__link");
  navLinks.forEach((link) => {
    if (link.classList.contains("site-header__link--ext")) {
      const arrowEl = link.querySelector(".site-header__arrow");
      if (arrowEl && !arrowEl.querySelector("svg")) {
        arrowEl.innerHTML =
          '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7"/><path d="M7 7h10v10"/></svg>';
      }
    }

    if (link.classList.contains("site-header__copy-email")) {
      const iconWrap = link.querySelector(".site-header__copy-icon");
      if (iconWrap && !iconWrap.querySelector(".copy-icon-check")) {
        const existingSvg = iconWrap.querySelector("svg");
        if (existingSvg) {
          existingSvg.classList.add("copy-icon-doc");
          existingSvg.setAttribute("stroke-width", "1.8");
        }
        const checkSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        checkSvg.setAttribute("class", "copy-icon-check");
        checkSvg.setAttribute("viewBox", "0 0 24 24");
        checkSvg.setAttribute("fill", "none");
        checkSvg.setAttribute("stroke", "currentColor");
        checkSvg.setAttribute("stroke-width", "1.8");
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
