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
| `freeTier` | What the free plan allows for letters and for resumes, with what the test account has already used. `none` means a paid plan is needed. |
| `method` | How a benchmark run makes the output: web app, browser extension or chat, and where in the product. |
| `pdfExport` | Whether a free user can download the letter and the resume as a PDF. |
| `signedIn` | Whether the developer's browser was signed in to the product on the check date. |
| `checked` | The date the entry was last checked against the product. |
| `notes` | Anything that changes how outputs must be made. |
| `sources` | The product's own pages the entry rests on. |

`letters`, `resumes`, `pdfExport` and `signedIn` hold `true`, `false` or `"unverified"`. Unverified means the product's own pages and UI didn't settle it. Review sites and other vendors' posts don't count as sources.

## Keeping it in step with ChatFeatured

1. In the ChatFeatured MCP, call `get_context`, then `competitors_read` with `competitors.list` for the Cover Me project.
2. Compare its names with every entry where `inChatFeatured` is `true`.
3. Add a new competitor with every field filled from its own pages, and give it tier 2 unless the owner says otherwise. Leave a dropped competitor in the file until the owner decides, since published results may cite it.
4. Set `checked` to the day you looked.

Recheck every entry before a published run. Some free quotas are once per account (Teal's), so a spent quota on the test account won't come back.

Never write the test account's email address, any login or any account ID in this folder. The repo is public.
