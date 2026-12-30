// scripts/rs-chat-widget.js
(() => {
  const HOST_ID = 'rs-chat-widget-root';
  if (document.getElementById(HOST_ID)) return; // avoid double injection

  // 1) Host + Shadow
  const host = document.createElement('div');
  host.id = HOST_ID;
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });

  // 2) UI (Shadow DOM) - minimal, robust, no FAB
  shadow.innerHTML = `
    <style>
      :host {
        all: initial;
        color-scheme: dark;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        --font-sans: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        --font-mono: 'IBM Plex Mono', 'SF Mono', Monaco, Consolas, monospace;
        --accent: #C85A32;
        --accent-hover: var(--obsidian-accent-hover, #B54E28);
        --accent-soft: rgba(200, 90, 50, 0.14);
        --accent-strong: rgba(200, 90, 50, 0.25);
        --text-primary: var(--obsidian-text, #F7F5F2);
        --text-secondary: var(--obsidian-text-muted, #A8A29E);
        --text-on-accent: #FFFFFF;
        --radius-sheet: 12px;
        --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
        --ease-out-strong: cubic-bezier(0.23, 1, 0.32, 1);
        --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
        --dur-press: 100ms;
      }

      .visually-hidden {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }
      
      /* Use site tokens with explicit fallbacks */
      .ui, .ui * {
        font-family: var(--font-sans);
        font-size: 14.5px;
        line-height: 1.55;
        font-weight: 400;
        font-synthesis: none;
        box-sizing: border-box;
      }
      .ui *, .ui *::before, .ui *::after { box-sizing: inherit; }

      /* Drawer: Stuck to right edge (Antigravity-style side pane) */
      .panel {
        color-scheme: dark;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        position: fixed;
        top: 0;
        right: 0;
        bottom: 0;
        left: auto;
        width: min(460px, 100vw);
        height: 100vh;
        height: 100dvh;
        max-height: 100dvh;
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        background: var(--obsidian-glass, rgba(18, 15, 13, 0.88));
        backdrop-filter: blur(24px) saturate(160%);
        -webkit-backdrop-filter: blur(24px) saturate(160%);
        color: #F7F5F2;
        border: none;
        border-left: 1px solid rgba(255, 255, 255, 0.14);
        box-shadow:
          -24px 0 64px -8px rgba(24, 18, 14, 0.52),
          -6px 0 20px rgba(24, 18, 14, 0.28),
          -1px 0 0 rgba(255, 255, 255, 0.12),
          inset 1px 0 0 rgba(255, 255, 255, 0.08);
        border-radius: 0;
        visibility: hidden;
        opacity: 0;
        pointer-events: none;
        transform: translateX(100%);
        transform-origin: right center;
        transition:
          transform 280ms var(--ease-drawer),
          opacity 240ms var(--ease-out-strong),
          visibility 0s linear 280ms;
        z-index: 2147482999;
        overflow: hidden;
      }
      .panel::before {
        content: "";
        position: absolute;
        top: 0;
        bottom: 0;
        left: 0;
        width: 1px;
        background: linear-gradient(180deg, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0.08) 50%, rgba(255, 255, 255, 0.16) 100%);
        pointer-events: none;
        z-index: 4;
      }
      .panel.open {
        visibility: visible;
        opacity: 1;
        pointer-events: auto;
        transform: translateX(0);
        transition:
          transform 380ms var(--ease-drawer),
          opacity 260ms var(--ease-out),
          visibility 0s linear 0s;
      }
      .sheet-handle {
        display: none;
      }
      @media (max-width: 768px) {
        .panel {
          top: auto;
          left: 0;
          right: 0;
          bottom: 0;
          width: 100%;
          height: min(85dvh, 720px);
          max-height: 85dvh;
          border-left: none;
          border-top: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: var(--radius-sheet, 12px) var(--radius-sheet, 12px) 0 0;
          transform: translateY(100%);
          transform-origin: bottom center;
        }
        .panel.open {
          transform: translateY(0);
        }
        .panel.is-dragging {
          transition: none !important;
        }
        .sheet-handle {
          display: flex;
          justify-content: center;
          padding: 9px 0 3px;
          touch-action: none;
          cursor: grab;
          flex-shrink: 0;
        }
        .sheet-handle span {
          width: 36px;
          height: 4px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.28);
        }
        .hdr-close-kbd {
          display: none;
        }
        .text {
          font-size: 16px !important;
        }
      }
      @media (pointer: coarse) {
        .text {
          font-size: 16px !important;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .panel,
        .panel.open {
          transform: none !important;
          transition: opacity 160ms var(--ease-out-strong), visibility 0s linear 0s !important;
        }
        .panel-backdrop,
        .panel-backdrop.open {
          transition: opacity 160ms var(--ease-out-strong), visibility 0s linear 0s !important;
        }
        .pill,
        .pills.show .pill {
          transform: none !important;
          transition-delay: 0ms !important;
        }
        .msg,
        .loading-dots span,
        .cursor,
        .text.shake {
          animation: none !important;
        }
      }
      .chat-body {
        position: relative;
        z-index: 3;
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
        overflow: hidden;
      }

      .hdr {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 13px 18px 11px;
        background: rgba(255, 255, 255, 0.02);
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        color: #F7F5F2;
        flex-shrink: 0;
      }
      .hdr-title-group {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        flex: 1 1 auto;
      }
      .hdr-title-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .hdr-title {
        margin: 0;
        font-weight: 600;
        font-size: 13.5px;
        letter-spacing: -0.01em;
        color: #F7F5F2;
      }
      .hdr-sub {
        margin: 0;
        font-family: var(--font-sans);
        font-size: 12px;
        line-height: 1.35;
        color: #A8A29E;
        letter-spacing: 0;
        text-transform: none;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .hdr-actions {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }
      .hdr-close {
        position: relative;
        height: 28px;
        padding: 0 9px;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 2px;
        background: #1A1614;
        color: #A8A29E;
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.05em;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
        transition:
          background-color 160ms var(--ease-out-strong),
          border-color 160ms var(--ease-out-strong),
          color 160ms var(--ease-out-strong),
          box-shadow 160ms var(--ease-out-strong),
          transform var(--dur-press, 100ms) var(--ease-out-strong);
      }
      .hdr-close::after {
        content: "";
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        min-width: 40px;
        min-height: 40px;
      }
      @media (pointer: coarse), (max-width: 768px) {
        .hdr-close::after {
          min-width: 44px;
          min-height: 44px;
        }
      }
      @media (hover: hover) and (pointer: fine) {
        .hdr-close:hover {
          background: rgba(200, 90, 50, 0.2);
          border-color: rgba(200, 90, 50, 0.5);
          color: #F7F5F2;
        }
      }
      .hdr-close:active {
        transform: scale(0.96);
      }
      .hdr-close:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
        box-shadow: 0 0 0 4px rgba(200, 90, 50, 0.3);
      }

      /* Messages */
      .msgs {
        list-style: none;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 16px 18px 14px;
        background: transparent;
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
      }
      @keyframes rs-msg-in {
        from {
          opacity: 0;
          transform: translateY(6px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
      .msg {
        margin: 0;
        display: inline-block;
        max-width: 94%;
        word-break: break-word;
        overflow-wrap: anywhere;
        padding: 11px 14px;
        border-radius: 3px;
        font-size: 14px;
        line-height: 1.56;
        animation: rs-msg-in 180ms cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      .msg.no-anim {
        animation: none;
      }
      .msg.user {
        white-space: pre-wrap;
        align-self: flex-end;
        background: #24201C;
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: #F7F5F2;
        border-bottom-right-radius: 2px;
        font-weight: 500;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      }
      .msg.bot {
        align-self: flex-start;
        width: 100%;
        max-width: 100%;
        background: transparent;
        border: none;
        border-radius: 0;
        padding: 2px 0;
        color: #F7F5F2;
        position: relative;
        line-height: 1.6;
        box-shadow: none;
      }
      .msg.bot strong {
        color: #F7F5F2;
        font-weight: 700;
      }
      .msg.bot a {
        color: #E07844;
        text-decoration: underline;
        text-decoration-color: rgba(224, 120, 68, 0.78);
        text-underline-offset: 2px;
        font-weight: 600;
        transition: color 150ms ease, text-decoration-color 150ms ease;
      }
      .msg.bot a:hover {
        color: #F09A80;
        text-decoration-color: #E07844;
      }
      .chat-action-bar,
      .hire-card,
      .chat-sources {
        animation: rs-msg-in 160ms cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      .chat-action-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 10px;
        padding-top: 8px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        font-family: var(--font-mono);
        font-size: 12px;
        color: #A8A29E;
      }
      .chat-copy-btn {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 8px;
        border-radius: 4px;
        background: #141110;
        border: 1px solid rgba(255, 255, 255, 0.12);
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 600;
        color: #A8A29E;
        cursor: pointer;
        transition:
          background-color 140ms var(--ease-out-strong),
          border-color 140ms var(--ease-out-strong),
          color 140ms var(--ease-out-strong),
          transform var(--dur-press, 100ms) var(--ease-out-strong);
      }
      .chat-copy-btn::after {
        content: "";
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        min-width: 40px;
        min-height: 40px;
      }
      @media (pointer: coarse), (max-width: 768px) {
        .chat-copy-btn::after {
          min-width: 44px;
          min-height: 44px;
        }
      }
      @media (hover: hover) and (pointer: fine) {
        .chat-copy-btn:hover {
          background: var(--accent-btn-fill, #AC4925);
          color: #FFFFFF;
          border-color: var(--accent-btn-fill, #AC4925);
        }
      }
      .chat-copy-btn:active {
        transform: scale(0.96);
      }
      .chat-copy-btn.is-copied {
        background: var(--green, #166534);
        color: #FFFFFF;
        border-color: var(--green, #166534);
      }
      .chat-telemetry-tag {
        font-size: 12px;
        color: #A8A29E;
        letter-spacing: 0.05em;
        text-transform: uppercase;
      }
      .chat-kpi-badge {
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        color: #F7F5F2;
      }
      .msg p { margin: 0; text-wrap: pretty; }
      .msg p + p { margin-top: 0.55em; }
      .msg h2,
      .msg h3,
      .msg h4 {
        margin: 0.75em 0 0.35em;
        font-family: var(--font-sans);
        font-weight: 600;
        color: #F7F5F2;
        letter-spacing: -0.01em;
        line-height: 1.3;
      }
      .msg h2:first-child,
      .msg h3:first-child,
      .msg h4:first-child { margin-top: 0; }
      .msg h2 { font-size: 1.04em; }
      .msg h3 { font-size: 0.98em; }
      .msg h4 { font-size: 0.94em; color: #D6D3D1; }
      .msg ul,
      .msg ol { margin: 0.4em 0 0; padding-left: 1.35em; }
      .msg ol { list-style-type: decimal; }
      .msg li { margin-bottom: 0.35em; text-wrap: pretty; }
      .msg li:last-child { margin-bottom: 0; }
      .msg code {
        font-family: var(--font-mono);
        font-size: 0.87em;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.10);
        border-radius: 3px;
        padding: 1px 5px;
        color: #F7F5F2;
      }
      .msg pre {
        margin: 0.55em 0;
        padding: 10px 12px;
        background: #141110;
        border: 1px solid rgba(255, 255, 255, 0.10);
        border-radius: 4px;
        overflow-x: auto;
        font-family: var(--font-mono);
        font-size: 12px;
        line-height: 1.5;
        color: #E7E5E4;
      }
      .msg pre code {
        background: none;
        border: none;
        padding: 0;
        font-size: inherit;
      }
      .msg blockquote {
        margin: 0.5em 0;
        padding: 4px 0 4px 12px;
        border-left: 2px solid var(--accent, #C85A32);
        color: #D6D3D1;
      }
      .msg-stream-footer {
        display: flex;
        justify-content: flex-end;
        margin-top: 8px;
      }
      .msg-stream-body.is-streaming > :last-child::after {
        content: "";
        display: inline-block;
        width: 2px;
        height: 1em;
        margin-left: 3px;
        vertical-align: -0.14em;
        background: var(--accent, #C85A32);
        animation: rs-caret-blink 0.9s steps(1) infinite;
      }
      @keyframes rs-caret-blink {
        0%, 50% { opacity: 1; }
        51%, 100% { opacity: 0; }
      }

      .msg.bot[data-seeded="true"] {
        background: #1A1614;
        border: 1px solid rgba(255, 255, 255, 0.10);
        border-left: 3px solid var(--accent, #C85A32);
        border-radius: 3px;
        border-bottom-left-radius: 2px;
        padding: 14px 16px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.06);
      }
      .seed-eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #E07844;
        margin-bottom: 6px;
      }
      .seed-badges {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 10px;
      }
      .seed-badge {
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.04em;
        padding: 3px 8px;
        border-radius: 4px;
        background: rgba(255, 255, 255, 0.05);
        color: #A8A29E;
        border: 1px solid rgba(255, 255, 255, 0.10);
      }

      /* Pills - Quick-Chips */
      .pills {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 9px 18px 8px;
        flex: 0 0 auto;
        background: rgba(18, 15, 13, 0.55);
        border-top: 1px solid rgba(255, 255, 255, 0.08);
      }
      .pill {
        font-family: var(--font-sans);
        font-size: 12px;
        font-weight: 500;
        color: #A8A29E;
        background: #1C1916;
        border: 1px solid rgba(255, 255, 255, 0.11);
        border-radius: 2px;
        padding: 5px 10px;
        cursor: pointer;
        white-space: normal;
        text-align: left;
        line-height: 1.35;
        max-width: 100%;
        opacity: 0;
        transform: translateY(8px) scale(0.98);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
        transition:
          opacity 220ms var(--ease-out),
          transform 220ms var(--ease-out),
          background-color 140ms var(--ease-out-strong),
          color 140ms var(--ease-out-strong),
          border-color 140ms var(--ease-out-strong);
      }
      .pill::before {
        content: "❯ ";
        font-family: var(--font-mono);
        font-size: 12px;
        color: var(--accent, #C85A32);
        opacity: 0.85;
      }
      .pills.show .pill {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
      .pills.show .pill:nth-child(1) { transition-delay: 40ms; }
      .pills.show .pill:nth-child(2) { transition-delay: 85ms; }
      .pills.show .pill:nth-child(3) { transition-delay: 130ms; }
      .pills.show .pill:nth-child(4) { transition-delay: 175ms; }
      @media (hover: hover) and (pointer: fine) {
        .pill:hover {
          background: rgba(200, 90, 50, 0.18);
          border-color: rgba(200, 90, 50, 0.45);
          color: #F7F5F2;
          transform: translateY(-1px);
          transition-duration: 140ms;
          transition-timing-function: var(--ease-out-strong);
          transition-delay: 0ms !important;
        }
      }
      .pill:focus-visible {
        background: rgba(200, 90, 50, 0.18);
        border-color: rgba(200, 90, 50, 0.45);
        color: #F7F5F2;
        transform: translateY(-1px);
        transition-duration: 140ms;
        transition-timing-function: var(--ease-out-strong);
        transition-delay: 0ms !important;
      }
      .pill:active {
        transform: scale(0.97);
        transition-duration: var(--dur-press, 100ms);
        transition-timing-function: var(--ease-out-strong);
        transition-delay: 0ms !important;
      }

      /* Input & Send */
      .inp {
        display: flex;
        align-items: flex-end;
        gap: 0;
        padding: 10px 16px 14px;
        background: rgba(18, 15, 13, 0.65);
        box-sizing: border-box;
        position: relative;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
      }
      .inp-prompt {
        position: absolute;
        left: 28px;
        top: 21px;
        font-family: var(--font-mono);
        font-size: 13px;
        font-weight: 700;
        color: var(--accent, #C85A32);
        pointer-events: none;
        z-index: 2;
      }
      .text {
        flex: 1;
        font: inherit;
        font-size: 13.5px;
        line-height: 1.45;
        background: rgba(28, 24, 21, 0.85);
        border: 1px solid rgba(255, 255, 255, 0.45);
        color: #F7F5F2;
        border-radius: 2px;
        white-space: pre-wrap;
        word-break: break-word;
        overflow-y: auto;
        resize: none;
        padding: 10px 3.25rem 10px 2.1rem;
        min-height: 42px;
        max-height: 150px;
        box-sizing: border-box;
        -webkit-appearance: none;
        box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.4);
        transition: border-color 180ms ease, box-shadow 180ms ease, background 180ms ease;
      }
      .text:focus {
        outline: none;
        border-color: var(--accent);
        background: var(--obsidian-elevated, #201B18);
      }
      .text:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 1px;
      }
      .text.shake {
        animation: shake 0.4s ease;
      }
      @keyframes shake {
        0%, 100% { transform: translateX(0); }
        20% { transform: translateX(-8px); }
        40% { transform: translateX(8px); }
        60% { transform: translateX(-6px); }
        80% { transform: translateX(6px); }
      }
      .text::placeholder {
        color: #A8A29E;
        font-weight: 400;
        opacity: 1;
      }
      .send:focus-visible,
      .chat-copy-btn:focus-visible,
      .stop-btn:focus-visible {
        outline: 2px solid var(--accent, #C85A32);
        outline-offset: 2px;
      }
      .send {
        position: absolute;
        right: 22px;
        bottom: 20px;
        border-radius: 2px;
        width: 30px;
        height: 30px;
        background: var(--accent-btn-fill, #AC4925);
        color: #FFFFFF;
        border: none;
        font-size: 1rem;
        cursor: pointer;
        display: grid;
        place-items: center;
        flex-shrink: 0;
        box-sizing: border-box;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28);
        transition:
          transform 120ms var(--ease-out-strong),
          background-color 140ms var(--ease-out-strong),
          opacity 140ms var(--ease-out-strong);
      }
      .send::after {
        content: "";
        position: absolute;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
        min-width: 40px;
        min-height: 40px;
      }
      @media (pointer: coarse), (max-width: 768px) {
        .send::after {
          min-width: 44px;
          min-height: 44px;
        }
      }
      @media (hover: hover) and (pointer: fine) {
        .send:hover {
          background: var(--accent-hover, #B54E28);
        }
      }
      .send:active {
        transform: scale(0.96);
        transition-duration: var(--dur-press, 100ms);
      }
      .send:disabled {
        opacity: 0.35;
        cursor: not-allowed;
      }

      /* Backdrop */
      .panel-backdrop {
        position: fixed;
        inset: 0;
        z-index: 2147482998;
        background: rgba(12, 10, 9, 0.65);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        transition: opacity 260ms var(--ease-drawer), visibility 0s linear 260ms;
      }
      @media (min-width: 1100px) {
        .panel-backdrop {
          background: rgba(24, 20, 18, 0.26);
          backdrop-filter: blur(4px);
          -webkit-backdrop-filter: blur(4px);
        }
      }
      .panel-backdrop.open {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
        transition: opacity 300ms var(--ease-drawer), visibility 0s linear 0s;
      }

      /* Hire Intent CTA Card */
      .hire-card {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 6px;
        margin: 12px 0 4px;
        padding: 14px;
        background: #1C1916;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 4px;
        position: relative;
        overflow: hidden;
      }
      .hire-card-title {
        font-weight: 600;
        font-size: 14px;
        color: #F7F5F2;
      }
      .hire-card-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 6px;
      }
      .hire-card-actions a {
        display: inline-flex;
        align-items: center;
        padding: 6px 13px;
        border-radius: 2px;
        font-size: 12.5px;
        font-weight: 600;
        text-decoration: none;
        transition:
          background-color 160ms var(--ease-out-strong),
          border-color 160ms var(--ease-out-strong),
          transform 140ms var(--ease-out-strong),
          opacity 140ms var(--ease-out-strong);
      }
      .hire-card-actions a:first-child {
        background: var(--accent-btn-fill, #AC4925);
        color: #ffffff;
      }
      @media (hover: hover) and (pointer: fine) {
        .hire-card-actions a:first-child:hover {
          opacity: 0.92;
          transform: translateY(-1px);
        }
      }
      .hire-card-actions a:last-child {
        background: rgba(255, 255, 255, 0.06);
        color: #F7F5F2;
        border: 1px solid rgba(255, 255, 255, 0.14);
      }
      @media (hover: hover) and (pointer: fine) {
        .hire-card-actions a:last-child:hover {
          background: rgba(255, 255, 255, 0.11);
          border-color: rgba(255, 255, 255, 0.24);
          transform: translateY(-1px);
        }
      }
      .hire-card-actions a:active {
        transform: scale(0.97);
        transition-duration: var(--dur-press, 100ms);
      }

      /* Sources footnote */
      .chat-sources {
        margin-top: 10px;
        padding-top: 8px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
      }
      .chat-sources-label {
        font-family: var(--font-mono);
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: #A8A29E;
        font-weight: 600;
        margin-bottom: 4px;
      }
      .chat-sources-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .chat-sources-list li {
        margin: 0;
      }
      .chat-sources-list a {
        display: inline-flex;
        align-items: center;
        font-size: 12px;
        font-weight: 500;
        padding: 2px 8px;
        border-radius: 5px;
        background: rgba(200, 90, 50, 0.15);
        color: #E07844;
        border: 1px solid rgba(200, 90, 50, 0.3);
        text-decoration: none;
        transition:
          background-color 150ms var(--ease-out-strong),
          border-color 150ms var(--ease-out-strong),
          color 150ms var(--ease-out-strong),
          transform 120ms var(--ease-out-strong);
      }
      @media (hover: hover) and (pointer: fine) {
        .chat-sources-list a:hover {
          background: var(--accent-btn-fill, #AC4925);
          border-color: var(--accent-btn-fill, #AC4925);
          color: #FFFFFF;
          transform: translateY(-1px);
        }
      }
      .chat-sources-list a:active {
        transform: scale(0.97);
        transition-duration: var(--dur-press, 100ms);
      }

      /* Dynamic loading state (loading-text + loading-dots + stop-btn) */
      .loading-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .loading-left {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      .loading-text {
        color: #A8A29E;
        font-size: 13px;
        font-weight: 500;
      }
      .loading-dots {
        display: inline-flex;
        align-items: center;
        gap: 3px;
      }
      .loading-dots span {
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background: var(--accent);
        animation: rs-dot-bounce 1.2s infinite ease-in-out both;
      }
      .loading-dots span:nth-child(1) { animation-delay: -0.24s; }
      .loading-dots span:nth-child(2) { animation-delay: -0.12s; }
      .loading-dots span:nth-child(3) { animation-delay: 0s; }
      @keyframes rs-dot-bounce {
        0%, 80%, 100% { transform: scale(0.55); opacity: 0.4; }
        40% { transform: scale(1); opacity: 1; }
      }
      .stop-btn {
        font-family: var(--font-mono);
        font-size: 12px;
        font-weight: 600;
        padding: 3px 9px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #A8A29E;
        cursor: pointer;
        transition:
          background-color 150ms var(--ease-out-strong),
          border-color 150ms var(--ease-out-strong),
          color 150ms var(--ease-out-strong),
          transform var(--dur-press, 100ms) var(--ease-out-strong);
      }
      .stop-btn:hover {
        background: rgba(200, 60, 40, 0.15);
        border-color: rgba(200, 60, 40, 0.35);
        color: #F07A64;
      }
      .stop-btn:active {
        transform: scale(0.96);
      }

      /* Unified crisp 2px streaming caret */
      .cursor {
        display: inline-block;
        width: 2px;
        height: 1.05em;
        border-radius: 1px;
        background-color: var(--accent);
        vertical-align: text-bottom;
        margin-left: 3px;
        animation: blink 1s step-end infinite;
      }
      .cursor.is-streaming {
        animation: none;
        opacity: 1;
      }
      @keyframes blink {
        0%, 100% { opacity: 1; }
        50% { opacity: 0; }
      }
    </style>

    <div class="ui">
      <div class="panel" role="dialog" aria-labelledby="rs-chat-title" aria-describedby="rs-chat-desc" tabindex="-1">
        <div class="chat-body">
          <div class="sheet-handle" id="sheetHandle" aria-hidden="true"><span></span></div>
          <div id="rs-chat-live" class="visually-hidden" role="status" aria-live="polite" aria-atomic="true"></div>
          <div class="hdr">
            <div class="hdr-title-group">
              <div class="hdr-title-row">
                <h2 id="rs-chat-title" class="hdr-title">Ryan Schmidt · Portfolio Assistant</h2>
              </div>
              <p class="hdr-sub">Ask questions about case studies, design process, or role fit</p>
              <p id="rs-chat-desc" class="visually-hidden">
                Ask questions about Ryan's case studies, design work, or fit for a role.
              </p>
            </div>
            <div class="hdr-actions">
              <button class="hdr-close" id="hdrClose" aria-label="Close chat" type="button"><span class="hdr-close-kbd">Esc </span>✕</button>
            </div>
          </div>

          <div class="msgs" id="msgs" role="log" aria-live="off" aria-label="Chat conversation"></div>
        </div>

        <div class="pills" id="pills"></div>

        <div class="inp">
          <span class="inp-prompt" aria-hidden="true">❯</span>
          <label for="input" class="visually-hidden">Ask Ryan's portfolio assistant</label>
          <span id="rs-chat-hint" class="visually-hidden">Press Enter to send, Shift+Enter for a new line, Esc to dismiss</span>
          <textarea rows="1" class="text" id="input" placeholder="Paste a job description or ask about Ryan's work..." aria-describedby="rs-chat-hint" autocomplete="off"></textarea>
          <button class="send" id="send" type="button" aria-label="Send message">→</button>
        </div>
      </div>

      <div class="panel-backdrop"></div>
    </div>
  `;

  

  // 3) Refs + Open/Close
  const $        = (s) => shadow.querySelector(s);
  const panel    = $('.panel');
  const backdrop = $('.panel-backdrop');
  const msgsEl   = $('#msgs');
  const liveEl   = $('#rs-chat-live');
  const inputEl  = $('#input');
  const sendBtn  = $('#send');
  let liveAnnounceTimer = null;

  function announceChat(msg) {
    if (!liveEl) return;
    if (liveAnnounceTimer) clearTimeout(liveAnnounceTimer);
    liveEl.textContent = '';
    liveAnnounceTimer = setTimeout(() => {
      if (liveEl) liveEl.textContent = String(msg || '');
    }, 30);
  }

  // Defensive guards for critical DOM refs
  if (!panel || !backdrop || !msgsEl || !inputEl || !sendBtn) {
    console.error('Portfolio Chat: Critical DOM refs missing. Widget will not initialize.');
    return;
  }

  // Small helper: escape HTML when interpolating untrusted strings
  function escapeHtml(value = '') {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function createPillButton(text) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pill';
    btn.dataset.prompt = String(text || '');
    btn.textContent = String(text || '');
    return btn;
  }

  function setPillsFromArray(pills) {
    const pillsContainer = $('#pills');
    if (!pillsContainer) return;
    pillsContainer.innerHTML = '';
    (Array.isArray(pills) ? pills : []).forEach(p => pillsContainer.appendChild(createPillButton(p)));
  }

  function resolveAnswerStyle(text, history) {
    const t = String(text || '').toLowerCase();
    if (/\b(tell me more|go deeper|more detail|explain more|elaborate|expand on|walk me through)\b/.test(t)) {
      return 'detailed';
    }
    const userMsgs = (history || []).filter(m => m.role === 'user');
    if (userMsgs.length >= 2) {
      const prev = userMsgs[userMsgs.length - 2]?.content?.toLowerCase() || '';
      if (/\b(this case|that project|follow up|follow-up)\b/.test(t)) return 'detailed';
      if (t.length < 100 && /\b(more|why|how|what about)\b/.test(t) && prev.length > 20) return 'detailed';
    }
    return 'concise';
  }

  function scrollToBottom(smooth = true) {
    if (!msgsEl) return;
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (smooth && !prefersReduced) {
      msgsEl.scrollTo({
        top: msgsEl.scrollHeight,
        behavior: 'smooth'
      });
    } else {
      msgsEl.scrollTop = msgsEl.scrollHeight;
    }
  }


  // clearChat removed - unused

  // --- Seeded intro message (hide on type/submit, reappear on hard refresh) ---

