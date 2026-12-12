# Benchmark competitors

`competitors.json` lists the tools the benchmark in #556 tests Cover Me against. A tool enters only the tests for what it makes.

The list is the competitors tracked for the Cover Me project in ChatFeatured, plus plain Claude and plain Gemini, which ChatFeatured doesn't track.

## Fields

| Field | Meaning |
|---|---|
| `name` | The name ChatFeatured uses, so the two lists compare by name. |
| `website` | The domain whose pages were checked. |
| `inChatFeatured` | `false` only for Claude and Gemini. |
| `tier` | 1 runs all 40 test cases. 2 runs the 15-case subset. Set by #556. |
| `letters` | Whether the product writes a cover letter from a resume and a posting, on any plan. |
| `resumes` | Whether the product rewrites a resume for a posting, on any plan. A keyword report alone doesn't count. |
| `freeTier` | What the free plan allows for letters and for resumes, per account. `none` means a paid plan is needed. |
| `accounts` | What each test account has left, keyed by account letter (see below). Chat tools have none. |
| `method` | How a benchmark run makes the output: web app, browser extension or chat, and where in the product. |
| `pdfUpload` | Whether the product takes the resume as a PDF upload, and where. Every run gives each tool a PDF. |
| `pdfExport` | Whether a free user can download the letter and the resume as a PDF. |
| `trial` | Any free trial, trial credits or paid trial, what it costs and how long it lasts. |
| `multipleAccounts` | Whether the terms let one person use more than one account (`allowed`), the terms page read, its date, and the clause. |
| `signedIn` | Whether the developer's browser was signed in to the product on the check date, with account A unless `accounts` says otherwise. |
| `checked` | The date the entry was last checked against the product. |
| `notes` | Anything that changes how outputs must be made. |
| `sources` | The product's own pages the entry rests on. |

`letters`, `resumes`, `pdfExport`, `pdfUpload.accepted`, `multipleAccounts.allowed` and `signedIn` hold `true`, `false` or `"unverified"`. Unverified means the product's own pages and UI didn't settle it. Review sites and other vendors' posts don't count as sources.

## Test accounts

The runs use three Google sign-ins, called test account A, B and C here. A is the shared test account. B and C are the developer's extra accounts, used only on tools whose terms allow more than one account per person. Where the terms forbid it, or bar getting past a usage limit, only A is used. Which address is which letter is kept off the repo.

When a run spends a free generation, update that account's entry. Teal's free credits and Resume Worded's free letter are once per account and don't come back. Jobright runs on B and C. The developer's personal Jobright account holds their real job search: never use it for a run, never upload a persona to it, and sign it back in after each run.

## Keeping it in step with ChatFeatured

1. In the ChatFeatured MCP, call `get_context`, then `competitors_read` with `competitors.list` for the Cover Me project.
2. Compare its names with every entry where `inChatFeatured` is `true`.
3. Add a new competitor with every field filled from its own pages, and give it tier 2 unless the owner says otherwise. Leave a dropped competitor in the file until the owner decides, since published results may cite it.
4. Set `checked` to the day you looked.

Recheck every entry before a published run.

Never write the test account's email address, any login or any account ID in this folder. The repo is public.
