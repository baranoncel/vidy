# Vidy rebuild plan (December 2026)

Goal: a VEED-class online video editor whose lead features are two agents:

- **Editing agent:** Claude, with word-level speech-to-text, editing a Remotion timeline.
- **AI video agent:** prompt to a finished video.

The plan also covers full SEO/GEO, Stripe billing, and fal as the AI provider. The VEED inventory used as the scope checklist was researched on 2026-12-16; its working files are not kept in the repo.

## Decisions already made

| Topic | Decision |
|---|---|
| Editor engine | Remotion. The Player gives the browser preview, `@remotion/renderer` renders exports on Coolify, and both read the same composition. Free license applies (1-person company). |
| Editor UI | Our own timeline on our own JSON timeline model. OpenCut classic (MIT) is a reference for UI and interaction patterns; any code we take from it keeps its MIT notice. |
| Editing agent | Claude (`claude-opus-5-5`) with tools that change the timeline, working from word-level transcripts. |
| Billing | Subscriptions (Free / Creator / Pro) plus AI coins and coin top-ups. |
| Design | Light marketing site and app, a dark editor workspace, and a theme toggle. |
| Hosting | Vercel for the web app. Coolify for Remotion render workers, Postgres and Redis. Cloudflare for DNS, R2 storage and the CDN. |
| AI provider | fal, using vidy's existing `FAL_KEY`. |

## How the editing agent beats VEED AI

VEED AI plans, edits and versions in a chat. Ours does that, plus:

1. **Exact cuts.** It edits from word-level timestamps, so a cut lands on a word boundary instead of a guessed timecode.
2. **It checks its own work.** After each edit it renders still frames of the result and looks at them, and it checks the transcript against the new timeline: no clipped words, captions in sync, nothing off-frame. It fixes problems before it reports back.
3. **Every edit is an undoable step.** Each tool call is a timeline command. The user can scrub, undo or accept each change, not just regenerate.
4. **Asks before spending.** Expensive fal generations need confirmation and show a coin estimate first.
5. **Generated videos stay editable.** The generation agent's output opens as a full timeline, not a flat MP4.

The agent loop is a Messages API manual loop. That suits approval before each costly step and fast in-editor streaming, and our tools already live in our own app. Anthropic's Managed Agents (hosted loop plus a sandbox) is the alternative if we later want server-side ffmpeg/vision inspection in a sandbox.

## Phases

Each phase ends green: typecheck, lint, unit tests, Playwright E2E, and a manual run of the real feature. Nothing is marked done without that.

0. **Foundation.** Fix the 11 type errors. Add Playwright and CI. Switch development to Stripe test mode (the local `.env.local` has live keys). Add `ANTHROPIC_API_KEY`. Write a feature flag/plan matrix.
1. **Design system and site shell.** Tokens for light and dark, typography, components, nav, footer, home page, pricing. Build the SEO engine:
   - metadata
   - JSON-LD: SoftwareApplication, HowTo, FAQ, Breadcrumb, VideoObject
   - sitemaps, robots
   - `llms.txt` and `llms-full.txt`
   - Markdown versions of pages for LLMs
   - OG images
2. **Editor core.**
   - Timeline model with undo/redo
   - Tracks for video, audio, text, image and elements
   - Trim, split, crop, merge, speed, transitions, filters and colour, green screen
   - Aspect-ratio presets
   - Uploads to R2
   - Remotion Player preview and project autosave
   - Export worker on Coolify, with plan-gated 720p / 1080p / 4K and a watermark on Free
3. **Editing agent.**
   - STT with word timestamps, and Edit with Script (delete text to cut)
   - Magic Cut: remove filler words and silences
   - Auto subtitles in several styles, with SRT/VTT export
   - Clips from long videos, reframe to 9:16, B-roll, the self-check loop, and versioning
4. **AI video agent.**
   - Script, then scenes, then fal video/image/voice/music, then an editable timeline
   - Decide whether the existing OpenAI planner moves to Claude (open decision below)
5. **AI tool suite**, each on a working fal model:
   - translation, dubbing, TTS, voice clone, lip-sync, avatars / talking photo
   - background removal, noise cleaning, upscale, the image suite, AI transitions
   - Eye contact and the others only if fal has a working model; each gets a real test before it's offered
6. **Recording.** Screen and webcam recorder, teleprompter, voice recorder (browser `MediaRecorder`).
7. **Utility tools.** Convert, compress, trim, crop, resize, rotate, GIF, merge, extract audio. Most run in the browser (mediabunny or ffmpeg.wasm), so they cost nothing per use and make strong SEO pages.
8. **Share and collaborate.** Hosted player and share links, timestamped comments, brand kit, templates.
9. **Billing.** Plan gating, coin allowances, top-ups, Stripe test end-to-end, then the switch to live.
10. **Launch.**
    - Full SEO audit and Lighthouse (CWV targets)
    - Accessibility
    - E2E across 320 / 768 / 1024 / 1440
    - Deploy, DNS, and Search Console sitemap submission

## SEO/GEO rules, so there are no false positives

- A page goes in the sitemap only if it has a working tool behind it and content unique to it. VEED is now 301-redirecting hundreds of thin pages; we don't create them in the first place.
- No made-up ratings, reviews, user counts or customer logos. `AggregateRating` is added only once real reviews exist.
- A CI crawl checks every sitemap URL: status 200, self-canonical, unique title and description, valid JSON-LD, the page appears in the sitemap and in `llms.txt`, and nothing is blocked by robots.
- English first. Locales come later, with translated slugs and hreflang, and only when the translations are real.

## Open decisions

- Should the generation agent also move from OpenAI to Claude?
- `ANTHROPIC_API_KEY` for production (Vercel env).
- Stripe test-mode keys for development.
