# Cover Me

**Tailor your resume and write a matching cover letter for any job posting, with an ATS match score.**

Cover Me (cover-me.dev) is an AI resume tailor and cover letter generator for Chrome. It reads the job posting you have open, rewrites your resume around it, writes a cover letter from your real experience, and answers the written questions on the application. It shows an ATS match score with the keywords you're missing, and a check removes any skill or claim your original resume doesn't support. There's a free plan to start.

Cover Me is open source under the MIT license. You can also use your own Claude or OpenAI API key for unlimited use with no account, and your resume then goes only to that AI provider.

<a href="https://www.opensourcealternatives.to/item/cover-me"><img src="https://www.opensourcealternatives.to/badge-osa.svg" alt="As seen on Open Source Alternatives" width="270" height="20"></a>

---

## How it works

1. Open any job posting (LinkedIn, Indeed, Lever, Workday, and more)
2. Click the Cover Me extension icon
3. Hit **Generate Cover Letter** — or **Tailor Resume to Job**
4. Edit, copy, or download as PDF

The extension reads the job description from the page and combines it with your resume. **Generate Cover Letter** produces a tailored, human-sounding letter — no generic templates, no "I am excited to apply." **Tailor Resume to Job** rewrites your resume's wording and skills to match the posting's ATS keywords (without fabricating experience), shows a match score out of 100 with a gap analysis, and exports a clean PDF. Optional toggles let you compact to one page, cut the bullets and skills that don't fit the job, or add a tailored summary.

---

## Tiers

| | BYOK (Free) | Hosted Free | Hosted Pro |
|---|---|---|---|
| Price | Free | Free | $15/month or $35/3 months |
| API key required | Yes (yours) | No | No |
| Generations | Unlimited | 10 to start, then 5/week | Up to 25/day |
| Resume storage | Local only | Encrypted cloud | Encrypted cloud |
| Application board (job title, company, link, posting text, stage) | None | On your account | On your account |
| Letters + tailored resumes | Kept in your browser | Kept in your browser | Synced across devices |
| Privacy | Resume goes only to your AI provider | Resume encrypted at rest | Resume encrypted at rest |

---

## Installation

### Chrome Web Store

