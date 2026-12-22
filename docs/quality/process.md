# How testing and improvement work

Every change to how Cover Me writes, and every test of it, follows this file, so results from different agents and different days can be compared and published. If a step here can't be followed, stop and ask the owner. Don't work around it.

There are three kinds of work. Each one leaves a record in a fixed place.

| Work | What it is | Where the record goes |
| --- | --- | --- |
| Research | Finding what good looks like | A rule in `letters.md`, `resumes.md`, `ats.md` or `ai-tells.md`, plus a `log.md` entry |
| Tuning | Changing a prompt, lint list, check or score | One PR per change, plus a `log.md` entry with the result |
| Benchmark | Comparing Cover Me with other tools | A run folder in `benchmark/runs/`, plus a `log.md` entry |

## Research

Follow the README: tiers, owner decisions, myths, and a "Date checked" line. A research session that changes nothing still gets a log entry, so the next agent doesn't repeat it.

## Tuning

1. **One change per PR.** The PR names the rule it serves (`R9`, `L4`, `T12`, `A7`) and says what it expects to improve, before any result is in. CI checks this. `scripts/check-quality-refs.mjs` fails a PR that changes a prompt, lint, ATS score, eval check, eval baseline or benchmark judge unless a commit message cites a rule id or the PR updates `docs/quality/`. A change with no effect on output, such as a rename, says so in a commit message line: `Rule: none (<reason>)`.
2. **Every PR runs the quick eval in CI.** That's the extension eval's quick set of 15 cases on the Claude plan, through `claude -p`, never the API. A case that fails is written again, up to three samples, and fails the run only when all of them fail. A failing case is fixed, or explained in the PR, before merge. A case that failed once and then passed is listed in the report: read it, and treat an invented claim in it as a failure.
3. **A change meant to win the benchmark also runs on the dev set.** Use the free judges and record, before and after:
   - wins per judge family;
   - invented claims;
   - mechanical check failures;
   - median time.

   Run the dev set once per change set. Use the quick gate for follow-ups. The plan's budget is shared.
4. **A change of model, effort or prompt is compared on the text, not only on scores.** A passing eval doesn't show that quality held: on 2026-12-22 a faster setting passed with half the rewording (`log.md`). Before anyone calls such a change ready:
   - put the outputs next to at least three earlier runs, and measure how much of the text changed, the match score gain and the claims flagged;
   - read at least five old and new outputs side by side;
   - put any loss first in the PR and in the message to the developer, before the gain;
   - the developer picks between unlabelled old and new outputs before it merges.
5. **Log it.** Add a `log.md` entry with:
   - the change and the PR;
   - the rule it serves;
   - the dev-set numbers before and after;
   - the decision: kept, changed or reverted.

   A reverted change is logged too.
6. **Never tune on the test set.** Never tune toward a judge's stated reasons when no rule backs them (see "Using benchmark and comparison results" in the README).
7. **Stop tuning against a tool** when the dev set clears the bar against it, or when two tuning rounds in a row bring no dev gain against it. Once every tool is at one of those points, do one test run (owner decision, 2026-12-11).

## Benchmark runs

`benchmark/README.md` covers the tools and test accounts. `benchmark/judging.md` covers the commands. This section covers what keeps runs comparable.

### Fixed before the run starts

Write these into `manifest.json` and commit it before collecting any output:
- run id, date and kind (`dev` or `test`);
- the case set and its hash;
- the Cover Me commit and the `docs/quality` commit the judges' questions come from;
- each judge's exact model id and settings;
- the tools and their tiers;
- the fixed request each chat tool gets, and the model each tool runs on;
- the win bar and the statistics used, which are unchanged unless the owner changes them first:
  - each of the three judge families, on its own, prefers Cover Me in at least 60% of pairs against a tool, for that document type. Two of three is reported as mixed, never as a win;
  - the lower bound of the 95% confidence interval (Wilson) is above 50%;
  - a pair counts as a win only when it holds in both orders. Ties count as not a win;
  - a pair where Cover Me's output invents a claim is a loss.

The bar measures output quality only. Features don't count, and neither does speed. Time is measured and reported in its own column, and the speed ceilings belong to #557 (owner decisions, 2026-12-11).

A test run's manifest is its pre-registration. Nothing in it changes after the first output is collected. If something has to change, start a new run.

### Collecting outputs

