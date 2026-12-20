# Ryan Schmidt — Portfolio

Senior Product Designer. Systems thinker. Builder.

[ryanschmidt.design](https://ryanschmidt.design) · [![CI](https://github.com/ryanschmidtdesign/portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/ryanschmidtdesign/portfolio/actions/workflows/ci.yml)

![Ryan Schmidt Portfolio](assets/logo/og-image.png)

## Stack

- **Hosting**: Vercel (serverless functions for API)
- **Chat**: Gemini API (Google AI) via serverless function
- **Knowledge base**: JSON-based portfolio index with 4 case studies and 31 curated answer examples
- **Frontend**: Vanilla JS, semantic HTML, minimal dependencies
- **Styling**: Modular CSS in `css/` (fonts, tokens, base, layout, components, pages, utilities)

## Key Files

| Path | Purpose |
|---|---|
| `api/chat.js` | Serverless function — portfolio chat backed by Gemini |
| `api/track.js` | Serverless function — privacy-safe portfolio interaction analytics stored in Vercel Blob |
| `scripts/analytics.js` | Local CLI query tool for portfolio interaction analytics (`npm run analytics`) |
| `scripts/rs-chat-widget.js` | Client-side chat widget |
| `scripts/home-page.js` | Homepage interactions (illustration states, cat vignettes) |
| `scripts/scripts.js` | Shared site utilities, comparison widgets, and navigation |
| `assets/portfolio-kb.json` | Knowledge base (cases, capabilities, FAQ, policy, answer guidelines) |
| `css/fonts.css` | Self-hosted IBM Plex Sans & IBM Plex Mono font faces |
| `css/tokens.css` | Design tokens & custom properties |
| `css/base.css` | Reset, global defaults, base elements |
| `css/layout.css` | Grid, containers, navigation layout |
| `css/components.css` | Reusable components (case studies, chat, callouts) |
| `css/pages.css` | Page-specific styles (about, leadership, case study variants) |
| `css/utilities.css` | Utility classes (`.sr-only`) |
| `sw.js` | Service worker cache purger — unregisters legacy workers and clears stale cache |
| `vitest.config.js` | Test runner config |
| `tests/api/chat.test.js` | Chat API test suite + KB integrity checks (83 total tests across `tests/api/`) |
| `.github/workflows/ci.yml` | CI pipeline (lint, HTML validate, test) |
| `_meta/AGENTS.md` | AI context — mission, audience, design principles |
| `scripts/generate-logo.js` | Brand mark generator (Variant #12 — two overlapping hexagons) |

## Brand

- **Mark**: Variant #12 — two overlapping hexagons. Front hex `#C85A32` (slightly heavier stroke), rear hex `#E07844` dimmed 15%, subtle overlap bloom, thin strokes, rounded corners. No shadows, no 3D. Symbolizes design + engineering collaboration and systems thinking.
- **Assets**: `assets/logo/` (logo.svg, logo-dark.svg, logo-light.svg, og-image.png, social-avatar.png), root `favicon.svg` / `favicon.ico` / `apple-touch-icon.png`, `assets/icons/` (favicon-16/32/48.png + Android 192/512).
- **Tokens**: `--accent` (`#C85A32`) and surface/typography tokens in `css/tokens.css`.
- **Regenerate**: `node scripts/generate-logo.js` (uses `sharp`, a dev dependency).

## Chat Architecture

The chat uses Gemini (`gemini-2.5-flash`) for both general Q&A and "fit" scoring (how Ryan matches a role/company). The model switch from `gemini-3.5-flash` was required because the preview model's daily free quota was too tight for production use.

Key design decisions:

- **Caching**: Fit responses are cached to reduce API calls
- **SSE streaming with local fallback**: Streams responses via `text/event-stream` with deterministic local KB fallback when the LLM is unavailable
- **Intent detection**: `detectFitIntent()` and `detectIntent()` route questions to the right prompt template
- **Retry**: 429 (quota) errors retry once with a 1s delay

## Running Locally

```bash
# Set up environment
# Create .env.local with GEMINI_API_KEY (and optional CSE_API_KEY / CSE_ID)

# Start dev server
vercel dev
```

## Intentional Design Constraints

The portfolio site is deliberately minimal — no React, no build step, no framework. This keeps load times fast, maintenance low, and the focus on content. Every change is measured against hiring outcomes first.
