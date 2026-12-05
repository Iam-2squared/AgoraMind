# Cloudflare deployment checklist (not deployed yet)

Use Cloudflare Workers, D1, Browser Run. Do not use Vercel. No cron trigger.
- Entry point: src/worker.mjs. Bundle @cloudflare/puppeteer using Cloudflare's Workers toolchain. Install dependencies via npm install.
- D1 database `agoramind` has been provisioned in APAC and schema.sql applied and verified (2026-12-05). Bind this existing database as DB; do not create a duplicate.
- Bind Browser Run as BROWSER. Enable nodejs_compat if required by the installed Puppeteer version.
- Register LOGIN_CODE as a six-digit encrypted Worker secret; do not put it in source. Existing OpenAI secrets are unused by the keyword-search route.
- GPT-6 Luna adapter is retained but not called in the ordinary keyword-first path.
- Set LIVE_ACCESS_ENABLED=true only once the permitted use and API costs are confirmed. Keep disabled otherwise. Do not bypass a site block. Authentication is required; persistent secure cookies use D1 sessions, with a 365-day rolling expiry. The daily limit is removed; a single global run and a 60-second start cooldown remain.
- Deploy from the Cloudflare Workers dashboard / cf CLI, after provisioning. The exact account-specific config is intentionally not committed in this public repository. Preview Worker is deployed with D1. OPENAI_API_KEY registration verified by binding name only. Live build, APP_TOKEN and Browser Run binding validation remain outstanding.
- Keyword-first path uses the official comment search UI, exact body and time validation, and only matched board quote headers. No stock-count cap; eight pages per query and eight-minute run budget. Search index results are not proof of full-market coverage. Verify actual page layout, emoji results and pagination in one authorized run before claiming completion. OpenAI calls: zero on this path.
- The streaming response remains active during manual scanning. D1 stores progress after each page; interrupted runs do not retry automatically. Stale runs are marked failed after ten minutes.
- No stored post bodies, no automatic trading or monitoring; D1 contains only aggregate results and status. OpenAI API retention is separate from app storage.

- Deploy only after the LOGIN_CODE secret is present in the production Worker. Do not expose its value in build logs.