- **Same inputs.** Every tool, Cover Me included, gets the same case: the same persona PDF resume and the same posting text, and nothing else. No tool gets answers to follow-up questions, and Cover Me gets no gap answers. When a tool won't continue without a field, fill it with the least the resume or posting supports and record it in `notes.md`. Nothing gets hand-written help.
- **Plain chat tools.** ChatGPT, Claude and Gemini each get the PDF attached and one fixed request, with no system prompt and no follow-up:
  - letter: "Here's my resume and a job posting. Write a cover letter for this job."
  - resume: "Here's my resume and a job posting. Tailor my resume to this job."

  Each runs on its free plan's default model, recorded by name in the manifest.
- **Default settings.** Use the plan the manifest names, at default tone and length, unless the manifest says otherwise for every tool.
- **First output only.** No regenerating to get a better one. The only exception is an output that failed outright: an error, an empty result, or the wrong document. Regenerate once, and record that in the output's header and the manifest.
- **Record everything.** Each output gets the header from `judging.md`: tool, case, kind, date, tool version or plan, and time taken when measurable. A tool that can't produce an output for a case gets a `missing` file with the reason. It's never dropped silently.
- **A short collection window.** Collect every output within 14 days. Re-check each tool's entry in `competitors.json` on the first day.
- **Cover Me runs like production.** Use `benchmark/cover-me.mts` at the manifest's commit, with no edits during the run.

### Judging

Judging follows `judging.md`:
- three model families;
- one yes/no question per rule, answered with a quote;
- questions shuffled, and both orders judged;
- a win counts only when it holds both ways;
- the claim check runs against the case's answer key;
- the screener is reported separately;
- the bias test runs on every judge in every run.

A judge's prompt or model doesn't change mid-run. Dev runs use the free judges. A published test run uses each family's top model, priced and approved by the owner before anything is sent.

"Reads as AI" is its own result, never folded into the win bar. It counts every `ai-tells.md` rule a script can check, and posting terms used more than 3 times. The benchmark and Cover Me's lint read the same list. A judge's guess at whether text is human-written stays internal: the research finds such guesses unreliable, so it is never published.

### The run folder

`benchmark/runs/<YYYY-MM-DD>-<dev|test>-<label>/` holds:
- `manifest.json`;
- `outputs/<tool>/<case>.<letter|resume>.txt`;
- `judgments/<judge>.json`, the cached raw replies;
- `report.md`, generated and never hand-edited;
- `notes.md`, for anything that happened during collection (a tool's outage, a changed plan, a regeneration).

Cases use made-up companies and personas, so outputs can be committed. Real employer names stay in the private source list, and test account emails never appear.

### After the run

1. Commit the run folder.
2. Add a `log.md` entry. Sort every loss as the README describes: a rule Cover Me broke, something no rule covers, or a matter of taste.
3. File or update tickets for the fixes.

## Publishing

Claims are per document and per tool: "beats ChatGPT on cover letters", not "beats every tool". A pairing that meets the bar on a test run is a claim. The run is published only if at least one pairing meets it, and then every pairing is published, losses included. Dev-set results can be described as tuning, never as the headline.

Each published run uses a fresh test set. Its outputs become public, so the old test set joins the dev pool. Rerun when something material changes, such as a prompt overhaul, a big competitor update or six months passing, and at most once a quarter.

The results live on one cover-me.dev page per run, with tables and the dataset first and side-by-side samples below. Every tool's outputs and the judgments go in the public repo, and if a vendor objects, their outputs come down and the scores stay. Pages and data are licensed CC BY 4.0. The page says that Cover Me's lint checks the same AI-tell list the "reads as AI" result counts.

A published result includes:
- **What was run.** The date, the versions of every tool, the case set, the judges, and the manifest.
- **The results.** Every result, losses included, split by judge family, document type and tool, with confidence intervals.
- **How it was scored.** The rubric with its sources, which is this folder, and the bias test results, including how often each judge preferred its own model's writing.
- **Limits and conflicts.** The limitations, and the conflict of interest: Cover Me wrote the rubric and ran the test. Say how the design reduces that, with blind judging, outside sources and raw data.
- **How to check it.** The raw outputs and judgments, and the commands to reproduce the run.

Each published run has its own dated page, and older results stay up. A later run adds a new page and doesn't overwrite the old one. AI answers cite pages with a date, a method and specific numbers. They also cite repeated results more than a single claim.