[**Install Cover Me**](https://chromewebstore.google.com/detail/cover-me-ai-resume-tailor/bpbnopjgjbimdjjdolhkgimllbgamgpi?utm_source=github&utm_medium=readme) — add it to Chrome in one click.

### Load unpacked (development build)

1. Clone the repo and follow the [Development](#development) setup below
2. Run `pnpm run build`
3. Open `chrome://extensions`
4. Enable **Developer Mode** (toggle, top right)
5. Click **Load unpacked** and select the `extension/dist/` folder

---

## Getting started (BYOK)

### 1. Get an API key

Cover Me supports two AI providers:

**Claude (Anthropic)** — recommended
- Go to [console.anthropic.com](https://console.anthropic.com)
- Create an API key
- Claude Opus writes each letter and Claude Sonnet checks it against your resume — a few cents per letter

**OpenAI**
- Go to [platform.openai.com](https://platform.openai.com)
- Create an API key under API Keys
- GPT-6.1 Sol writes letters and tailors resumes (about the same per-letter cost as Claude Sonnet); GPT-6 Luna parses your resume

### 2. Upload your resume

- Click the extension icon → **Resume** tab
- Upload a Word file (.docx) to keep your own design, or a PDF or TXT file for the Cover Me layout
- The extension extracts the text client-side. A PDF or Word file is kept in your browser, so Cover Me can read it again when its reading improves, and so tailored resumes can be written into a Word file's design (Pro also keeps a Word file in the account, encrypted, for the dashboard). A PDF is never sent to our server. A TXT file isn't kept: its text is the file

### 3. Generate

- Navigate to any job posting
- Click the extension icon
- Click **Generate Cover Letter**, or **Tailor Resume to Job** to produce an ATS-optimized resume with a match score
- Edit the result inline, then copy or download as PDF

If the extension can't detect the job description automatically, use **"Paste a job description instead"** (or **"Wrong job? Paste it"** on the posting card) to enter the details yourself.

---

## Supported job boards

| Platform | Support |
|---|---|
| LinkedIn | Dedicated scraper |
| Indeed | Dedicated scraper |
| Lever | Dedicated scraper |
| Workday | Dedicated scraper |
| BambooHR | Dedicated scraper |
| Terminal | Dedicated scraper |
| Rippling (ats.rippling.com) | Dedicated scraper |
| AppOne (apply.appone.com) | Dedicated scraper |
| Greenhouse | Generic scraper (JSON-LD + ATS selectors) |
| Ashby | Generic scraper |
| Workable | Generic scraper |
| Loxo | Generic scraper (JSON-LD) |
| Any careers page | Generic scraper (heuristic fallback) |

The generic scraper tries these strategies in order: JSON-LD structured data, schema.org microdata, python.org's job board markup, known ATS CSS selectors, then a heuristic that finds the largest heading and text block on the page. If all else fails, use the manual paste option.

---

## Privacy & security

**Your resume is sensitive — here is exactly how it is handled:**

- Text is extracted client-side on upload using pdf.js / mammoth.js. A PDF or Word file is kept in `chrome.storage.local` while your resume or History uses it. A PDF is never sent to our server.
- In BYOK mode, extracted resume text is stored in `chrome.storage.local` on your device. It's sent only to the AI provider whose key you use.
- API calls go directly from the extension to Anthropic or OpenAI using **your key**. Cover Me's servers never see your resume, letters, or key.
- From 1.3.0, once you agree (a notice in the popup, or Settings), the extension sends the address and a copy of the job page you clicked on (most scripts, images, form fields and embedded data removed in the browser; the posting's JSON-LD is kept, and on Rippling the employer's name from the page data) to the `scrape` Edge Function, in every mode. It returns the title, company and description and keeps no copy. Until you agree, or if it can't be reached, the extension reads the page itself.
- Your API key is encrypted at rest using the Web Crypto API (AES-GCM) before being written to `chrome.storage.local`. It is decrypted only at call time and immediately discarded from memory.
- No analytics tools and no third-party SDKs in the extension. On a Cover Me account it tells the `applications` function when the user copies, downloads or edits a letter or tailored resume (which of the two, and the action, nothing else); the server records that as a usage count unless the account opted out. With the user's own key it sends none.

**Permissions used:**

| Permission | Why |
|---|---|
| `storage` | Save resume, API key (encrypted), and letter history locally |
| `activeTab` | Read the job posting on the tab where you clicked the Cover Me icon |
| `sidePanel` | Open Cover Me in Chrome's side panel, so it stays open while you fill in an application |
| `scripting` | Inject the job-posting reader when you click Generate or Tailor |
| `identity` | Continue with Google sign-in (`launchWebAuthFlow` only) |
| `https://api.anthropic.com/*` | Direct API calls for Claude (BYOK only) |
| `https://api.openai.com/*` | Direct API calls for OpenAI (BYOK only) |
| `https://<project>.supabase.co/*` | From 1.3.0, once you agree, reading the job page (every mode); account auth, resume sync, generation and Pro history (hosted mode) |
| `https://*.greenhouse.io/*`, `*.lever.co`, `*.myworkdayjobs.com`, `*.ashbyhq.com`, `*.bamboohr.com`, `*.workable.com` | Read postings that career pages embed from these services, only when you click Generate or Tailor |

From 1.3.0, no `<all_urls>` and no content scripts: the reader is injected only when you click. Earlier versions declared a content script on all sites.

From 1.15.0, Cover Me opens in the side panel and never asks for access to every site. Clicking its icon lets it read the tab it was opened on, on the device, to show the posting; it sends nothing until you click Generate or Tailor. On a page it can't read yet, it says to click the icon, or paste the job.

---

## Development

### Prerequisites

- Node.js 22.13+
- pnpm 10+
- Chrome

### Setup

```bash
git clone https://github.com/TheLinc/cover-me.git
cd cover-me/extension
pnpm install
pnpm rebuild esbuild   # required — pnpm v10 blocks esbuild's postinstall
```

### Dev server (hot reload)

```bash
pnpm dev
```

`pnpm dev` talks to the local Supabase stack, so start it first (see [Local backend](#local-backend-supabase-in-docker)). BYOK mode works without it.

Then load the extension in Chrome:
1. `chrome://extensions` → Enable **Developer Mode**
2. **Load unpacked** → select the `extension/dist/` folder

CRXJS handles hot module replacement. You only need to manually refresh the extension page if you change `manifest.json`.

### Production build

```bash
pnpm run build
```

Output is in `extension/dist/`.

### Local backend (Supabase in Docker)

The hosted tier runs entirely on your machine: Postgres, Auth, the REST API and the Edge Functions. This is the only dev environment. Production changes only when you run `pnpm run deploy:prod`.

You need Docker Desktop running. Then, from `backend/`:

```bash
pnpm install
pnpm start        # first run pulls the Supabase images, a few minutes
pnpm env:local    # writes local env files for the functions, extension and web app
```

`pnpm start` applies every migration and `supabase/seed.sql`, which creates two confirmed accounts: `free@cover-me.test` and `pro@cover-me.test`, both with password `password123`. `pnpm status` prints the local URLs, including Mailpit, which catches signup and password reset emails. Studio (the local dashboard), Realtime and Analytics are turned off in `supabase/config.toml` to keep the stack's memory low; set `[studio] enabled = true` there when you want the dashboard.

Google sign-in is off on the local stack until you add a Google OAuth client for it. Copy `backend/.env.example` to `backend/.env` and follow the comments there: a *Web application* client with redirect URI `http://127.0.0.1:54321/auth/v1/callback`, its ID and secret, and `SUPABASE_AUTH_EXTERNAL_GOOGLE_ENABLED=true`. Then run `pnpm stop`, `pnpm start` and `pnpm env:local`, which turns on the Google buttons in the local extension and web builds.

Then run the apps against it:

```bash
# backend/: add a real ANTHROPIC_API_KEY to supabase/functions/.env first (and the sandbox STRIPE_* values for local checkout)
pnpm functions:serve

# extension/: adds http://127.0.0.1:54321 to host_permissions (production builds don't)
pnpm dev

# web/: Supabase values come from .env.localdb, Stripe keys from .env.local (use test mode)
pnpm dev
# optional; the key pins the Stripe account (the CLI's active one can belong to another project),
# and the :? stops instead of falling back to that account when no key is found. Paste the whsec_ into web/.env.localdb
key=$(grep '^STRIPE_SECRET_KEY=' .env.local | cut -d= -f2- | awk '{print $1}' | tr -d '"\r')
STRIPE_API_KEY="${key:?no STRIPE_SECRET_KEY in .env.local}" stripe listen --forward-to localhost:3100/api/stripe-webhook
```

#### Tests

```bash
pnpm test             # db reset, then database tests, then integration tests
pnpm db:test          # pgTAP tests in supabase/tests/database (RLS, rate limit functions)
pnpm test:functions   # Vitest tests in tests/integration against the served functions
```

The integration tests never call Anthropic. `test:functions` serves the functions with `ANTHROPIC_BASE_URL` pointed at a mock server (`tests/mock-anthropic.ts`), so the letter, parse and streaming tailor paths all run for free. It replaces any running `functions:serve`, so restart that afterwards.

#### Changing the schema

Add a numbered file to `supabase/migrations/` (next is `012_...`), run `pnpm db:reset` to replay everything from scratch, and add or update a test in `supabase/tests/database/`.

#### Deploying

```bash
pnpm run deploy:prod
```

This runs `pnpm test` and stops on a failure. It then lists the pending migrations (a dry run), asks you to type "prod", pushes migrations, and deploys the functions. Migrations go first because new function code can depend on new columns. No database password is needed: the CLI uses your `supabase login`. Flags: `--db-only`, `--functions-only`, `--skip-tests`.

Use `pnpm run`, not `pnpm deploy`. The second is a built-in pnpm command.

#### Gift trial links

```bash
pnpm trial-links 5 --note "reddit launch"          # local stack, prints localhost links
pnpm trial-links 5 --note "reddit launch" --prod   # production, asks you to type "prod"
```

Each link (`/redeem/<code>`) gives one account a free week of Pro with no card, then drops it back to free unless it upgrades. One gift trial per account. `--days` (default 30) is how long an unused link works. The note is stored in `trial_codes`, so redemptions per batch can be counted there. To revoke an unused link, delete its row.

#### Importing job listings

```bash
JOBS_DATABASE_URL=<connection string for the jobs_importer role> pnpm import:jobs
```

`.github/workflows/import-jobs.yml` runs this every day at 16:17 UTC. It fills the `jobs` table with office job postings in the US and Canada from [Stapply](https://stapply.ai)'s free files, updates the ones it has, and removes the ones that closed. `jobs_importer` can only fill the import tables and run the merge. Give it a password with `alter role jobs_importer password '...'` (letters and digits only) and save the connection string, with `?sslmode=require` on the end, as the `JOBS_DATABASE_URL` secret on GitHub.

#### Telling users a site now works

```bash
pnpm notify-site jobs.example.com          # local stack (needs pnpm functions:serve and a RESEND_API_KEY)
pnpm notify-site jobs.example.com --prod   # production, asks you to type "prod"
```

Signed-in users can tick "Email me when it's supported" when they request a site, or later under the thanks line (#195). Once the store build that reads a site is live, run this for each host the board uses (e.g. `boards.greenhouse.io` and `job-boards.greenhouse.io`). Each account waiting on that host gets one email from the `site-watch` function, replying to you, and its request is deleted. A send Resend refused stays for the next run. Requests nobody acts on are deleted after 12 months.

#### Previewing an email before it ships

```bash
RESEND_API_KEY=re_... pnpm email:preview pro-thanks you@example.com
RESEND_API_KEY=re_... pnpm email:preview nudge-no-resume delivered@resend.dev
```

Sends one email through the real Resend, from the real address, built by the same code the function uses. Send it to your own inbox to see how it looks and whether Gmail files it under Primary. `delivered@resend.dev` checks only that Resend accepts it, without touching the domain's reputation. Run it for any change to an email's copy or layout before merging. Their previews have a dead unsubscribe link and no List-Unsubscribe headers.

### Resume quality eval

`extension/eval/` checks the cover letter and resume tailoring prompts against 38 synthetic resumes across 18 industries (business, finance, legal, education, trades, construction, hospitality, retail, logistics, healthcare, engineering, design, government, nonprofit, science, technology, manufacturing, marketing). Every job posting asks for something its resume lacks, so the checks can confirm the output never claims it.

From `extension/`:

```bash
pnpm eval                                   # free: prompt invariants, lint self-tests, fixture integrity
pnpm eval --live --tailor --judge           # resumes only: parse, tailor, integrity checks, and an industry-fit judge
pnpm eval --live --letters --judge          # cover letters only: write, check and fix, then judge against plain Claude
pnpm eval --live --tailor --judge --industry Trades --runs 2
```

Run only the side you changed (`--letters`, `--tailor`, or `--answers` for application-question answers). Letters and resume tailoring share no prompt code. With `--judge`, a letters-only full run is about 610 calls, most of them Opus judge calls, and the quick set's letters are about 95. `scripts/eval-side.sh <base-ref>` prints which side a diff needs.

Live runs go through `claude -p` on your Claude plan, never API credits. For clean outputs, put a token from `claude setup-token` in `extension/eval/.env` as `CLAUDE_CODE_OAUTH_TOKEN=...`. The harness then uses an empty Claude Code config, so your own `CLAUDE.md`, hooks and rules never reach the model. Every output is saved to `eval/reports/results-*.json`.

Each letter is judged against a stored plain-Claude letter for the same case (`eval/plain-claude-letters.json`, from the prompt "Write a cover letter for this job using my resume."). A hiring manager judge and an applicant judge each pick the better letter in both orders, so position bias cancels out, and the applicant also says whether they'd send ours as is, edit it, or write their own. A blind claim check lists every statement the resume doesn't support, and any false or misleading one fails the letter. The AI-likeness score stays as a secondary signal. The report opens with a per-case table of these. `--baseline` fails a drop of 0.25 or more in either judge's average win rate. After a model change, regenerate the stored letters with `pnpm eval:plain --refresh`, commit them, and update both baselines. Until then `--baseline` leaves out the win rates of every case whose stored letter changed. `pnpm eval:plain` alone fills in new cases.

A case fails the run only when every sample of it fails. A case whose samples all failed is written again, up to three samples in all. One that passes on a re-run is listed at the top of the report and as a warning on the run; read those too, because an invented claim there is still real.

A resume fails when the parse doesn't match its answer key, when an integrity check fails (invented skills or numbers, changed titles or dates, dropped certifications, wrong bullet counts), or when the judge scores faithfulness, field fit, relevance or readability at 2/5 or lower. `--baseline` also fails a case whose judge scores drop by a full point against `eval/baseline.json`. Refresh that file with `--update-baseline` after an intended change.

Every live run also times each letter (write, check and fix) and each tailored resume (the tailor call and the checks after it), and the report opens with the median and 90th-percentile wait and the median output tokens. Time follows output tokens, so `--baseline` fails a run whose median output tokens grow 30% or more against the baseline's, or whose median wait grows 50% or more (waits also carry `claude -p` start-up and plan load, so they get more room). After an intended slowdown, save the new times with `--update-timing` (times only) or `--update-baseline` (scores and times). A PR that commits either baseline file fails `scripts/check-quality-refs.mjs` unless it changes a file under `docs/quality/` or a commit message cites a rule id or has a `Rule: none (<reason>)` line. Log the run's numbers in `docs/quality/log.md`. These are plan times, where every step thinks; production skips thinking on the steps at low or medium effort, so its letters are faster than these. The `generate` function logs each step's time in production (`letter write: … ms`).

GitHub Actions runs the free checks on every PR and on master (`.github/workflows/prompt-checks.yml`). `pnpm install` in `extension/` also turns on a pre-push hook (`.githooks/pre-push`) that runs the quickest of them before a branch leaves your machine. The live eval (`.github/workflows/output-eval.yml`, needs a `CLAUDE_CODE_OAUTH_TOKEN` repository secret) runs the 15-case quick set on PRs that change prompt or eval code, and only the sides the diff touches: letters, tailoring, answers to application questions, or a mix. A manual run (Actions > Output eval > Run workflow) runs every case and picks the side the same way unless you choose one. The weekly run is paused during development.

### Project structure

```
cover-me/
├── extension/               # Chrome extension (MV3, React + TypeScript + Vite)
│   ├── src/
│   │   ├── background/      # Service worker — orchestrates generation
│   │   ├── content/         # Content scripts + per-site scrapers
│   │   │   └── scrapers/    # LinkedIn, Indeed, Lever, Workday, generic
│   │   ├── lib/             # Shared utilities
│   │   │   ├── ai/          # Cover-letter + resume-tailor prompts, Claude/OpenAI clients, resume parsing
│   │   │   ├── auth.ts      # Supabase auth + backend API helpers
│   │   │   ├── crypto.ts    # AES-GCM key encryption/decryption
│   │   │   ├── pdf/         # Cover letter and tailored resume PDFs (jsPDF); copied to web/lib/pdf and the backend by scripts/sync-pdf.mjs, so edit them here
│   │   │   ├── resume-parser.ts
│   │   │   └── storage.ts   # chrome.storage.local helpers
│   │   ├── popup/           # React UI
│   │   │   ├── pages/       # Generate, Resume, Settings, History
│   │   │   └── components/  # Nav
│   │   └── types/
│   ├── manifest.json
│   └── vite.config.ts
├── web/                     # Next.js landing page + user dashboard (Vercel)
│   ├── app/
│   │   ├── page.tsx         # Landing page
│   │   ├── dashboard/       # User dashboard (usage, upgrade, billing portal)
│   │   ├── auth/            # Sign in / sign up / password reset
│   │   ├── privacy/
│   │   ├── terms/
│   │   ├── support/
│   │   ├── about/
│   │   ├── upgraded/        # Stripe Checkout success page
│   │   ├── redeem/          # Gift trial links: a free week of Pro (pnpm trial-links)
│   │   └── api/             # stripe-webhook (checkout and portal live in the billing Edge Function)
│   └── lib/
└── backend/                 # Supabase Edge Functions + DB migrations
    └── supabase/
        ├── functions/
        │   ├── generate/     # Cover letter: JWT auth → rate limit → resume fetch → write, check, fix (Opus writes and fixes, Sonnet checks, _shared/letter.ts)
        │   ├── tailor/       # Resume tailoring: same flow → Claude (Sonnet) → tailored resume + ATS score
        │   ├── resume/       # GET / POST / DELETE encrypted resume
        │   ├── letters/      # GET / POST / DELETE cover letter history (Pro)
        │   ├── applications/ # GET / DELETE job applications w/ nested letters + tailored resumes, or one of those files (Pro)
        │   ├── billing/      # Stripe Checkout, billing portal, ending a plan, and gift trial redemption for the extension and dashboard
        │   ├── scrape/       # Reads the job from page HTML; no account, rate-limited per IP (HMAC, never the IP)
        │   └── _shared/      # CORS helpers, AES-GCM encrypt/decrypt, scrapers/ (copy of the extension's)
        └── migrations/      # Postgres schema + RLS policies
```

### Tech stack

| Layer | Choice |
|---|---|
| Extension | React 18 + TypeScript + Vite + CRXJS |
| PDF parsing | pdf.js (client-side) |
| DOCX parsing | mammoth.js (client-side) |
| PDF generation | jsPDF |
| Key encryption | Web Crypto API (AES-GCM) |
| Backend | Supabase (Auth + Postgres + Edge Functions) |
| Web dashboard | Next.js on Vercel |
| Payments | Stripe |
| AI — hosted | Claude (Anthropic) — Opus for writing cover letters, Sonnet for checking them and for resume tailoring |
| AI — BYOK | Claude or OpenAI, user's choice |

---

## Architecture

```
Job page (content script, injected on click)
  → once the user agrees, snapshots the page (open shadow roots kept, scripts other than JSON-LD and media stripped; on Rippling only the employer's name is kept from the page data)
  → also runs the bundled scrapers, as the offline fallback
  → sends both to the service worker

Service worker
  → if the user agreed, posts the snapshots to the scrape Edge Function, which runs the same
    scrapers (copied from the extension) and returns the job; a fix to a
    board's scraper ships by deploying the function
  → falls back to the bundled result if the function can't read it or
    can't be reached
  → then generates from the job:
  ├── BYOK mode
  │     → decrypts API key from chrome.storage.local
  │     → fetches resume text from chrome.storage.local
  │     → calls Claude / OpenAI directly with user's key
  │
  └── Hosted mode
        → sends JWT + job data to Supabase Edge Function
        → Edge Function: verifies JWT, checks rate limit,
          fetches encrypted resume, decrypts, calls Claude,
          returns letter (generate) or tailored resume +
          ATS match score (tailor)
        → Pro users: result also saved to backend history

The same two paths serve both features: "Generate Cover Letter"
(generate) and "Tailor Resume to Job" (tailor).

Popup (React)
  → displays editable letter, or tailored resume + ATS score/gaps
  → copy to clipboard / download PDF
  → history page syncs from backend for Pro users
```

---

## Self-hosting

The full backend is open source and self-hostable. You need a Supabase project, a Stripe account, and an Anthropic API key.

### 1. Fork and clone

```bash
git clone https://github.com/<your-fork>/cover-me.git
cd cover-me
```

### 2. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Note your **Project URL** and **anon (public) key** from *Project Settings → API*
3. Note your **service role key** from the same page (keep this secret)

Install the Supabase CLI if you haven't already:

```bash
npm install -g supabase
```

Link the CLI to your project:

```bash
cd backend
supabase login
supabase link --project-ref <your-project-ref>
```

### 3. Run database migrations

```bash
supabase db push
```

This applies all migrations in `backend/supabase/migrations/` in order, creating the `users`, `rate_limits`, `resumes`, and `cover_letters` tables with RLS policies.

Alternatively, run each `.sql` file manually in the Supabase SQL editor.

### 4. Generate an encryption key

The backend uses AES-256-GCM to encrypt resumes, cover letters and posting descriptions at rest. Generate a 32-byte key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Save this value — you'll need it for both the Edge Function secrets and cannot change it after data is written.

### 5. Set Edge Function secrets

```bash
supabase secrets set SERVICE_KEY=<service-role-key>
supabase secrets set ANTHROPIC_API_KEY=<your-anthropic-key>
supabase secrets set ENCRYPTION_KEY=<64-char-hex-from-step-4>
supabase secrets set STRIPE_SECRET_KEY=sk_live_...
supabase secrets set STRIPE_PRO_PRICE_ID=price_... STRIPE_PRO_QUARTERLY_PRICE_ID=price_...
supabase secrets set SITE_URL=https://your-domain.com
```

`SERVICE_KEY` and `STRIPE_*` are only used in the Edge Functions and the web webhook route. They never reach the client. The `billing` function uses `STRIPE_PRO_PRICE_ID` ($15/month) and `STRIPE_PRO_QUARTERLY_PRICE_ID` ($35 every 3 months) for checkout and `SITE_URL` for Stripe's return pages.

### 6. Deploy Edge Functions

```bash
supabase functions deploy generate
supabase functions deploy tailor
supabase functions deploy resume
supabase functions deploy letters
supabase functions deploy applications
supabase functions deploy experience
supabase functions deploy billing
supabase functions deploy email-preferences
supabase functions deploy nudge
supabase functions deploy install-link
supabase functions deploy pro-thanks
supabase functions deploy support
supabase functions deploy scrape
supabase functions deploy site-request
supabase functions deploy extension-removed
```

The database calls `nudge` at 15:00 UTC every day (the `signup-reminder` job in migration 041). It reads the address and the secret from Supabase Vault, so add both once in the SQL editor:

```sql
select vault.create_secret('https://<project>.supabase.co/functions/v1/nudge', 'nudge_url');
select vault.create_secret('<the NUDGE_SECRET value>', 'nudge_secret');
```

`select * from cron.job_run_details order by start_time desc limit 5` shows when it ran, and `select * from net._http_response order by created desc limit 5` shows what `nudge` answered, for about six hours.

### 7. Set up Stripe

1. Create a Stripe account at [stripe.com](https://stripe.com)
2. In the Stripe dashboard, create a **Product** (e.g. "Cover Me Pro") with two recurring prices, **$15/month** and **$35 every 3 months**
3. Copy the **Price ID** (starts with `price_...`)
4. Create a **webhook** pointing to `https://<your-web-url>/api/stripe-webhook` with these events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
5. Copy the **webhook signing secret** (starts with `whsec_...`)
6. In **Settings > Billing > Customer portal**, turn on **Pause subscriptions** with durations of 1, 2 and 3 months. Customers can only pause subscriptions in [flexible billing mode](https://docs.stripe.com/billing/subscriptions/billing-mode), the default on Stripe API version `2025-09-30.clover` and later
7. In **Settings > Billing > Subscriptions and emails**, turn on **Send emails about upcoming renewals**
8. In **Settings > Billing > Customer portal > Cancellations**, edit the survey and add the custom reason **I got a new job**, worded exactly like that. The webhook saves it as a hire

For local testing, use the [Stripe CLI](https://stripe.com/docs/stripe-cli). Pass your test-mode secret key so the listener uses your account, whichever one the CLI last signed in to:

```bash
STRIPE_API_KEY=sk_test_... stripe listen --forward-to localhost:3100/api/stripe-webhook
```

### 8. Configure the web dashboard

Create `web/.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<anon-key>
SUPABASE_SERVICE_KEY=<service-role-key>
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
PRO_THANKS_SECRET=<same as the pro-thanks function secret>
NEXT_PUBLIC_SITE_URL=https://your-domain.com
```

Run locally:

```bash
cd web
pnpm install
pnpm dev
```

Or deploy to Vercel — set the same variables in *Project Settings → Environment Variables* and set the root directory to `web/`.

### 9. Configure the extension

Create `extension/.env`:

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<anon-key>
VITE_WEB_URL=https://your-domain.com
```

(Local development uses `extension/.env.localdb` instead, which `pnpm env:local` in `backend/` writes. `pnpm dev` and `pnpm build:local` load it; `pnpm run build` always uses `extension/.env`.)

Rebuild the extension:

```bash
cd extension
pnpm run build
```

Load `extension/dist/` as an unpacked extension in Chrome. The hosted tier will now point to your own Supabase project and web dashboard.

### 10. Google sign-in (optional)

Email and password sign-in works without this. To turn on "Continue with Google":

1. In the **Google Cloud Console**, go to *APIs & Services → Credentials → Create OAuth client ID → Web application*.
   - Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`.
   - On the OAuth consent screen, request only the `openid`, `email` and `profile` scopes.
2. In the **Supabase dashboard**, go to *Authentication → Providers → Google*. Enable it and paste the client ID and secret.
3. Under *Authentication → URL Configuration → Redirect URLs*, add:
   - `https://<your-extension-id>.chromiumapp.org/`, your extension's ID (`chrome.identity.getRedirectURL()` in its service-worker console prints it). Add each ID exactly. A `*.chromiumapp.org` wildcard would let any extension receive your users' sessions.
   - `https://your-domain.com/auth` and `https://your-domain.com/auth?**` for the website.
4. Set `VITE_GOOGLE_SIGNIN=1` in `extension/.env` and rebuild, and `NEXT_PUBLIC_GOOGLE_SIGNIN=1` for the web dashboard, then redeploy it (Next.js reads `NEXT_PUBLIC_` variables at build time). Both buttons stay hidden until then.

Turn on the website's button only once users have an extension build with Google sign-in. Someone who signs up on the website with Google has no password, so an older build that offers only email sign-in can't sign them in.

### Environment variable reference

**Edge Functions** (set via `supabase secrets set`):

| Variable | Description |
|---|---|
| `SERVICE_KEY` | Supabase secret key (in production, the one named `edge_functions`: `pnpm notify-site --prod` sends that one to `site-watch`) |
| `ANTHROPIC_API_KEY` | Your Anthropic API key |
| `ENCRYPTION_KEY` | 64-char hex string (32 bytes) for AES-256-GCM |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_PRO_PRICE_ID` | Stripe price ID for Pro, $15/month (checkout) |
| `STRIPE_PRO_QUARTERLY_PRICE_ID` | Stripe price ID for Pro, $35 every 3 months (checkout) |
| `SITE_URL` | Your web dashboard URL (Stripe return pages, unsubscribe links, the Settings link in the Pro thank-you email) |
| `EMAIL_TOKEN_SECRET` | Signs unsubscribe links. Never change it: links already sent would stop working |
| `NUDGE_SECRET` | The `signup-reminder` cron job calls `nudge` with it. Keep the same value in Supabase Vault as `nudge_secret` (see above) |
| `NUDGE_ENABLED` | `true` to let `nudge` send the next-day reminder; anything else sends nothing |
| `PRO_THANKS_SECRET` | Shared with the web app's `PRO_THANKS_SECRET`; the Stripe webhook calls `pro-thanks` with it. Any long random string, e.g. `openssl rand -hex 32` |
| `RESEND_API_KEY` | Resend API key, for the install link (`install-link`), the next-day reminder (`nudge`), the thank-you to new Pro subscribers (`pro-thanks`), the dashboard's support form (`support` answers 503 without it) and `site-watch`'s emails |
| `POSTHOG_KEY` | PostHog project token for server-side counts (`tailor_run`, `letter_generated`, `output_used`, `rating_ask`, `resume_upload`, `scrape_failed`, `answer_generated`, `answer_limit_hit`) and the extension's site requests and bug reports. Optional: without it nothing is sent |
| `POSTHOG_SITE_SURVEY_ID` | ID of a PostHog survey in API mode with three open-text questions: type, site, page URL. `site-request` records the extension's "Request this site" and "Report bug" presses there; without it they're accepted and dropped |
| `SENTRY_DSN` | DSN of the Sentry project for the functions' errors. Set it only in production: every event is tagged `production`. Reports carry the error with URLs, emails, quoted text and IDs removed, the function and the account ID. `scrape`, `site-request` and `ats-check` send none. Optional: without it errors are only logged |

**Web dashboard** (`web/.env.local`):

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase anon key |
| `SUPABASE_SERVICE_KEY` | Supabase service role key (server-side only) |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `PRO_THANKS_SECRET` | Same value as the `pro-thanks` function's secret; without it new subscribers get no thank-you email |
| `NEXT_PUBLIC_SITE_URL` | Your web dashboard URL |
| `NEXT_PUBLIC_GOOGLE_SIGNIN` | `1` shows "Continue with Google" (after step 10) |

**Extension** (`extension/.env`; local development uses `extension/.env.localdb`, written by `pnpm env:local`):

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase anon key |
| `VITE_WEB_URL` | Your web dashboard URL (for auth redirects) |
| `VITE_GOOGLE_SIGNIN` | `1` shows "Continue with Google" (after step 10) |

---

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before you start: bug fixes and scrapers can go straight to a PR, and anything else starts with an issue.

New job board scrapers follow the pattern in `extension/src/content/scrapers/`. Dedicated Greenhouse and Ashby scrapers are especially welcome.

---

## Roadmap

- [x] BYOK MVP — Chrome extension, local storage, Claude + OpenAI
- [x] Manual paste fallback
- [x] Cover letter history + PDF download
- [x] Editable output
- [x] LinkedIn, Indeed, Lever, Workday scrapers
- [x] Hosted free tier — Supabase auth + backend proxy + rate limiting
- [x] Stripe paid tier — Checkout, webhooks, billing portal
- [x] Web dashboard — landing page, user dashboard, auth flow
- [x] Cover letter history sync for Pro users (cross-device)
- [x] Resume tailoring — AI optimizes your resume for each job posting with an ATS match score, exports as PDF
- [x] Application history — cover letters + tailored resumes grouped by job, synced for Pro
- [x] Application board: every hosted account's jobs by stage on the dashboard (documents stay Pro)
- [x] Chrome Web Store release
- [ ] Tailored resume history stored locally (BYOK/Free)
- [ ] Prompt tuning based on real usage
- [ ] Firefox support (polyfill already in place)

---

## Like Cover Me?

- [Rate it on the Chrome Web Store](https://chromewebstore.google.com/detail/cover-me-ai-resume-tailor/bpbnopjgjbimdjjdolhkgimllbgamgpi/reviews?utm_source=github&utm_medium=readme)
- Review it on [AlternativeTo](https://alternativeto.net/software/cover-me/about/) or [SaaSHub](https://www.saashub.com/cover-me-dev)
- Star this repo

---

## License

MIT — see [LICENSE](LICENSE).

The extension code is free to use, modify, and self-host. If you build something with it, a star or a mention is appreciated but not required.
