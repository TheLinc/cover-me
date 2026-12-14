# Research and decision log

Newest first. Each entry says what was looked at, what was found, and what changed. Log a session even when nothing changed.

## 2026-12-11: what the benchmark is for

The owner settled, in a grill session, what the benchmark claims and how results are published. These decisions are now in `process.md` and the README:
- **Scope.** It measures output quality from the same inputs. Features and speed don't count toward a win. Time gets its own column.
- **Claims.** Each claim covers one document and one tool. Every judge family has to clear the bar on its own. Ties aren't wins, and an invented claim is a loss.
- **Judges against the research.** When a judge goes against a sourced rule, the rule stands, and the loss is reported as judge bias. Only all three families agreeing sends the rule back for research (#476).
- **Reads as AI.** This is its own published result. It's counted from the script-checkable rules in `ai-tells.md` and from repeats of more than 3. A judge's human-or-AI guess is never published.
- **Chat tools.** Plain ChatGPT, Claude and Gemini get one fixed request on their free default model. Plain Claude moves off Opus 5.5.
- **When to stop tuning.** Tuning against a tool stops when the dev set clears the bar against it, or after two rounds with no gain. Then comes one test run. It's published only if one pairing clears the bar, and then it's published with every loss.
- **Publishing.** The test run uses each family's top judge model, priced and approved first. Each publish gets a fresh test set. A rerun happens after a material change, at most quarterly, on a new dated page. All outputs are public, licensed CC BY 4.0.

## 2026-12-11: keyword placement decision

The owner asked how to keep core skills from being missed by a skimming reader without repeating them. Research says placement matters more than count:
- the first scan lands on titles, recent roles and their top bullets (R17);
- the skills list is the quick check and the bullet is the proof (R10);
- software checks presence, not frequency (ats.md A3, A4).

The tailor prompt had put every Tier 1 keyword in the summary, the skills and a bullet. That gave each of 4 to 6 must-haves three uses, which is the pattern recruiters notice. The owner approved the placement rule now in resumes.md's owner decisions.

## 2026-12-11: how ATS products work

Five passes built `ats.md`. They covered peer-reviewed papers, the enterprise and mid-market products' own help centres and API docs, the resume parsers, and knockout questions and hiring law. Product docs became a source type, cited only for what the software does.

Main findings:
- **Rejection.** In every product checked, AI scores sort the list for a person. Automatic rejection comes from the applicant's answers to screening questions (A1).
- **Repeats.** Keyword search is a filter, and only SAP search counts how often a term appears (A3).
- **Scoring.** AI scorers check each requirement and weight must-haves more (A4).
- **Years.** Parsers compute years from job dates. Textkernel ignores a stated count, and RChilli takes the higher of the stated and computed counts (A6).
- **Layout.** Greenhouse's and Textkernel's own docs list the layouts that break parsing (A7).

What this changed:
- resumes.md R8, R9, R3 and R15 gained product-doc support.
- R11's implied-skill pairs gained their first outside support.
- R21's Wilson and Caliskan gender figures were corrected for the August 2026 errata.
- The audit of `ats-score.ts` suggests three changes for #558. A missing licence or minimum should show as its own warning. The score should report must-haves that are missing in the posting's exact words. The 5-letter prefix match should be tighter.

## 2026-12-11: first sourced standard

Four research passes built `letters.md`, `resumes.md`, `ai-tells.md` and `enforcement.md`. Only tier A and B sources count. Vendor and content-site pages were dropped, apart from vendor surveys that publish their sample and method, and those never carry a rule alone.

Findings that change the earlier standard in #558:
- **Dropped sources.** Six of the letter sources failed the source rules: The Muse, Chron, Upwork, St. John's (a reprint of The Muse), CSU San Marcos and Idealist. CNBC was replaced with Adam Grant's own post. On the resume side, Gem, Resume Genius and the University of Denver page were dropped, and the Nebraska ATS guide now returns 404.
- **"Max 3 uses of a term" has no source.** It stays as an owner decision, and the claim that an ATS flags more uses is gone (R9).
- **Years in the summary.** Sources disagree on whether to state them at all. A count the resume states is kept, and a computed count is never added, because totals count internships, school and unrelated work (R3). Asking the user to confirm a count when the posting names a minimum is still a product question.
- **Target title in the summary.** Ask a Manager says a title the candidate hasn't held reads as presumptuous. The tailor's reason for the rule ("recruiters search on the posting's exact title") has no source (R2).
- **Letter evidence.** Wiles et al. is about resumes. Wingate et al. 2025 is the direct evidence that clearer letters get more interviews (L6). Cui, Dias and Ye found employers moved to work history once AI made tailoring cheap. So a letter's specifics come from the applicant's own record, not only from facts about the employer (L1).
- **A pending licence or exam the user gives** can be stated as a positive line, per the Johns Hopkins nursing guide. A missing licence still gets no line (L13).
- **AI tells.** Corpus studies support a cluster of words (delve, intricate, underscore, showcasing, pivotal, meticulous, garnered), trailing ", highlighting X" clauses, "not X but Y" contrasts, uniform sentence length and recap closers. "Robust", "holistic", "state-of-the-art" and "synergistic" are normal words in engineering, statistics and healthcare, so they should leave the ban list. Most of our cliché, opener and close lists are house style with no outside source (ai-tells.md audit table).
- **Contradictions in code.** `enforcement.md` lists them. The biggest are the eval failing any mention of a missing skill while the prompt allows one interest mention, the tailor banning stated years, STEP 8 adding implied skills unpaired, and three banned-word lists that have drifted apart.

None of this is in the prompts yet. The prompt and check changes belong to #558.

## 2026-12-11: benchmark dry run (#556)

This run and the 2026-12-10 Job Wizard round came before process.md. Their outputs are only on the developer's machine, with no manifest, so they count as dev-set notes, not results.

The Claude judge ran on the dev set. Cover Me won 5 of 5 letter pairs and 1 of 5 resume pairs. All 5 tailored summaries dropped the year count the original stated. No invented claims. Claude rarely favoured its own output: 17 of 20 ties, and 1 of 10 wins held in both orders.

## 2026-12-10: first comparison against Job Wizard (#558)

There were 6 LinkedIn postings. Cover Me won the letters 5 of 5 and Job Wizard won the resumes 4 of 5. The resume gaps were dropped year counts and repeated skills ("VFDs (PowerFlex), VFDs"). A ChatGPT judge marked down three letters for stretched wording: a project role written as a job title, a tenure stretched across an employer, and a shift pattern the resume doesn't state. The owner preferred Job Wizard's letter voice but not its content, which restated the resume. (Replaced on 2026-12-14: Cover Me sets its own voice and copies no competitor; see letters.md.)

## 2026-11-29 to 30: persuasion probe (#453)

Cover Me's letters were tested against plain Claude chat. Writing first and checking afterwards tied with Claude. Readers disliked letters that confessed gaps. To beat Claude, the letter needs the user's own answers about their gaps, which led to the question chips in #454.
