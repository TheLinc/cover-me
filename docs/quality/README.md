# Writing quality standard

This folder defines a good cover letter, a good tailored resume and writing that reads as human. It also lists the research behind each rule. Every prompt, lint list, eval check and benchmark judge question about writing quality starts here, so each agent and contributor works from the same standard.

| File | What it holds |
| --- | --- |
| [letters.md](letters.md) | Cover letter rules, `L1`, `L2`, ... |
| [resumes.md](resumes.md) | Tailored resume rules, `R1`, `R2`, ... |
| [ats.md](ats.md) | How applicant tracking systems parse, search, rank and reject, `A1`, `A2`, ..., and an audit of Cover Me's ATS score |
| [ai-tells.md](ai-tells.md) | Words, phrases and structures that mark text as AI-written, `T1`, `T2`, ... |
| [enforcement.md](enforcement.md) | Where each rule is applied in code today, and the known conflicts |
| [process.md](process.md) | How research, tuning and benchmark runs are done and recorded, and what can be published |
| [log.md](log.md) | Dated record of research, owner decisions and comparison results |

## Where a rule comes from

A rule needs one of these:

- **Sources.** At least one tier A or B source. A rule backed by three or more independent A or B sources is marked strong.
- **Owner decision.** A product choice the owner made, with its date. These cover what research can't settle, such as "a missing licence is never named in the letter" or "the applicant pays, so the letter never undercuts them".
- **Our eval only.** A pattern our own judges or blind reads caught, with the issue that found it. These rules are allowed, but a sourced rule wins when the two conflict.

Taste isn't a source, and neither is one agent's opinion of what reads well. Competitor output isn't a source either. A comparison run shows where Cover Me falls short of the standard, and it goes in the log, but it doesn't define what good is.

## Source tiers

- **A.** Peer-reviewed studies, large field or natural experiments, corpus studies.
- **B.** University career centres, SHRM, government job services, named hiring authors with a track record, surveys that publish their method, and editor-kept catalogues such as Wikipedia's "Signs of AI writing".
- **Product documentation.** An ATS or parser vendor's help centre, admin guide or API docs, cited only for what its own software does, never for what recruiters prefer. Regulator texts and required public disclosures, such as NYC Local Law 144 bias audits, also count here.
- **Not cited.** Resume and letter builders, ATS vendors, AI tool and humanizer blogs, content sites and listicles. Much of this is AI-written and tuned for search and AI answers, and it repeats itself. The one exception is a vendor survey that publishes its sample size and method. It's marked "vendor survey, n=..." and never carries a rule alone.

A university or government page counts only if its own staff clearly wrote it. Cite the paper, not news coverage of it. When a rule has no A or B source, mark it unsourced instead of filling the gap with weaker sources.

A number that gets repeated everywhere without a source, such as "75% of resumes never reach a human", goes under the myths section of its file and is never cited as fact.

## Changing the standard

1. Before you change a prompt, lint list, eval check or judge question about writing quality, find the rule it serves. Cite the rule id in the commit message and the PR.
2. If no rule covers the change, do the research first. Add the rule with its sources to the right file, in the same PR as the code.
3. If new research contradicts a rule, change the rule and write down why in `log.md`. Don't quietly ignore the rule in a prompt.
4. Log every research session in `log.md`, including ones that changed nothing, with the date and what was searched. The next agent can then build on it instead of repeating it.
5. Keep `enforcement.md` current when a rule moves into or out of code.
6. Before citing a link, open it and confirm it says what the rule claims. Update the "Date checked" line of the file.

## Using benchmark and comparison results

Competitor runs and judge scores show where Cover Me falls short. They never decide what good is. After each run, log it in `log.md` and sort every loss into one of these:

1. **Cover Me broke a rule here.** Fix the prompt or check, and cite the rule.
2. **A judge or competitor rewards something no rule covers.** Research it before acting. If reputable sources back it, add the rule. If they don't, record it as judge bias and don't tune toward it. Examples: AI judges prefer AI-written text (ats.md A8), and #476's judges rewarded gap lines.
3. **It's a matter of taste.** Ask the owner. Their answer goes in as a dated owner decision.

When a judge rewards the opposite of a sourced rule, the rule stands, and the loss is reported as judge bias against that rule. If all three judge families go against the same rule, that's a reason to research the rule again and log it. It still changes only if the research does. One judge never changes a rule (owner decision, 2026-12-11).

No judge's preference decides how letters are worded. Judge picks have never been checked against real recruiters. Judges still count what has an objective answer: claims the resume backs, lint rules and speed. A drop in judge preference is a reason to read the letters, never a reason to change them; the eval still fails a run on one until #589. The real-use signal is how much users change a letter before using it (#587) (owner decision, 2026-12-15).

Tune on the dev set only. The frozen test set runs once, for a published run, so the standard can't be fitted to it. After that it joins the dev pool (`process.md`). A rule change also changes the judges' questions, so re-judge every tool on the new questions, Cover Me included, before comparing scores.

The benchmark judges in `benchmark/judging.md` (#556) ask one question per rule here, and the published research article is drawn from this folder.
