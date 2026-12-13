/* ==========================================================================
   IA Cascading Drilldown Explorer (pages/member-portal-overhaul.html)
   ========================================================================== */
(function () {
  'use strict';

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

  const iaExplorer = document.querySelector('[data-ia-explorer]');
  if (!iaExplorer) return;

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
    li.className = 'ia-card-item';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = isActive ? 'ia-card ia-card--active' : 'ia-card';
    const head = document.createElement('div');
    head.className = 'ia-card__head';
    const strong = document.createElement('strong');
    strong.textContent = title;
    const chev = document.createElement('span');
    chev.className = 'ia-card__chevron';
    chev.setAttribute('aria-hidden', 'true');
    chev.textContent = '›';
    head.appendChild(strong);
    head.appendChild(chev);
    const span = document.createElement('span');
    span.textContent = desc;
    btn.appendChild(head);
    btn.appendChild(span);
    btn.addEventListener('click', onSelect);
    li.appendChild(btn);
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
        if (crumbs[3]) activateCrumb(crumbs[3], true);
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
        if (crumbs[2]) activateCrumb(crumbs[2], true);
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

  const activateCrumb = (targetCrumb, focusPanel = false) => {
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
    let activePanel = null;
    panels.forEach((p) => {
      const active = p.dataset.compareState === targetState;
      p.classList.toggle('is-active', active);
      p.hidden = !active;
      if (active) activePanel = p;
    });

    if (focusPanel && activePanel) {
      requestAnimationFrame(() => {
        const nextBtn = activePanel.querySelector('button.ia-card');
        if (nextBtn) {
          nextBtn.focus({ preventScroll: true });
        } else {
          activePanel.focus({ preventScroll: true });
        }
      });
    }
  };

  crumbs.forEach((crumb) => {
    crumb.addEventListener('click', () => activateCrumb(crumb, false));
  });

  if (areasList) {
    areasList.querySelectorAll('.ia-card[data-ia-area]').forEach((card) => {
      const areaKey = card.dataset.iaArea;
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
        if (crumbs[1]) activateCrumb(crumbs[1], true);
      };
      card.addEventListener('click', selectArea);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (crumbs[0]) {
        activateCrumb(crumbs[0], false);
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
    activateCrumb(initialCrumb, false);
  }
})();
