# Feature map

Site features under the names a visitor would use, with the route and how to reach each one.

## Guides

- Guides index: `/guides`. Nav, Guides. A card for every entry in `lib/guides.ts` and every markdown guide, newest update first.
- Guide page: `/guides/<slug>`. From a card on the index. The layout is `components/site/GuideArticle.tsx`.
- Markdown guide: `/guides/<slug>` for each `content/guides/<slug>.md`, which ChatFeatured adds through a pull request. Same layout, card and sitemap entry as a hand-written guide, with a section and contents entry per H2 (`app/guides/[slug]/page.tsx`, `lib/markdown-guides.ts`).
- Tool reviews: `/guides/aiapply-review`, `/guides/jobscan-review`, `/guides/teal-review`, `/guides/jobright-review` (with a Jobright vs Simplify section), `/guides/careerflow-review` (with a Careerflow vs Teal section). The old `/guides/cover-me-vs-aiapply`, `-jobscan` and `-teal` addresses redirect here with a 308 (`next.config.ts`).
- Tested comparison: `/guides/best-ai-for-resume-tailoring`. Eight AI tools were given three resumes that lacked what the posting asked for, scored blind for made-up claims, with each tool's free limits and prices and their sources. Linked from the Jobscan and Teal reviews and the ChatGPT resume prompts guide.
- Cover letter tools list: `/guides/best-ai-cover-letter-generators`. Which AI cover letter tools are best and which of 19 are free, with the study's picks and the November test of eight tools on one made-up resume. Linked from the ChatGPT cover letter prompts guide, ChatGPT vs Cover Me, the Jobscan review and the study.
- Comparisons: `/guides/cover-me-vs-chatgpt`, `/guides/cover-me-vs-rezi`.
- Alternatives lists: `/guides/free-jobscan-alternatives`, `/guides/teal-alternatives`, `/guides/simplify-copilot-alternatives`.
- Free ATS resume checkers list: `/guides/best-free-ats-resume-checkers`. Eleven checkers compared on free limits, account rules and results, each limit linked to its source. Linked from the ATS resume checker and the free Jobscan alternatives guide.
- Chrome extensions list: `/guides/best-chrome-extensions-for-job-applications`. Nine job-seeker extensions sorted by job (autofill, tracking, tailoring and cover letters, keyword checks), with each maker's sources. Linked from the Jobright review and the free Jobscan alternatives guide.
- Cover letter study: `/guides/ai-cover-letter-tools-judged-by-ai`. 34 letters from eight tools for the same four jobs, compared by three AI judges in two rounds; the letters, resumes, job ads and judge answers are in `public/guides/ai-cover-letter-tools-judged-by-ai/`. Linked from the cover letter tools list, the Chrome extensions list and the Teal review.
- ChatGPT vs Claude test: `/guides/chatgpt-vs-claude-for-resume-tailoring`. Six resumes tailored by each chatbot and by Cover Me, judged blind; the prompts and replies are in `public/guides/chatgpt-vs-claude-for-resume-tailoring/`. Linked from the resume tailoring test and the ChatGPT resume prompts.
- ChatGPT prompt guides: `/guides/chatgpt-resume-prompts`, `/guides/chatgpt-cover-letter-prompts`. Linked from the footer, the tailoring guide, the ATS score guide and the ATS resume checker.
- Application questions guide: `/guides/how-to-answer-job-application-questions`. Five common written questions with a sample answer each, and a section on drafting answers with the right-click menu. Linked from the tailoring guide and the ChatGPT cover letter prompts guide.
- Workday application status guide: `/guides/workday-application-status`. What Submitted, In Progress, Completed and Withdrew mean, sourced from HR guides and Workday's manual. Linked from `/for/workday` through the board's `related` field in `lib/boards.ts`.
- Master resume guide: `/guides/master-resume`. What to put in a master resume, how long it can be, and how tailoring and "Compact to one page" cut it, with a tested run of a made-up resume. Linked from the homepage FAQ, the "Upload everything you've done" card in the features block, and the tailoring guide. `lib/guides.test.ts` fails when the character limit, page limits or skill counts it states drift from the extension code.
- Work search log guide: `/guides/unemployment-work-search-log`. The proposed federal rule on weekly work search activities, how to comment on it, and what every state and DC asks for now. The free weekly log is `components/site/WorkSearchLog.tsx`. Choosing a state shows the boxes that state asks for, from `lib/work-search-states.ts`: entries stay in localStorage, one week shows at a time, and a week prints or downloads as CSV. Linked from the tracking step of the layoff tools guide (#542).
- Greenhouse application status guide: `/guides/greenhouse-application-status`. What Active, Inactive, Not sharing updates and the MyGreenhouse stages mean, quoted from Greenhouse's help pages. Linked from `/for/greenhouse` through the board's `related` field and from the Workday status guide.

## Tools

- Free ATS resume checker: `/ats-checker`. Nav, footer, and links from the guides. No account needed; the page is `components/site/AtsChecker.tsx`. A Cloudflare Turnstile bot check runs before the AI check (`lib/ats-checker/turnstile.ts`); when it fails, the result is a word match with "The AI check couldn't run."
- Resume keywords by job: `/resume-keywords`, and a page per role at `/resume-keywords/<role>` (such as `/resume-keywords/sales`). Footer, Guides column. Copy per role in `lib/roles.ts`; the counts come from `lib/role-keywords.json`, written by hand-run `scripts/role-keywords.mjs`.

## Home

- Homepage: `/`. The hero's install button, the "How it works" story with its bottom dock, Pricing (`#pricing`) and the closing section (`#get-started`).
- Features: the block after the real recordings (`#features`, nav Features). Five picture cards, most of which play a short animation once on scroll, then a list of the other features (`components/landing/Features.tsx`). The application questions tile is `#answers`, linked from the footer and the extension's "New" banner.
- Hero line: the small line under the hero's install button, with the free plan's limits (`components/landing/Hero.tsx`).
- Questions: the homepage FAQ above the closing section, each answer folded open on click (`components/landing/Faq.tsx`, questions and answers in `content.ts`).
- Privacy panel: the dark "Your resume stays yours" band above Pricing, with its own key / account switch and the "For developers" note (`components/landing/PrivacyBand.tsx`, facts in `privacy-modes.ts`).
- Chrome extension page: `/chrome-extension`. Footer, Product, "Chrome extension"; "resume tailor Chrome extension" links on `/for`, `/for/<board>`, and the Chrome extensions and resume tailoring guides. What the extension does on a posting, who it's for, the date it was updated and the current extension version, the real recordings, why not just paste into ChatGPT, the November 26, 2026 made-up-skills test, the job sites it reads, what it can read in plain words, the install box and its own questions (`app/chrome-extension/page.tsx`).
- Supported job sites: `/for`. Every site the extension reads, from `SUPPORTED_SITES` in `lib/boards.ts`, linking the ones with a page. Homepage job-site strip, "See all supported job sites".
- Job board pages: `/for/<board>` (such as `/for/linkedin`). Linked from `/for`, the guides and search. One page per board in `lib/boards.ts`.

## Install from a phone

- Sign up on a phone: on a touch screen, the hero, nav, dock, pricing, closing, guide, `/for` and `/for/<board>` install buttons, and the ATS checker's, become "Create a free account" ("Sign up free" in the nav and dock) (`PhoneSignUp` in `components/site/SendToComputer.tsx`). It opens `/auth?view=signup&from=phone`, which says Cover Me installs on a computer and that the install link comes by email. A signed-in visitor sees "Dashboard" in the nav and dock instead.
- Send to computer: the phone sign-up form's "Rather not sign up?" link. It opens the share sheet, or an email when there's none, with a link to the homepage tagged `utm_campaign=signup-phone-send`.
- Next: your computer: the card at the top of the dashboard on a touch screen, until the account generates something (`app/dashboard/NextComputer.tsx`). A new account's first visit emails the install link (`backend/supabase/functions/install-link`), and "Send it again" sends it up to three more times. Go Pro is hidden until then, unless the visitor chose Pro (`/dashboard?upgrade=1`).
- Install link: `/install`, from the install email and the next-day reminder. On a computer it goes to the Chrome Web Store; on a touch screen it says to open it on a computer. PostHog counts each open as `install_link_opened`, with the device and which email.
- Phone homepage: "Works on your computer, in Chrome" above the hero's button, and "Check my resume against a job" beside it, to `/ats-checker`.
- Return banner: that link opened on a computer shows "Sent from your phone?" under the header of any marketing page, with an install button.

## Site header

- Header: every marketing page (`components/site/SiteNav.tsx`). "Sign in" goes to `/auth`. A signed-in browser sees "Dashboard" there instead, to `/dashboard`. Phones get the same links from the menu button.

## Sign in

- Sign in and sign up: `/auth`. Header, Sign in, or the footer's Sign in and Upgrade to Pro (`/auth?plan=pro`). Already signed in, it shows "You're signed in." and goes to the dashboard (`/dashboard?upgrade=1` with `plan=pro`, or the `next` path).
- Confirm a new account with its code: `/auth?view=signup`, Create free account, or Sign in with an address that was never confirmed (which sends a new code). "Check your inbox." asks for the 6-digit code from the confirmation email in six boxes (`app/auth/ConfirmCode.tsx`), with Confirm off until all six are in and "Send a new code" after a minute. The right code opens the dashboard (`/dashboard?upgrade=1` with `plan=pro`, or the `next` path). The email has no link, so a mail scanner can't use up the code (#550). `pnpm e2e:signup` in extension/ covers both forms and a password reset (#534).
- Signed in from the extension: `/auth/extension?next=<dashboard path>`. From the extension's Dashboard links. The page asks the extension (`NEXT_PUBLIC_EXTENSION_ID`, the store ID by default) for the one-time token it fetched for this tab; a signed-out browser signs in with it, then opens `next`. A browser already signed in just opens `next`.

## Account

- Dashboard: `/dashboard`. After sign-in, or Nav, Dashboard. Each application card starts with the employer's logo saved with the job, or the company's first letter when there's none or it no longer loads, such as an expired signed-in LinkedIn address (`app/dashboard/applications/CompanyLogo.tsx`, #427). The Plan tile shows a gift trial's end, or a paid plan's first payment, coming pause or last day (`lib/stripe-plan.ts`), with Manage billing (opens the Stripe portal). A paused plan shows "Pro is paused until <date>" with Manage billing instead of the upgrade buttons. "I got the job" beside it asks first and points anyone who only wants to cancel to Manage billing. Then it saves the date (`users.got_job_at`), stops the renewal (or ends a paused plan now), congratulates, and asks for a Chrome Web Store rating (`GotTheJob.tsx`, #543). Settings has the same button. Picking "I got a new job" on Stripe's cancel page saves the date too (`app/api/stripe-webhook/route.ts`). A notice from `lib/notices.ts` shows under the greeting, sent with the page so nothing moves under a click (`e2e/dashboard-notice.e2e.ts`), until it's closed on this device (a `cm-notice-closed-<id>` cookie) or until 00:00 UTC on its `until` date. A new ID shows again to people who closed an older one. With several open, the last entry wins.
- Applications: `/dashboard/applications`. Nav, Applications. "Add a job" beside the search opens a form for a job applied to without the extension: title, company, an optional link, the date, the stage and an optional job description of up to 15,000 characters (`AddJob.tsx`, #661). Free and Pro, up to 100 a day. A link already in the list is refused with the name of the job it belongs to. Opening a job shows its sheet (`ApplicationDetailsSheet.tsx`), laid out like a ticket: the employer's logo, title and stage menu at the top (Delete is in the three-dot menu), its letters and resumes as attachments, then the posting's text as it was when the first one was written, or as the user pasted it in. The top stays in view while the rest scrolls, except on a screen under 500px high. An attachment opens in place, with Download beside it (a resume's asks PDF or Word) and a trash button that asks, then deletes that one file; the job stays when its last file goes. The newest of each kind shows, and "Show N older" adds the rest. A job saved without its posting text opens its first attachment instead. Free accounts get one row in place of the attachments that says where their documents are, or how many the account kept from when it had Pro (`Documents.tsx`, #546). The same sheet opens from Recent applications on the dashboard.
- Settings: `/dashboard/settings`. Account menu, Settings. The Plan section shows Pro with a Trial, Active, Paused or Ending pill, the next date (trial end, first payment, renewal, pause, restart or end) from Stripe, Manage billing (opens the Stripe portal) and "I got the job".
- Your experience: `/dashboard/experience`. No link yet, and it answers 404 in production (`experienceOpen` in `lib/experience.ts`), so open it by address in a local or preview build. "Add a skill" opens a pop-up: the skill, then where they used it (any jobs, or something outside a job that they name), then what they did there. "Jobs keep asking for this" asks one yes or no question at a time, and a yes asks where in the same card. "What you've done" has a white card per job or outside place with the skills added to it. The gray strip on a card opens the lines already on their resumes, named by resume, which can't be edited here. Skills with no place are under "Not tied to a job yet", and "You said no to" keeps the noes with Ask again. Saves go through `app/api/experience/route.ts` to `backend/supabase/functions/experience` (#680).
- Sign out: Account menu (the avatar, top right), Sign out. Ends this browser's session only: the extension and other computers stay signed in (#420). Lands on `/`, or on the redeem page's own link.

## Pages reached from outside links

These have the logo-only header (`components/site/LogoHeader.tsx`), which lines up with the site nav.

- Gift week of Pro: `/redeem/<code>`. From a gift trial link (`pnpm trial-links`). Signed out it asks to sign in; signed in it shows the site nav and a "Start my free week" button.
- Uninstall survey: `/uninstalled`. Chrome opens it after the extension is removed.
- Unsubscribe: `/unsubscribe`. The unsubscribe link in non-account emails.
- Upgraded: `/upgraded`. Stripe Checkout's return page after paying.
