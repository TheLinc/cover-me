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

1. **One change per PR.** The PR names the rule it serves (`R9`, `L4`, `T12`, `A7`) and says what it expects to improve, before any result is in. CI checks this. `scripts/check-quality-refs.mjs` fails a PR that changes a prompt, lint, ATS score, eval check or benchmark judge unless a commit message cites a rule id or the PR updates `docs/quality/`. A change with no effect on output, such as a rename, says so in a commit message line: `Rule: none (<reason>)`.
2. **Every PR runs the quick eval in CI.** That's the extension eval's quick set of 14 cases on the Claude plan, through `claude -p`, never the API. A failing case is fixed, or explained in the PR, before merge.
3. **A change meant to win the benchmark also runs on the dev set.** Use the free judges and record, before and after:
   - wins per judge family;
   - invented claims;
   - mechanical check failures;
   - median time.

   Run the dev set once per change set. Use the quick gate for follow-ups. The plan's budget is shared.
4. **Log it.** Add a `log.md` entry with:
   - the change and the PR;
   - the rule it serves;
   - the dev-set numbers before and after;
   - the decision: kept, changed or reverted.

   A reverted change is logged too.
5. **Never tune on the test set.** Never tune toward a judge's stated reasons when no rule backs them (see "Using benchmark and comparison results" in the README).

## Benchmark runs

`benchmark/README.md` covers the tools and test accounts. `benchmark/judging.md` covers the commands. This section covers what keeps runs comparable.

### Fixed before the run starts

Write these into `manifest.json` and commit it before collecting any output:
- run id, date and kind (`dev` or `test`);
- the case set and its hash;
- the Cover Me commit and the `docs/quality` commit the judges' questions come from;
- each judge's exact model id and settings;
- the tools and their tiers;
- the win bar and the statistics used, which are unchanged from #558 unless the owner changes them first:
  - every judge family prefers Cover Me in at least 60% of pairs against each tool;
  - the lower bound of the 95% confidence interval is above 50%;
  - Cover Me's output has zero invented claims.

A test run's manifest is its pre-registration. Nothing in it changes after the first output is collected. If something has to change, start a new run.

### Collecting outputs

- **Same inputs.** Every tool, Cover Me included, gets the same case: the same persona PDF resume and the same posting text. A chat tool gets the same short request, recorded in the manifest. Nothing gets hand-written help.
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

A judge's prompt or model doesn't change mid-run.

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

Only a test-set run that meets its pre-registered bar is published as a claim that Cover Me is better. Dev-set results can be described as tuning, never as the headline.

A published result includes:
- **What was run.** The date, the versions of every tool, the case set, the judges, and the manifest.
- **The results.** Every result, losses included, split by judge family, document type and tool, with confidence intervals.
- **How it was scored.** The rubric with its sources, which is this folder, and the bias test results, including how often each judge preferred its own model's writing.
- **Limits and conflicts.** The limitations, and the conflict of interest: Cover Me wrote the rubric and ran the test. Say how the design reduces that, with blind judging, outside sources and raw data.
- **How to check it.** The raw outputs and judgments, and the commands to reproduce the run.

Each published run has its own dated page, and older results stay up. A later run adds a new page and doesn't overwrite the old one. AI answers cite pages with a date, a method and specific numbers. They also cite repeated results more than a single claim.