// 1) Put your message here
const SEED_TEXT =
'Ask about Ryan’s case studies, how he works with engineering, or paste a job description to check role fit.';

// 2) Storage flag and reload detection
const SEED_KEY = 'ai.hasAsked';
const navEntry = performance.getEntriesByType?.('navigation')?.[0];
const IS_RELOAD = navEntry
? navEntry.type === 'reload'
: (performance.navigation && performance.navigation.type === 1);

// 3) Seed helpers
let seedNode = null;

function seedIntro() {
  if (!msgsEl || seedNode) return;
  seedNode = document.createElement('div');
  seedNode.className = 'msg bot';
  seedNode.dataset.seeded = 'true';
  seedNode.innerHTML = `
    <div class="seed-eyebrow">Portfolio Q&amp;A</div>
    <p>${escapeHtml(SEED_TEXT)}</p>
  `;
  msgsEl.appendChild(seedNode);
  scrollToBottom(false);
}

function hideSeedAndRemember() {
if (seedNode && seedNode.isConnected) seedNode.remove();
seedNode = null;
// Keep hidden across navigation; we ignore this on hard refresh.
try { localStorage.setItem(SEED_KEY, '1'); } catch {}
}

// 4) Show the seed now (unless user has already interacted and this isn’t a hard refresh)
const savedHist = (() => { try { return JSON.parse(sessionStorage.getItem('rs_chat_history') || '[]'); } catch { return []; } })();

