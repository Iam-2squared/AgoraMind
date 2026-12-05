# Cloudflare deployment checklist (not deployed yet)

Use Cloudflare Workers, D1, Browser Run. Do not use Vercel. No cron trigger.
- Entry point: src/worker.mjs. Bundle @cloudflare/puppeteer using Cloudflare's Workers toolchain. Install dependencies via npm install.
- D1 database `agoramind` has been provisioned in APAC and schema.sql applied and verified (2026-12-05). Bind this existing database as DB; do not create a duplicate.
- Bind Browser Run as BROWSER. Enable nodejs_compat if required by the installed Puppeteer version.
- Configure Worker secrets OPENAI_API_KEY and APP_TOKEN (unique random token, >=24 chars). Never commit these.
- Set OPENAI_MODEL to a model supporting the Responses computer tool (default gpt-6-luna). Confirm model access before any live run.
- Set LIVE_ACCESS_ENABLED=true only once the permitted use and API costs are confirmed. Keep disabled otherwise. Do not bypass a site block. Enable Cloudflare Access for owner-only usage if available.
- Deploy from the Cloudflare Workers dashboard / cf CLI, after provisioning. The exact account-specific config is intentionally not committed in this public repository. Preview Worker is deployed with D1. OPENAI_API_KEY registration verified by binding name only. Live build, APP_TOKEN and Browser Run binding validation remain outstanding.
- Test with real credentials and authorized source before claiming live functionality. Initial scope: up to 100 candidates from two ranking pages, bounded scrolling, not full market coverage. Binary match from previous JPX trading-day close (15:30 JST) to scan start; a first hit terminates the board scan. Incomplete coverage is unknown, not a negative result. Computer Use output is AI-read and not independently verified; a failure is not a zero count.
- The initial synchronous request needs to remain connected; an interruption can leave the daily record running. No automatic retry or repeated source scan. Consider Workflows if the initial production test demonstrates that synchronous execution is unsuitable.
- No stored post bodies, no automatic trading or monitoring; D1 contains only aggregate results and status. OpenAI API retention is separate from app storage.
