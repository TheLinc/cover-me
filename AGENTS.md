# Notes for coding agents

Write a comment only when the code can't say why, and link the ticket, PR or ADR that holds the reason (`#123`, a URL, `docs/adr/`). Delete a comment that says what the code does. A ticket number doesn't make it necessary.

Before you change how letters, resumes or answers are written or judged (a prompt, a lint list, an eval check or a benchmark question), read `docs/quality/README.md`. Each change cites the rule it serves. New research goes into that folder with its sources, not only into a prompt. Tests, tuning and benchmark runs follow `docs/quality/process.md` and are logged in `docs/quality/log.md`.

`scripts/check-comments.mjs` fails CI on unlinked comments in every file a pull request changes, old ones included. `pnpm lint` in `extension/` or `web/` runs ESLint and then this check on your working tree.