if (savedHist.length > 0) {
  // If we have history, don't show seed, just hide and remember
  hideSeedAndRemember();
} else if (IS_RELOAD) {
  // On a true reload with no history, show the seed again
  seedIntro();
} else {
  const hasAsked = (() => { try { return localStorage.getItem(SEED_KEY) === '1'; } catch { return false; } })();
  if (!hasAsked) seedIntro();
}

// We’ll also hide on send() below (belt-and-suspenders)

  let lastFocusedEl = null;
  let idleResetTimer = null;
  let inertSiblings = [];

  function applyPageInert(enable) {
    if (enable) {
      if (inertSiblings.length) return;
      inertSiblings = Array.from(document.body.children).filter(
        (el) => el !== host && !el.inert
      );
      inertSiblings.forEach((el) => { el.inert = true; });
    } else if (inertSiblings.length) {
      inertSiblings.forEach((el) => { el.inert = false; });
      inertSiblings = [];
    }
  }

  function syncPanelModalState() {
    panel.setAttribute('aria-modal', 'true');
    applyPageInert(panel.classList.contains('open'));
  }

  function startIdleResetTimer() {
    if (idleResetTimer) return;
    idleResetTimer = setInterval(() => {
      if (!idlePillsReset && Date.now() - lastInteraction > 300000) {
        idlePillsReset = true;
        setPagePills();
      }
    }, 30000);
  }

  function stopIdleResetTimer() {
    if (idleResetTimer) {
      clearInterval(idleResetTimer);
      idleResetTimer = null;
    }
  }

  syncPanelModalState();
  window.addEventListener('resize', syncPanelModalState, { passive: true });

  function getActiveMiniInput() {
    return document.getElementById('ai-mini-input') || document.getElementById('home-omnibar-input');
  }

  function openPanel(source = 'omnibar'){
    startIdleResetTimer();
    if (panel.classList.contains('open')) {
      syncPanelModalState();
      requestAnimationFrame(() => (inputEl || panel)?.focus?.({ preventScroll: true }));
      return;
    }
    lastFocusedEl = document.activeElement;

    // Sync typed text from mini input
    const miniInput = getActiveMiniInput();
    if (miniInput && miniInput.value) {
      inputEl.value = miniInput.value;
    }

    // Smoothly hide the bottom floating CLI dock via CSS (body.rs-chat-drawer-open)
    document.body.classList.add('rs-chat-drawer-open');

    panel.classList.add('open');
    backdrop.classList.add('open');
    syncPanelModalState();
    window.rsTrack?.('cli_open', { source });

    const pillsContainer = $('#pills');
    if (pillsContainer && pillsContainer.classList.contains('show')) {
      pillsContainer.classList.remove('show');
      void pillsContainer.offsetWidth;
      requestAnimationFrame(() => pillsContainer.classList.add('show'));
    }

    requestAnimationFrame(() => (inputEl || panel)?.focus?.({ preventScroll: true }));
  }

  function closePanel(){
    stopIdleResetTimer();
    if (!panel.classList.contains('open')) return;
    // Sync typed text back to mini input
    const miniInput = getActiveMiniInput();
    if (miniInput) {
      miniInput.value = inputEl.value;
    }

    panel.classList.remove('is-dragging');
    panel.style.transform = '';
    panel.classList.remove('open');
    backdrop.classList.remove('open');
    applyPageInert(false);
    document.body.classList.remove('rs-chat-drawer-open');

    try { lastFocusedEl?.focus?.(); } catch {}
    lastFocusedEl = null;
  }

  // Mobile bottom-sheet pointer-captured drag-to-dismiss (C30)
  (function setupSheetDrag() {
    const handle = $('#sheetHandle');
    const hdrEl = $('.hdr');
    const targets = [handle, hdrEl].filter(Boolean);
    if (!targets.length) return;

    let dragging = false;
    let pointerId = null;
    let startY = 0;
    let startTime = 0;
    let lastDy = 0;

    const isMobileSheet = () => window.matchMedia('(max-width: 768px)').matches;

    const onDown = (e) => {
      if (!isMobileSheet() || !panel.classList.contains('open')) return;
      if (e.target.closest('button, a, input, textarea')) return;
      if (e.button && e.button !== 0) return;
      dragging = true;
      pointerId = e.pointerId;
      startY = e.clientY;
      startTime = performance.now();
      lastDy = 0;
      panel.classList.add('is-dragging');
      try { e.currentTarget.setPointerCapture(pointerId); } catch {}
    };

    const onMove = (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      const rawDy = e.clientY - startY;
      lastDy = rawDy < 0 ? rawDy * 0.18 : rawDy;
      panel.style.transform = `translateY(${Math.round(lastDy)}px)`;
    };

    const onEnd = (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      dragging = false;
      try { e.currentTarget.releasePointerCapture(pointerId); } catch {}
      panel.classList.remove('is-dragging');
      const dt = Math.max(1, performance.now() - startTime);
      const velocity = lastDy / dt;
      panel.style.transform = '';
      if (lastDy > 96 || velocity > 0.45) {
        closePanel();
      }
      pointerId = null;
      lastDy = 0;
    };

    targets.forEach((el) => {
      el.addEventListener('pointerdown', onDown);
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onEnd);
      el.addEventListener('pointercancel', onEnd);
    });
  })();
  
  function wireExternalTrigger() {
    function handleOmnibarCommand(val) {
      if (!val) return false;
      const lower = val.trim().toLowerCase();
      const cmdSlug = lower.replace(/^\//, '');
      if (lower === '/work' || lower === 'work') {
        window.rsTrack?.('cli_command', { source: cmdSlug, label: val });
        const workEl = document.getElementById('work');
        if (workEl && document.body.classList.contains('is-home')) {
          const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          workEl.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth' });
        } else {
          window.location.href = '/#work';
        }
        return true;
      }
      if (lower === '/about' || lower === 'about') {
        window.rsTrack?.('cli_command', { source: cmdSlug, label: val });
        window.location.href = '/pages/about';
        return true;
      }
      if (lower === '/linkedin' || lower === 'linkedin') {
        window.rsTrack?.('cli_command', { source: cmdSlug, label: val });
        window.rsTrack?.('linkedin_click', { source: 'cli_command', label: val });
        window.open('https://www.linkedin.com/in/ryan-f-schmidt/', '_blank', 'noopener');
        return true;
      }
      if (lower === '/resume' || lower === 'resume') {
        window.rsTrack?.('cli_command', { source: cmdSlug, label: val });
        window.rsTrack?.('resume_click', { source: 'cli_command', label: val });
        window.open('/assets/ryan-schmidt-resume.pdf', '_blank', 'noopener');
        return true;
      }
      if (lower === '/email' || lower === 'email' || lower === '/contact' || lower === 'contact') {
        window.rsTrack?.('cli_command', { source: cmdSlug, label: val });
        window.rsTrack?.('copy_email', { source: 'cli_command', label: val });
        window.location.href = 'mailto:ryanschmidt1989@gmail.com';
        return true;
      }
      return false;
    }

    const inputs = [
      document.getElementById('ai-mini-input'),
      document.getElementById('home-omnibar-input')
    ].filter(Boolean);

    (function initOmnibarPlaceholders() {
      if (!inputs.length) return;
      const path = (window.location.pathname || '/').replace(/\/index\.html$/, '/').replace(/\.html$/, '');
      const subpageMap = {
        '/pages/dashboard': {
          rest: 'Ask about Dashboards…',
          focus: 'Ask why I chose grids before an AI chatbox…'
        },
        '/pages/inventory': {
          rest: 'Ask about Inventory…',
          focus: 'Ask how I cut dock check-in from 4m to 28s…'
        },
        '/pages/member-portal-overhaul': {
          rest: 'Ask about i4cp…',
          focus: 'Ask how I paired Ahri with keyword search…'
        },
        '/pages/ai-coding-portfolio': {
          rest: 'Ask how I built this…',
          focus: 'Ask about CSS tokens, RAG, or 74 tests…'
        },
        '/pages/about': {
          rest: 'Ask about Ryan…',
          focus: 'Ask how I work with PMs, devs, or my path…'
        }
      };
      const sub = subpageMap[path] || {
        rest: 'Ask AI…',
        focus: 'Ask about my process, role fit, or me…'
      };
      inputs.forEach((input) => {
        input.classList.remove('has-typewriter');
        if (input.id === 'ai-mini-input') {
          input.placeholder = sub.rest;
          input.addEventListener('focus', () => {
            input.placeholder = sub.focus;
          });
          input.addEventListener('blur', () => {
            input.placeholder = sub.rest;
          });
        } else {
          input.placeholder = 'Ask about my process, role fit, or me…';
        }
      });
    })();

    inputs.forEach(input => {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const val = input.value.trim();
          if (val) {
            input.value = '';
            if (handleOmnibarCommand(val)) return;
            openPanel('omnibar');
            send(val, 'omnibar');
          } else {
            openPanel('omnibar');
          }
        }
      });
    });

    const forms = [
      document.getElementById('subpage-omnibar-form'),
      document.getElementById('home-omnibar-form')
    ].filter(Boolean);

    forms.forEach(form => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const activeInput = form.querySelector('input[type="search"], input[type="text"]');
        const val = activeInput ? activeInput.value.trim() : '';
        if (val) {
          if (activeInput) activeInput.value = '';
          if (handleOmnibarCommand(val)) return;
          openPanel('omnibar');
          send(val, 'omnibar');
        } else {
          openPanel('omnibar');
        }
      });
    });

    const sendBtns = [
      document.getElementById('ai-mini-send'),
      document.getElementById('home-omnibar-send')
    ].filter(Boolean);

    sendBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const activeInput = getActiveMiniInput();
        const val = activeInput ? activeInput.value.trim() : '';
        if (val) {
          if (activeInput) activeInput.value = '';
          if (handleOmnibarCommand(val)) return;
          openPanel('omnibar');
          send(val, 'omnibar');
        } else {
          openPanel('omnibar');
        }
      });
    });

    document.querySelectorAll('.omnibar-mobile-launcher').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openPanel('omnibar_mobile');
      });
    });

    const dockContainer = document.querySelector('.home-omnibar-section, .subpage-omnibar-dock');
    const dockShell = dockContainer ? dockContainer.querySelector('.home-omnibar-shell, .subpage-omnibar-shell') : null;
    if (dockContainer && dockShell && !dockContainer.querySelector('.omnibar-quick-pills')) {
      const DOCK_PILLS = {
        '/': [
          { label: 'Design systems impact', prompt: "What is Ryan's design systems experience?" },
          { label: 'AI product work', prompt: 'How did Ryan lift AI sessions by 500% at i4cp?' },
          { label: 'Senior / Staff fit', prompt: 'Is Ryan a fit for a Senior / Staff Product Designer role?' }
        ],
        '/dashboard': [
          { label: '71% adoption', prompt: 'How did Ryan drive 71% multi-dashboard adoption?' },
          { label: 'UX research', prompt: "Walk me through Ryan's UX research process" },
          { label: 'Key tradeoffs', prompt: 'What were the key tradeoffs on this dashboard?' }
        ],
        '/inventory': [
          { label: 'Why an MVP?', prompt: 'Why did Ryan start with an MVP?' },
          { label: 'Stakeholder buy-in', prompt: 'How did he get stakeholder buy-in?' },
          { label: 'Biggest tradeoffs', prompt: 'What were the biggest tradeoffs?' }
        ],
        '/member-portal-overhaul': [
          { label: 'Progressive disclosure', prompt: 'Why progressive disclosure over flat navigation?' },
          { label: '+500% AI sessions', prompt: 'How did Ryan lift Ahri AI sessions by 500%?' },
          { label: 'Hardest tradeoff', prompt: 'What was the hardest tradeoff?' }
        ],
        '/ai-coding-portfolio': [
          { label: 'Tools & workflow', prompt: 'What tools and workflow did Ryan use?' },
          { label: 'Why JSON over vector DB?', prompt: 'Why in-memory JSON over a vector database?' },
          { label: 'Key takeaways', prompt: 'What were the key takeaways?' }
        ],
        '/about': [
          { label: 'Design philosophy', prompt: "What is Ryan's design philosophy?" },
          { label: 'Mentorship work', prompt: "What does Ryan's mentorship work look like?" },
          { label: 'Target roles', prompt: 'What kinds of roles is Ryan looking for?' }
        ]
      };
      const routeKey = canonicalPagePath(location.pathname);
      const quickItems = DOCK_PILLS[routeKey] || DOCK_PILLS['/'];
      const row = document.createElement('div');
      row.className = 'omnibar-quick-pills';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', 'Suggested questions');
      quickItems.forEach((item) => {
        const pillBtn = document.createElement('button');
        pillBtn.type = 'button';
        pillBtn.className = 'omnibar-quick-pill';
        pillBtn.textContent = item.label;
        pillBtn.addEventListener('click', () => {
          window.rsTrack?.('cli_pill_click', {
            source: 'dock_pill',
            label: String(item.prompt || '').slice(0, 120)
          });
          openPanel('dock_pill');
          send(item.prompt, 'dock_pill');
        });
        row.appendChild(pillBtn);
      });
      dockContainer.insertBefore(row, dockShell);
    }
  }
  // Chat state
  const state = { history: [], kb: null, sectionContext: null };
  let inFlight = false;
  let streamAborted = false;
  let currentController = null;
  let lastInteraction = Date.now();
  let idlePillsReset = false;

  const PAGE_PILLS = {
    '/dashboard': [
      "How did Ryan drive 71% multi-dashboard adoption?",
      "Walk me through Ryan's UX research process",
      "What were the key tradeoffs on this dashboard?"
    ],
    '/inventory': [
      "Why did Ryan start with an MVP?",
      "How did he get stakeholder buy-in?",
      "What were the biggest tradeoffs?"
    ],
    '/ai-coding-portfolio': [
      "What tools and workflow did Ryan use?",
      "Why in-memory JSON over a vector database?",
      "What were the key takeaways?"
    ],
    '/about': [
      "What does Ryan's mentorship work look like?",
      "What is Ryan's design philosophy?"
    ],
    '/member-portal-overhaul': [
      "Why progressive disclosure over flat navigation?",
      "How did Ryan lift Ahri AI sessions by 500%?",
      "What was the hardest tradeoff?"
    ],
    '/': [
      "What did Ryan ship at D-Tools? (71% adoption, +64% views)",
      "How did he lift AI sessions by 500% at i4cp?",
      "Walk me through the real-time inventory MVP (+8% ARR)",
      "Is Ryan a fit for a Senior / Staff Product Designer role?"
    ]
  };

  async function ensureKbLoaded() {
    if (state.kb) return state.kb;
    try {
      const r = await fetch('/assets/portfolio-kb.json?v=180');
      if (!r.ok) return null;
      const j = await r.json();
      state.kb = j;
      return j;
    } catch {
      return null;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      wireExternalTrigger();
    });
  } else {
    wireExternalTrigger();
  }

  backdrop?.addEventListener('click', closePanel);
  $('#hdrClose')?.addEventListener('click', closePanel);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('open')) {
      closePanel();
    }
  });

  // Focus trap inside the drawer (accessibility + UX polish)
  function getFocusable() {
    return [...shadow.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter(el => el && panel.contains(el) && el.offsetParent !== null);
  }

  shadow.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    if (!panel.classList.contains('open')) return;
    const focusables = getFocusable();
    if (!focusables.length) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = shadow.activeElement;

    if (!focusables.includes(active)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
      return;
    }

    if (e.shiftKey) {
      if (active === first || active === panel) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (active === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });


  // 5) Chat logic
  try {
    const saved = sessionStorage.getItem('rs_chat_history');
    if (saved) {
      state.history = JSON.parse(saved);
      // Immediately render history
      state.history.forEach(m => {
        // use an internal silent render to avoid saving again during loop
        const div = document.createElement('div');
        div.className = `msg ${m.role === 'user' ? 'user' : 'bot'} no-anim`;
        if (m.role === 'user') {
          div.textContent = m.content;
        } else {
          try {
            div.innerHTML = parseMarkdown(m.content);
          } catch (err) {
            console.warn('Portfolio Chat: parseMarkdown failed on history replay, using plain text fallback', err);
            div.textContent = String(m.content || '');
          }
        }
        msgsEl.appendChild(div);
      });
      // scroll to bottom
      setTimeout(() => { scrollToBottom(false); }, 50);
    }
  } catch(e) {}

  function saveHistory() {
    try {
      const capped = state.history.slice(-12).map(m => ({
        role: m.role,
        content: String(m.content || '').slice(0, 4000)
      }));
      sessionStorage.setItem('rs_chat_history', JSON.stringify(capped));
    } catch(e) {}
  }

  // Load KB once (optional)
  // ─── Page-Aware Smart Pills ──────────────────────────────────────────────
  function getCurrentPagePills(customPills) {
    const path = canonicalPagePath(location.pathname);
    const kbChips = state.kb?.chips?.default;
    return customPills || PAGE_PILLS[path] || kbChips || PAGE_PILLS['/'];
  }

  function canonicalPagePath(pathname = '') {
    let path = String(pathname || '').replace(/\/$/, '') || '/';
    if (path === '/index.html' || path === '/index') return '/';
    const pagesMatch = path.match(/^\/pages\/(.+)$/);
    if (pagesMatch) path = '/' + pagesMatch[1];
    path = path.replace(/\.html$/i, '') || '/';
    return path;
  }

  function setPagePills(customPills) {
    const pillsContainer = $('#pills');
    if (!pillsContainer) return;
    const pills = getCurrentPagePills(customPills);
    setPillsFromArray(pills);
    requestAnimationFrame(() => pillsContainer.classList.add('show'));
  }

  // Set pills on load
  setPagePills();

  function normalizeHrefForNav(href = '') {
    let value = String(href || '').trim();
    if (!value) return '';
    try {
      if (/^https?:\/\//i.test(value)) {
        const u = new URL(value);
        const host = u.hostname.toLowerCase();
        if (host === 'ryanschmidt.design' || host === 'www.ryanschmidt.design' || host.endsWith('.vercel.app') || host === location.hostname.toLowerCase()) {
          let p = u.pathname.replace(/\/$/, '') || '/';
          if (p === '/index' || p === '/index.html') p = '/';
          if (p.startsWith('/pages/')) p = p.replace(/\.html$/i, '');
          return p + (u.search || '') + (u.hash || '');
        }
      } else if (value.startsWith('/pages/')) {
        return value.replace(/\.html(?=[?#]|$)/i, '').replace(/\/$/, '');
      } else if (value === '/index.html') {
        return '/';
      }
    } catch {}
    return value;
  }

  function isSafeHref(href = '') {
    const value = String(href || '').trim();
    if (value.startsWith('//')) return false;
    return (
      /^https:\/\//i.test(value) ||
      /^http:\/\//i.test(value) ||
      /^\//.test(value) ||
      /^\.\//.test(value) ||
      /^#/.test(value) ||
      /^mailto:/i.test(value)
    );
  }
  
  function renderInlineMarkdown(text = '') {
    // Step 1: Tokenize links FIRST, before any escaping, so we can preserve
    // them through the escape pass without double-escaping their labels.
    // Allow up to one level of nested parens in URLs (Wikipedia, GitHub, etc.).
    const linkTokens = [];
    let tokenized = String(text || '').replace(
      /\[([^\]]+)\]\(((?:[^()]|\([^)]*\))+)\)/g,
      (match, label, href) => {
        const idx = linkTokens.length;
        linkTokens.push({ label, href });
        return `\u0000LINK${idx}\u0000`;
      }
    );

    // Step 2: Tokenize inline `code` spans so percentages or markdown inside code
    // aren't altered by bold/italic/KPI badge transforms.
    const codeTokens = [];
    const withCodeTokens = tokenized.replace(/`([^`]+)`/g, (match, code) => {
      const idx = codeTokens.length;
      codeTokens.push(code);
      return `\u0000CODE${idx}\u0000`;
    });

    // Step 3: Escape the full string (links & code are placeholder tokens, safe).
    let html = escapeHtml(withCodeTokens);

    // Step 4: Bold, Italic & KPI badges.
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>');
    html = html.replace(/(\+?\d+(?:\.\d+)?%)/g, '<span class="chat-kpi-badge">$1</span>');

    // Step 5: Restore inline code spans.
    html = html.replace(/\u0000CODE(\d+)\u0000/g, (match, idx) => {
      const code = codeTokens[Number(idx)];
      if (code === undefined) return match;
      return `<code>${escapeHtml(code)}</code>`;
    });

    // Step 6: Restore links, escaping label and href independently.
    // Defensive: if a stray token appears with no matching entry (rare, but
    // possible if the model echoes the placeholder string), preserve the raw
    // match instead of throwing.
    html = html.replace(/\u0000LINK(\d+)\u0000/g, (match, idx) => {
      const token = linkTokens[Number(idx)];
      if (!token) return match;

      const { label, href } = token;
      const safeHref = normalizeHrefForNav(href);

      if (!isSafeHref(safeHref)) {
        // Unsafe: render label as plain escaped text, drop the link.
        return escapeHtml(label);
      }

      // Allow inline **bold** inside the label.
      let safeLabel = escapeHtml(label).replace(
        /\*\*([^*]+)\*\*/g,
        '<strong>$1</strong>'
      );

      const escapedHref = escapeHtml(safeHref);
      const isExternal = /^https?:\/\//i.test(safeHref);
      if (isExternal) {
        return `<a href="${escapedHref}" target="_blank" rel="noopener noreferrer">${safeLabel}<span class="visually-hidden"> (opens in new tab)</span></a>`;
      }

      return `<a href="${escapedHref}">${safeLabel}</a>`;
    });

    return html;
  }
  
  function parseMarkdown(text = '') {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    const blocks = [];
    let paragraph = [];
    let listItems = [];
    let listTag = null; // 'ul' | 'ol'
    let quoteLines = [];
    let inCodeBlock = false;
    let codeLines = [];
  
    function flushParagraph() {
      if (!paragraph.length) return;
  
      const html = paragraph.join(' ').trim();
      if (html) {
        blocks.push(`<p>${renderInlineMarkdown(html)}</p>`);
      }
  
      paragraph = [];
    }
  
    function flushList() {
      if (!listItems.length) return;
  
      const items = listItems
        .map(item => `<li>${renderInlineMarkdown(item)}</li>`)
        .join('');
      const tag = listTag === 'ol' ? 'ol' : 'ul';
  
      blocks.push(`<${tag}>${items}</${tag}>`);
      listItems = [];
      listTag = null;
    }

    function flushQuote() {
      if (!quoteLines.length) return;
      const html = quoteLines.join(' ').trim();
      if (html) {
        blocks.push(`<blockquote>${renderInlineMarkdown(html)}</blockquote>`);
      }
      quoteLines = [];
    }

    function flushCode() {
      blocks.push(`<pre><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      codeLines = [];
      inCodeBlock = false;
    }
  
    for (const rawLine of lines) {
      const trimmed = rawLine.trim();

      if (trimmed.startsWith('```')) {
        if (inCodeBlock) {
          flushCode();
        } else {
          flushParagraph();
          flushList();
          flushQuote();
          inCodeBlock = true;
          codeLines = [];
        }
        continue;
      }

      if (inCodeBlock) {
        codeLines.push(rawLine);
        continue;
      }
  
      if (!trimmed) {
        flushParagraph();
        flushList();
        flushQuote();
        continue;
      }

      // Headings: ##, ###, ####
      const headingMatch = trimmed.match(/^(#{2,4})\s+(.+)$/);
      if (headingMatch) {
        flushParagraph();
        flushList();
        flushQuote();
        const level = Math.min(4, Math.max(2, headingMatch[1].length));
        blocks.push(`<h${level}>${renderInlineMarkdown(headingMatch[2].trim())}</h${level}>`);
        continue;
      }

      // Blockquotes: > text
      const quoteMatch = trimmed.match(/^>\s?(.*)$/);
      if (quoteMatch) {
        flushParagraph();
        flushList();
        if (quoteMatch[1]) quoteLines.push(quoteMatch[1]);
        continue;
      }
      flushQuote();
  
      // Support both bullet (-, *, •) and numbered (1., 2., 3.) list syntax distinctly.
      const bullet = trimmed.match(/^[-*•]\s+(.+)$/);
      const numbered = trimmed.match(/^\d+[.)]\s+(.+)$/);

      if (bullet) {
        flushParagraph();
        if (listTag && listTag !== 'ul') flushList();
        listTag = 'ul';
        listItems.push(bullet[1]);
        continue;
      }

      if (numbered) {
        flushParagraph();
        if (listTag && listTag !== 'ol') flushList();
        listTag = 'ol';
        listItems.push(numbered[1]);
        continue;
      }
  
      flushList();
      paragraph.push(trimmed);
    }

    if (inCodeBlock) {
      flushCode();
    }
    flushParagraph();
    flushList();
    flushQuote();
  
    return blocks.join('');
  }

  function sanitizeAnswer(text) {
    let s = String(text || '');
    // Strip stray JSON wrapper if the model leaked it (e.g. {"answer": "..."})
    s = s.replace(/^\s*\{\s*"answer"\s*:\s*"/, '');
    s = s.replace(/"\s*,?\s*"suggested_pills"[\s\S]*$/, '');
    s = s.replace(/"\s*\}\s*$/, '');
    // Strip trailing <!--PILLS:...--> metadata footer if any leaked
    s = s.replace(/\s*<!--\s*PILLS\s*:[\s\S]*?(?:-->|$)/gi, '');
    // Unescape JSON string escapes that may have leaked through
    s = s.replace(/\\n/g, '\n').replace(/\\t/g, ' ').replace(/\\"/g, '"');
    // Remove trailing comma from bullet lines: "- Some text," → "- Some text."
    s = s.replace(/^(\s*[-*•]\s+.+),\s*$/gm, '$1.');
    return s.trim();
  }

  function renderHireCard(container) {
    const card = document.createElement('div');
    card.className = 'hire-card';
  
    const title = document.createElement('div');
    title.className = 'hire-card-title';
    title.textContent = "Let's talk";
  
    const copy = document.createElement('p');
    copy.textContent = "If Ryan looks close to what you're hiring for, LinkedIn is the fastest way to start a real conversation.";
  
    const actions = document.createElement('div');
    actions.className = 'hire-card-actions';
  
    const linkedin = document.createElement('a');
    linkedin.href = 'https://www.linkedin.com/in/ryan-f-schmidt/';
    linkedin.target = '_blank';
    linkedin.rel = 'noopener noreferrer';
    linkedin.innerHTML = 'Connect on LinkedIn ↗<span class="visually-hidden"> (opens in new tab)</span>';
    linkedin.addEventListener('click', () => {
      window.rsTrack?.('linkedin_click', { source: 'chat_hire_card', label: 'Connect on LinkedIn' });
    });
  
    actions.appendChild(linkedin);
  
    const resumeUrl = state.kb?.links?.resume_pdf || '/assets/ryan-schmidt-resume.pdf';
    const resume = document.createElement('a');
    resume.href = resumeUrl;
    resume.target = '_blank';
    resume.rel = 'noopener noreferrer';
    resume.innerHTML = 'View resume<span class="visually-hidden"> (opens in new tab)</span>';
    resume.addEventListener('click', () => {
      window.rsTrack?.('resume_click', { source: 'chat_hire_card', label: 'View resume' });
    });
    actions.appendChild(resume);
  
    card.appendChild(title);
    card.appendChild(copy);
    card.appendChild(actions);
    container.appendChild(card);
  }

  // renderSources removed - unused

  function renderContextCases(container, contextCases) {
    if (!Array.isArray(contextCases) || !contextCases.length) return;
    const wrap = document.createElement('div');
    wrap.className = 'chat-sources';

    const label = document.createElement('div');
    label.className = 'chat-sources-label';
    label.textContent = 'Based on';

    const list = document.createElement('ul');
    list.className = 'chat-sources-list';
    contextCases.slice(0, 2).forEach((c) => {
      const li = document.createElement('li');
      if (c?.url) {
        const navUrl = normalizeHrefForNav(c.url);
        const a = document.createElement('a');
        a.href = navUrl;
        a.textContent = c.title || navUrl;
        if (/^https?:\/\//i.test(navUrl)) {
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          const extSpan = document.createElement('span');
          extSpan.className = 'visually-hidden';
          extSpan.textContent = ' (opens in new tab)';
          a.appendChild(extSpan);
        }
        li.appendChild(a);
      } else {
        li.textContent = c?.title || '';
      }
      list.appendChild(li);
    });

    wrap.appendChild(label);
    wrap.appendChild(list);
    container.appendChild(wrap);
  }

  function render(role, text) {
    const div = document.createElement('div');
    div.className = `msg ${role === 'user' ? 'user' : 'bot'}`;
    if (role === 'user') {
      div.textContent = text;
    } else {
      try {
        div.innerHTML = parseMarkdown(text);
      } catch (err) {
        console.warn('Portfolio Chat: parseMarkdown failed in render, using plain text fallback', err);
        div.textContent = String(text || '');
      }
    }
    msgsEl.appendChild(div);
    scrollToBottom(false);
    return div;
  }

  async function renderProgressive(container, finalHtml, rawText) {
    const total = rawText?.length || finalHtml.length;
    const SKIP = total < 80;
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  
    if (SKIP || document.hidden || prefersReduced) {
      container.innerHTML = finalHtml;
      scrollToBottom(true);
      return;
    }
  
    try {
      // Parse the final HTML once, into a detached fragment.
      const template = document.createElement('template');
      template.innerHTML = finalHtml;
  
      container.innerHTML = '';
      const cursor = document.createElement('span');
      cursor.className = 'cursor is-streaming';
      cursor.setAttribute('aria-hidden', 'true');
      cursor.textContent = '▍';
      container.appendChild(cursor);

      const TYPE_DELAY = total > 600 ? 1 : total > 300 ? 2 : 4;
      let scrollRafId = null;

      function scheduleStreamScroll() {
        if (scrollRafId || !msgsEl) return;
        const nearBottom = (msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight) < 72;
        if (!nearBottom) return;
        scrollRafId = requestAnimationFrame(() => {
          scrollRafId = null;
          if ((msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight) < 120) {
            scrollToBottom(false);
          }
        });
      }

      async function streamNode(node, parent) {
        if (streamAborted) return;

        if (node.nodeType === Node.TEXT_NODE) {
          const text = node.textContent;
          const textNode = document.createTextNode('');
          parent.appendChild(cursor);
          parent.insertBefore(textNode, cursor);

          const step = 6;
          for (let i = 0; i < text.length; i += step) {
            if (streamAborted) return;
            textNode.data += text.slice(i, i + step);
            scheduleStreamScroll();
            await new Promise(r => setTimeout(r, TYPE_DELAY));
          }
          return;
        }

        if (node.nodeType === Node.ELEMENT_NODE) {
          const el = document.createElement(node.tagName);
          for (const attr of node.attributes) {
            el.setAttribute(attr.name, attr.value);
          }
          parent.appendChild(cursor);
          parent.insertBefore(el, cursor);

          const isVoid = ['IMG', 'BR', 'HR'].includes(node.tagName.toUpperCase());
          if (!isVoid) {
            for (const child of Array.from(node.childNodes)) {
              if (streamAborted) return;
              await streamNode(child, el);
            }
          }
        }
      }

      for (const child of Array.from(template.content.childNodes)) {
        await streamNode(child, container);
      }

      if (scrollRafId) {
        cancelAnimationFrame(scrollRafId);
        scrollRafId = null;
      }

      if (streamAborted) {
        // User clicked stop: render full response instantly
        container.innerHTML = finalHtml;
        scrollToBottom(true);
        return;
      }

      cursor.remove();
      if ((msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight) < 120) {
        scrollToBottom(true);
      }
    } catch (error) {
      console.warn('Portfolio Chat: streaming failed, falling back to instant render', error);
      container.innerHTML = finalHtml;
      scrollToBottom(true);
    }
  }

  async function send(optionalText, trackSource) {

    const text = (typeof optionalText === 'string' ? optionalText : inputEl.value).trim();
    if (!text) {
      inputEl.classList.add('shake');
      announceChat('Enter a question before sending.');
      setTimeout(() => inputEl.classList.remove('shake'), 400);
      return;
    }
    if (inFlight) return;

    window.rsTrack?.('cli_submit', {
      source: trackSource || (typeof optionalText === 'string' ? 'pill_or_trigger' : 'typed_input'),
      label: text.slice(0, 120)
    });

    // URLs are handled server-side - send them through to the API

    inFlight = true;
    streamAborted = false;
    sendBtn.disabled = true;
    sendBtn.setAttribute('aria-busy', 'true');
    msgsEl.setAttribute('aria-busy', 'true');
    announceChat('Thinking…');

    if (currentController) {
      try { currentController.abort(); } catch {}
    }
    currentController = new AbortController();
    currentController.signal.addEventListener('abort', () => {
      streamAborted = true;
    });

    if (typeof optionalText !== 'string') {
      inputEl.value = '';
      inputEl.style.height = 'auto';
    }

    // Any real interaction should clear the seeded intro.
    hideSeedAndRemember();

    render('user', text);
    state.history.push({ role:'user', content:text });
    saveHistory();

    const answerStyle = resolveAnswerStyle(text, state.history);

    // Dynamic loading state
    const thinking = document.createElement('div');
    thinking.className = 'msg bot';

    const loadingPhrases = [
      "Finding the strongest evidence...",
      "Checking case-study context...",
      "Mapping the answer for this role...",
      "Finishing the response..."
    ];
    let phraseIndex = 0;

    const updateLoadingText = () => {
      thinking.innerHTML = `
        <div class="loading-row">
          <div class="loading-left">
            <span class="loading-text">${escapeHtml(loadingPhrases[phraseIndex])}</span>
            <span class="loading-dots" aria-hidden="true">
              <span></span><span></span><span></span>
            </span>
          </div>
          <button type="button" class="stop-btn" aria-label="Stop generating">Stop</button>
        </div>
      `;
      
      const stopBtn = thinking.querySelector('.stop-btn');
      if (stopBtn) {
        stopBtn.addEventListener('click', () => {
          if (currentController) {
            currentController.abort();
            streamAborted = true;
          }
        });
      }
    };

    updateLoadingText();
    msgsEl.appendChild(thinking);
    scrollToBottom(true);

    const phraseInterval = setInterval(() => {
      phraseIndex = Math.min(phraseIndex + 1, loadingPhrases.length - 1);
      const textEl = thinking.querySelector('.loading-text');
      if (textEl) textEl.textContent = loadingPhrases[phraseIndex];
    }, 1500);

    let timeoutTimer = null;
    let liveAccumulatedText = '';
    let streamRenderRaf = null;

    try {
      // Fetch KB in background if not already cached (non-blocking)
      if (!state.kb) {
        ensureKbLoaded().catch(() => {});
      }

      const chatApi = (window.RS_CHAT_API || '/api/chat');
      const pageContext = {
        url: location.pathname
      };
      if (document.title) pageContext.title = document.title;
      const desc = document.querySelector('meta[name="description"]')?.content;
      if (desc) pageContext.description = desc;

      const payload = {
        messages: state.history.slice(-12),
        answerStyle,
        pageContext
      };
      if (state.sectionContext) payload.sectionContext = state.sectionContext;

      timeoutTimer = setTimeout(() => currentController.abort(), 60000);
      const res = await fetch(chatApi, {
        method:'POST',
        headers:{
          'Content-Type':'application/json',
          'Accept': 'text/event-stream'
        },
        body: JSON.stringify(payload),
        signal: currentController.signal
      });

      clearTimeout(timeoutTimer);
      state.sectionContext = null;

      // Determine if the server responded with SSE streaming
      const contentType = (res.headers.get('content-type') || '').toLowerCase();

      let data;
      let streamedLive = false;
      let streamBodyEl = null;

      function ensureStreamContainer() {
        if (streamBodyEl) return streamBodyEl;
        clearInterval(phraseInterval);
        const hadStopFocus = shadow.activeElement?.classList?.contains('stop-btn');
        thinking.innerHTML = `
          <div class="msg-stream-body is-streaming"></div>
          <div class="msg-stream-footer">
            <button type="button" class="stop-btn" aria-label="Stop generating">Stop</button>
          </div>
        `;
        streamBodyEl = thinking.querySelector('.msg-stream-body');
        const stopBtn = thinking.querySelector('.stop-btn');
        if (stopBtn) {
          stopBtn.addEventListener('click', () => {
            if (currentController) {
              streamAborted = true;
              currentController.abort();
            }
          });
          if (hadStopFocus) stopBtn.focus();
        }
        return streamBodyEl;
      }

      function scheduleStreamPaint() {
        if (streamRenderRaf) return;
        streamRenderRaf = requestAnimationFrame(() => {
          streamRenderRaf = null;
          const body = ensureStreamContainer();
          const nearBottom = (msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight) < 140;
          body.innerHTML = parseMarkdown(sanitizeAnswer(liveAccumulatedText));
          if (nearBottom) scrollToBottom(false);
        });
      }

      if (contentType.includes('text/event-stream')) {
        // ---- True live SSE streaming path ----
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = '';

        // Helper to parse SSE events from the buffer
        function processSseBuffer() {
          const parts = buf.split(/\r?\n\r?\n/);
          buf = parts.pop() || '';
          for (const part of parts) {
            for (const line of part.split(/\r?\n/)) {
              if (!line.startsWith('data: ')) continue;
              try {
                const parsed = JSON.parse(line.slice(6).trim());
                if (parsed.type === 'chunk') {
                  const piece = parsed.text || '';
                  if (piece) {
                    liveAccumulatedText += piece;
                    streamedLive = true;
                    scheduleStreamPaint();
                  }
                } else if (parsed.type === 'done') {
                  data = parsed.data || {};
                  if (!data.answer && liveAccumulatedText) {
                    data.answer = liveAccumulatedText;
                  }
                }
              } catch {}
            }
          }
        }

        // Extend timeout for streaming (60s total)
        timeoutTimer = setTimeout(() => currentController.abort(), 60000);
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            processSseBuffer();
            if (data) break;
          }
          // Flush remaining buffer
          if (!data) processSseBuffer();
        } finally {
          clearTimeout(timeoutTimer);
          if (streamRenderRaf) {
            cancelAnimationFrame(streamRenderRaf);
            streamRenderRaf = null;
          }
          try { reader.releaseLock(); } catch {}
        }

        if (!data && liveAccumulatedText) {
          let fallbackAnswer = sanitizeAnswer(liveAccumulatedText);
          try {
            const jsonFallback = JSON.parse(liveAccumulatedText);
            if (jsonFallback && jsonFallback.answer) fallbackAnswer = jsonFallback.answer;
          } catch (_) {}
          data = { answer: fallbackAnswer };
        }
      } else {
        // ---- Non-streaming (JSON) fallback ----
        data = await res.json().catch(() => ({}));
      }

      function synthesizeClientFallback(queryText) {
        const raw = String(queryText || '').trim();
        const qLower = raw.toLowerCase();
        if (/^(hi|hello|hey|howdy|greetings|good\s+(morning|afternoon|evening))\b/i.test(raw) && raw.split(/\s+/).length <= 6) {
          return "Ask about any case study, how Ryan works with engineering, or paste a job description to check role fit.";
        }
        if (qLower.includes('500%') || qLower.includes('i4cp') || qLower.includes('member portal') || qLower.includes('ahri')) {
          return "In [i4cp Member Portal & AI Research Discovery](/pages/member-portal-overhaul), Ryan untangled legacy org-chart navigation by introducing a 4-tier progressive disclosure taxonomy and elevating the **Ahri conversational AI assistant** into the primary search flow. Following launch, **Ahri AI sessions increased by +500%** and **Ahri daily active users doubled (2×)**.";
        }
        if (qLower.includes('71%') || qLower.includes('engagement') || qLower.includes('dashboard') || qLower.includes('kpi')) {
          return "At D-Tools Cloud, Ryan redesigned static reporting into role-based executive [Custom Dashboards & AI Reporting](/pages/dashboard) with plain-language AI summaries. Following launch, active accounts reached **71% multi-dashboard adoption** and weekly engagement grew to **+64% sustained dashboard views** across consecutive quarters.";
        }
        if (qLower.includes('8%') || qLower.includes('18%') || qLower.includes('revenue') || qLower.includes('arr') || qLower.includes('inventory') || qLower.includes('purchasing')) {
          return "For D-Tools Cloud's [Inventory & Purchase Orders](/pages/inventory) initiative, Ryan designed a connected purchasing, receiving, and multi-location stock-tracking workflow from zero to one. Shipping the MVP unblocked enterprise deals, drove an **+8% lift in platform ARR**, and reached **+8% year-over-year adoption growth** with a median **28s dock check-in**.";
        }
        if (qLower.includes('design system') || qLower.includes('token') || qLower.includes('component')) {
          return "Ryan built and governed a token-first design system of **100+ accessible components** at D-Tools, aligning Figma variables directly with CSS and React tokens in code. That system reached **92% engineer adoption** across five Cloud modules.";
        }
        if (qLower.includes('research') || qLower.includes('process')) {
          return "Ryan's process starts with structural clarity before visual polish: he maps the underlying data model and user jobs-to-be-done with PMs and engineers, validates information architecture with real users, and prototypes in both Figma and code. That approach turned tangled legacy navigation at [i4cp](/pages/member-portal-overhaul) into a 4-tier progressive disclosure system that boosted **Ahri AI sessions by +500%**.";
        }
        if (qLower.includes('fit') || qLower.includes('role') || qLower.includes('staff') || qLower.includes('senior') || qLower.includes('ux engineer') || qLower.includes('product manager') || qLower.includes('product management') || qLower.includes('apm')) {
          return "Ryan brings nearly 6 years of experience leading product design and front-end execution for complex B2B SaaS platforms, design systems, and AI workflows, targeting **Senior, Lead, or Staff Product Designer** and **UX Engineer** roles. He is also open to **Associate or Mid-level Product Management** roles grounded in his PRD/prompt-spec authoring and roadmap prioritization at i4cp, PM discovery partnership at D-Tools, and coded Claude Code prototyping. Shipped outcomes include **+500% AI sessions at i4cp**, **92% engineer adoption** on his **100+ component design system**, and **71% multi-dashboard adoption** at D-Tools.";
        }
        const topicMatch = raw.match(/\b(?:does\s+ryan\s+(?:like|love|enjoy|play|watch|know\s+about|follow)|is\s+ryan\s+(?:into|interested\s+in|a\s+fan\s+of))\s+([^?.!]+)/i);
        if (topicMatch) {
          const subject = topicMatch[1].trim();
          return `Ryan hasn't mentioned ${subject} in his portfolio notes. Outside of work in Austin, you'll usually find him playing ice hockey twice a week, playing guitar and bass, dialing in his morning espresso, or taking photos of his son. On the professional side, he's a Senior Product Designer and UX Engineer with nearly 6 years of experience turning complex B2B and AI workflows into clear, high-adoption products, including [i4cp Member Portal & AI Research Discovery](/pages/member-portal-overhaul) (**+500% Ahri AI sessions**, **2× Ahri daily active users**) and D-Tools [Custom Dashboards & AI Reporting](/pages/dashboard) (**71% multi-dashboard adoption**, **+64% sustained dashboard views**).`;
        }
        return "That specific detail isn't in Ryan's public portfolio notes. Outside the studio in Austin, he's usually on the ice playing hockey twice a week, playing guitar, or out photographing with his son. Professionally, Ryan is a Senior Product Designer and UX Engineer with nearly 6 years of experience shipping complex B2B SaaS systems, design token architectures, and AI-native workflows, including [i4cp Member Portal & AI Research Discovery](/pages/member-portal-overhaul) (**+500% Ahri AI sessions**), [Custom Dashboards & AI Reporting](/pages/dashboard) (**71% multi-dashboard adoption**, **+64% sustained dashboard views**), and a **100+ component design system** with **92% engineer adoption**.";
      }

      if (!data || typeof data !== 'object') {
        data = {};
      }

      let ans = (data && data.answer)
        ? String(data.answer)
        : "";

      // Fallback to grounded KB synthesis if network or serverless function is unavailable
      if (!ans || ans.includes("I didn't get enough to answer that well") || ans.includes("Chat is not configured") || ans.includes("having trouble reaching")) {
        ans = synthesizeClientFallback(text);
        streamedLive = false;
      }

      const cleanAns = sanitizeAnswer(ans);

      // Log generated AI response paired with the user prompt (privacy-safe, capped at 1200 chars)
      if (cleanAns && typeof window.rsTrack === 'function') {
        window.rsTrack('cli_response', {
          source: 'assistant',
          label: String(text || '').slice(0, 140),
          response: String(cleanAns).slice(0, 1200)
        });
      }

      if (data && data.suggested_pills && Array.isArray(data.suggested_pills) && data.suggested_pills.length) {
        const pillsContainer = $('#pills');
        if (pillsContainer) {
          pillsContainer.classList.remove('show');
          setTimeout(function () {
            setPillsFromArray(data.suggested_pills);
            requestAnimationFrame(function () { pillsContainer.classList.add('show'); });
          }, 200);
        }
      }

      lastInteraction = Date.now();
      idlePillsReset = false;

      const html = parseMarkdown(cleanAns);
      clearInterval(phraseInterval);

      if (streamedLive) {
        // Tokens already streamed live into the bubble; swap cleanly to the final polished HTML.
        thinking.innerHTML = html;
        if ((msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight) < 140) {
          scrollToBottom(false);
        }
      } else {
        try {
          await renderProgressive(thinking, html, cleanAns);
        } catch (e) {
          console.warn('Portfolio Chat: Progressive rendering failed, falling back to instant render', e);
          thinking.innerHTML = html;
          scrollToBottom(true);
        }
      }

      // Action bar with 1-click Copy
      const actBar = document.createElement('div');
      actBar.className = 'chat-action-bar';
      actBar.innerHTML = `
        <button type="button" class="chat-copy-btn" title="Copy response" aria-label="Copy response">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
          <span class="chat-copy-lbl">Copy</span>
        </button>
        <span class="chat-telemetry-tag">Verified Project Outcomes</span>
      `;
      const copyBtn = actBar.querySelector('.chat-copy-btn');
      const copyLbl = actBar.querySelector('.chat-copy-lbl');
      if (copyBtn) {
        copyBtn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(cleanAns);
            copyBtn.classList.add('is-copied');
            if (copyLbl) copyLbl.textContent = 'Copied';
            announceChat('Response copied to clipboard');
            setTimeout(() => {
              copyBtn.classList.remove('is-copied');
              if (copyLbl) copyLbl.textContent = 'Copy';
            }, 2000);
          } catch {}
        });
      }
      thinking.appendChild(actBar);

      // Feature 1: Hire Intent card
      if (data && data.hire_intent === true) {
        renderHireCard(thinking);
      }

      // Trust: show which case(s) this answer is based on
      if (data && Array.isArray(data.context_cases) && data.context_cases.length) {
        renderContextCases(thinking, data.context_cases);
        scrollToBottom(true);
      }

      // Phase 2: DOM-Aware Navigation & Highlighting
      const chatScrollBehavior = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth';
      if (data && data.action_scroll_to) {
        try {
          const target = document.querySelector(data.action_scroll_to);
          if (target) {
            target.scrollIntoView({ behavior: chatScrollBehavior, block: 'center' });
            // Close widget on mobile so they can see the scrolled content
            if (window.innerWidth < 768) closePanel();
          }
        } catch(e) {}
      }

      if (data && data.action_highlight) {
        try {
          let target = null;
          try {
            target = document.querySelector(data.action_highlight);
          } catch (selectorError) {
            // Not a valid CSS selector, fallback to text search
          }

          if (!target) {
            const root = document.querySelector('main') || document.body;
            const candidates = root.querySelectorAll('p, li, h2, h3, .metric');
            const needle = data.action_highlight.toLowerCase();

            for (const el of candidates) {
              if (el.textContent.toLowerCase().includes(needle)) {
                target = el;
                break;
              }
            }
          }

          if (target) {
            target.scrollIntoView({ behavior: chatScrollBehavior, block: 'center' });

            // Apply visual highlight using CSS class
            target.classList.add('rs-chat-highlight');
            setTimeout(() => {
              target.classList.remove('rs-chat-highlight');
            }, 3000);
          }
        } catch(e) {}
      }

      state.history.push({ role:'assistant', content: cleanAns });
      saveHistory();
      announceChat(thinking.textContent.replace(/Copy\s*Verified Project Outcomes/i, '').trim() || cleanAns);
    } catch (e) {
      if (timeoutTimer) clearTimeout(timeoutTimer);
      if (e.name === 'AbortError') {
        clearInterval(phraseInterval);
        const partial = sanitizeAnswer(liveAccumulatedText || '');
        if (partial) {
          thinking.innerHTML = parseMarkdown(partial);
          state.history.push({ role: 'assistant', content: partial });
          saveHistory();
          scrollToBottom(false);
          announceChat(thinking.textContent.trim() || partial);
        } else {
          thinking.remove();
          announceChat('Response stopped');
        }
      } else {
        clearInterval(phraseInterval);
        const fallbackAns = (function () {
          const raw = String(text || '').trim();
          const topicMatch = raw.match(/\b(?:does\s+ryan\s+(?:like|love|enjoy|play|watch|know\s+about|follow)|is\s+ryan\s+(?:into|interested\s+in|a\s+fan\s+of))\s+([^?.!]+)/i);
          if (topicMatch) {
            return `Ryan hasn't mentioned ${topicMatch[1].trim()} in his portfolio notes. Outside of work in Austin, you'll usually find him playing ice hockey twice a week, playing guitar and bass, dialing in his morning espresso, or taking photos of his son. On the professional side, he's a Senior Product Designer and UX Engineer with nearly 6 years of experience turning complex B2B and AI workflows into clear, high-adoption products, including [i4cp Member Portal & AI Research Discovery](/pages/member-portal-overhaul) (**+500% Ahri AI sessions**, **2× Ahri daily active users**) and D-Tools [Custom Dashboards & AI Reporting](/pages/dashboard) (**71% multi-dashboard adoption**, **+64% sustained dashboard views**).`;
          }
          return "Ryan Schmidt is an Austin-based Senior Product Designer and UX Engineer with nearly 6 years of experience shipping complex B2B SaaS systems, design token architectures, and AI-native workflows. Highlights of his work include [i4cp Member Portal & AI Research Discovery](/pages/member-portal-overhaul) (**+500% Ahri AI sessions** and **2× Ahri daily active users**), [Custom Dashboards & AI Reporting](/pages/dashboard) (**71% multi-dashboard adoption**, **+64% sustained dashboard views**), and a **100+ component design system** that reached **92% engineer adoption**.";
        })();
        thinking.innerHTML = parseMarkdown(sanitizeAnswer(fallbackAns));
        state.history.push({ role: 'assistant', content: fallbackAns });
        saveHistory();
        scrollToBottom(true);
        announceChat(thinking.textContent.trim() || fallbackAns);
      }
    } finally {
      inFlight = false;
      sendBtn.disabled = false;
      sendBtn.removeAttribute('aria-busy');
      msgsEl.removeAttribute('aria-busy');
      clearInterval(phraseInterval);
    }
  }

  // Idle pill reset timer is started on openPanel() and cleared on closePanel()

  // 6) Handlers
  sendBtn.addEventListener('click', () => {
    const val = (inputEl?.value || '').trim();
    if (val.length) hideSeedAndRemember(); // clear ONLY when Ask is clicked with real input
    send();
  });

  function autoResizeInput() {
    if (!inputEl) return;
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(inputEl.scrollHeight, 150) + 'px';
  }

  inputEl.addEventListener('input', autoResizeInput);

  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if ((inputEl.value || '').trim()) hideSeedAndRemember();
      send();
    }
  });

  // Pills → send or populate
  shadow.addEventListener('click', (e) => {
    const chip = e.target.closest('.pill');
    if (chip) {
      const prompt = chip.getAttribute('data-prompt') || chip.textContent;
      window.rsTrack?.('cli_pill_click', {
        source: 'chat_pill',
        label: String(prompt || '').slice(0, 120)
      });
      
      // If it contains a bracketed placeholder, populate input and highlight it
      if (prompt.includes('[') && prompt.includes(']')) {
        inputEl.value = prompt;
        autoResizeInput();
        inputEl.focus();

        // Select the bracketed text so the user can easily type over it
        const start = prompt.indexOf('[');
        const end = prompt.indexOf(']') + 1;
        inputEl.setSelectionRange(start, end);
      } else {
        send(prompt, 'pill_or_trigger');
      }
    }
  });

  // Feature 4: Listen for "Ask About This Section" events from the main document
  document.addEventListener('rs:ask-section', (e) => {
    const prompt = e?.detail?.prompt;
    const sectionContext = e?.detail?.sectionContext;
    if (prompt && typeof prompt === 'string') {
      if (sectionContext && typeof sectionContext === 'object') {
        state.sectionContext = sectionContext;
      }
      openPanel('ask_section');
      send(prompt, 'ask_section');
    }
  });

  window.rsChatWidget = {
    open: openPanel,
    close: closePanel,
    send: (msg) => {
      openPanel('programmatic');
      send(msg, 'programmatic');
    }
  };

  if (new URLSearchParams(window.location.search).has('chat')) {
    setTimeout(() => openPanel('url_param'), 350);
  }
})();