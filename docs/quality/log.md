# Research and decision log

Newest first. Each entry says what was looked at, what was found, and what changed. Log a session even when nothing changed.

## 2026-12-31: the writer lists its proof first, and jobs lose their headings (R7, R10, R22, #557)

The developer ran their own resume against a real posting that asks for payment work. In 2 of 4 drafts the faster writer (the two entries below) left out the bullet about building the checkout. It also printed projects without saying what they are, and they found headings inside a job odd.

**Why the bullet went.** Another line mentioned the same tool in passing, and both the writer and the check took a mention as proof.

**A much shorter prompt was tried first and dropped.** About 400 words of rules, against about 1,900. It explained every project and kept the checkout bullet in 9 of 10 drafts. Over the fixed 20 jobs it lost to the live writer 0 to 9 with Claude Opus 5.5 and 1 to 2 with GPT-6.1 Sol, the rest unclear. Its summaries and skills stopped using the posting's words.

**Then four changes to the full prompt**, each run on the same resume and posting:

| What was added | Drafts with the checkout bullet |
|---|---|
| Nothing (the entry below) | 2 of 4 |
| A mention isn't proof, a project's first bullet says what it is, no headings | 5 of 6 |
| Code fills empty space on the page with left-out bullets (dropped) | 10 of 12 |
| The writer lists its proof before it writes, and code puts back what's missing | 10 of 12 |
| The list also names the posting's tools that their bullets name | 12 of 12, then 4 of 4 with the final code |

In those 16 drafts both projects say what they are and the resume fits one page. The same resume against a posting none of this was tuned on kept its AI, database, monitoring and payment work in 4 of 4.

**The fixed 20 jobs**, against the live writer, blind and in both orders:

| Judge | New won | Lost | Unclear |
|---|---|---|---|
| Claude Opus 5.5 | 7 | 3 | 10 |
| GPT-6.1 Sol | 2 | 0 | 18 |

- **Time.** 22.0 s against 25.3 s for the version below, 10 jobs each in one run. A small sample, so read it as no slower.
- **Claims.** None invented, 3 stretched. The live writer had none and 4.
- **One mark was missed.** The mark was fewer lost details than the live writer. It lost 3, all small, and the live writer 1.
- **Skills.** A label naming one thing the resume doesn't have sent its whole group to "Other skills", so Python and PostgreSQL could sit there on a job that asks for both. Now only that part goes. Run again on 123 stored drafts, this changed 11 skills sections, each read. The live writer has the same flaw.
- **Still open.** The office manager's skills list both QuickBooks Desktop and QuickBooks, as before.
- **Review.** A fresh reviewer found that the code cut a project's tools line from the user's own Word file, where it is the only place those tools print. It also found that a Regenerate added bullets to a version nobody had edited. A second reviewer found that a full page could still cut a project's opening line (150 of 552 made-up projects) or one half of a split proof bullet (7 of 27 pages). All are fixed, with tests, and both counts are now 0. The 32 stored drafts give the same resumes as before the fixes.
- **OpenAI.** People with their own OpenAI key get the same wording. Four made-up resumes on GPT-6.1 Sol: each listed its proof, used every bullet on the list and fit one page, with no invented claims. Too few to compare with the live writer.
- **What came out.** The rules, code and check for headings below no longer run. Headings a user already has in an edited resume stay.

## 2026-12-31: every rule is counted, and code watches the headings (R4, R16, R22, #557)

The developer opened one example from the faster writer (the entry below) and saw a job with 12 bullets under two headings, eight of them in one. The checks for that change covered speed, claims and which resume a judge preferred. Nothing counted whether the new version still kept each rule. So about 40 things the prompt or the code asks for were counted on the stored drafts, 40 from each version.

| 40 drafts each | Old writer | Faster, as first built | Faster, now |
|---|---|---|---|
| Drafts with a group over five bullets, or under three groups in a long job | 0 | 5 | 0 |
| Headings naming three duties | 5 | 8 | 0 |
| Headings outside two to five words | 0 | 3 | 0 |
| Bullets with a semicolon, per draft | 0.40 | 0.57 | 0.42 |
| Figures in the summary, per draft | 2.95 | 2.85 | 2.95 |
| Lines the check corrected, without the ones code asks it to | 16 | 31 | 25 |
| Median time, write and check | 30.9 s | 24.1 s | 23.0 s |

What changed:
- **The plan.** It now settles how many bullets each heading holds and which results go in the summary. On its own that wasn't enough: with a close variant of the wording, one draft in 20 still came out as two groups.
- **The check sorts a lopsided job again.** Code counts the groups after it has taken out any heading the resume doesn't back, because that can join two groups. It uses the check's answer only when every bullet is in it once and the sizes fit. The 6 bad drafts were each sorted three times, and all 18 came out right.
- **Headings and semicolons.** Code asks the check to fix a heading that is too long, too short or names three duties, and a semicolon the writer added.
- **The eval** fails a resume with more than five bullets under one heading.

Two judges compared the finished PDFs' text with the old writer's, blind and in both orders. The pass marks were written down before the drafts.

| Judge | Resumes | Faster version won | Lost | Unclear |
|---|---|---|---|---|
| Claude Opus 5.5 | 20 jobs, first drafts | 5 | 4 | 11 |
| Claude Opus 5.5 | 20 jobs, second drafts | 7 | 1 | 12 |
| GPT-6.1 Sol | 20 jobs, second drafts | 3 | 1 | 16 |
| Claude Opus 5.5 | 10 with the applicant's own notes | 4 | 1 | 5 |
| GPT-6.1 Sol | 10 with the applicant's own notes | 1 | 1 | 8 |

- **Claims.** Claude found 3 stretched and none invented in the second drafts, against 4 and none.
- **Bullets under the wrong heading.** 20 of 228, against 19 of 226.
- **After code review** the 20 jobs were written twice more. Over all 80 drafts of this version, none had a lopsided job, and none needed the second sort. The median of the last 40 was 23.5 s. These later drafts were read, all 20 of the last round line by line, but not judged. The fixes in between only act on cases the judged drafts didn't have.
- **Semicolons.** One rewrite changed tense halfway ("Coordinate a conference, and ran its budget"), so the instruction now asks for one tense. All 23 drafts it touched were redone, and each reads well.
- **An opening sentence went missing.** In CI's 15 resumes with the final code, the check answered one summary with "3+ of them also in TypeScript,". The resume has no 3, so code dropped the whole opening sentence, title and years included. The live writer has the same code. Now only that clause goes when the title, the years and a clause such as "moving into" stand on either side of it, and doubled punctuation is tidied. The stored replies of 120 drafts, run again through the final code, gave the same resumes. Judge scores on those 15 were level with the live writer's three runs: faithfulness 3.93 against 3.60 to 4.13, readability 3.67 against 3.53 to 3.87. The median was 15.3 s.
- **Two marks were missed.** The check corrects more lines than it did for the old writer, small ones such as "Negotiate" for a finished contract. They are fixed before anything prints. And 5 of 10 summaries written with the applicant's notes hold fewer figures, while 2 hold more. Read side by side, most were small counts, some now spelled out, but three lost a real one (a $410,000 budget, and 12 contracts twice).
- **Seen in both versions.** The VP of operations came out on one page in one draft and two in the other, and lost a board seat on the short one. Nothing here changes that. The office manager's skills list QuickBooks twice in both versions.

**The first judging below was flawed.** The judges' text left out the education and certification sections, in old and new alike. Judged again on the finished PDFs, that version had 6 won, 4 lost and 10 unclear with Claude and 1, 1 and 18 with GPT-6.1 Sol on the second drafts, then 5, 1 and 4 and 1, 1 and 8 with notes. In CI's 15 resumes the median was 15.8 s, against 17.6 to 18.8 s in the three runs before it.

## 2026-12-30: the resume writer plans first, then writes once (R1, R3, #557)

A tailored resume took about 30 seconds, and the writing call is most of it. About three quarters of what that call produces is thinking. It drafts the whole resume there and then writes it again. The prompt now says what to decide while thinking and to write only once, and the call runs at low effort instead of medium.

The freeze on 2026-12-29 says a writer change ships only if it wins on the fixed 20 jobs. This one doesn't win on quality. The developer asked for faster resumes that are no worse, so the pass marks were that quality holds and the median drops by at least 4 seconds. They were written down before the judging. Merging is the developer's call.

The fixed 20 used jobs were written twice with each version. Two judges read them without knowing which was which, in both orders, and a win counts only when both orders agree.

| Judge | Resumes | Faster version won | Lost | Unclear |
|---|---|---|---|---|
| Claude Opus 5.5 | 20 jobs, first drafts | 5 | 5 | 10 |
| Claude Opus 5.5 | 20 jobs, second drafts | 6 | 6 | 8 |
| GPT-6.1 Sol | 20 jobs, second drafts | 2 | 2 | 16 |
| Claude Opus 5.5 | 10 with the applicant's own notes | 3 | 2 | 5 |
| GPT-6.1 Sol | 10 with the applicant's own notes | 1 | 1 | 8 |

| Median time, write and check | Before | After |
|---|---|---|
| 20 jobs, first drafts | 32.7 s | 25.2 s |
| 20 jobs, second drafts | 29.3 s | 23.3 s |
| 5 people with 9 or 10 facts in the notes, twice | 40.7 s | 29.0 s |
| the same 5 people, one-page resumes | 31.6 s | 21.9 s |
| the same 5 people, a finished resume revised, 3 times | 31.2 s | 31.3 s |

- **Claims.** Over both rounds of the 20 jobs, Claude found 5 stretched claims in the faster version and 6 in the old one, and none invented. GPT-6.1 Sol read the second round: 1 stretched and 1 invented against 0 and 2. All three it called invented are "moving into a … role", which the prompt asks for when the job is a change of occupation. With notes, Claude found 1 stretched claim against 0, and GPT-6.1 Sol none in either.
- **What stays on the resume.** Skills, bullets, certificates and other sections came out level. So did bullets under the wrong heading, counted on the first drafts: 22 of 232 against 18 of 230. The notes' facts were used as often: 57 of 58 against 55 of 58.
- **Revising isn't faster.** The writing step is about 3 seconds shorter, and the check varies by more than that. It kept 224 of 240 earlier bullets word for word, against 223.
- **Edited resumes.** With two bullets rewritten by the applicant, both versions kept all 160 bullets word for word, on 5 people, full length and one page.
- **Tried and dropped.** The wording at medium effort was no faster (34.0 s against 31.3 s on six jobs). Low effort without the wording saved 2.5 s.

Own-key resumes on OpenAI keep the old prompt. The wording was tuned on Claude and wasn't tested there.

Limits: the drafts and times are from the Claude plan and not the live server. If low effort plans less there, the `tailor step ms` log will show far fewer output tokens than the 2,600 measured here. Resumes with no summary, no skills section or the applicant's own Word design weren't tested. The 20 jobs were used while the writer was built, and no employer has read any of these.

## 2026-12-29: the writer is frozen, after a model test and two summary changes that missed (R1, R2, R3, #653)

The developer asked whether the work was still getting better or going back and forth, and agreed to one last change to the summary, then a freeze. From here a writer change ships only if it wins on the fixed set of 20 used jobs. Something seen on one resume goes on a list.

All runs here use those 20 jobs with Claude Opus 5.5 as the only judge, in both orders. A win counts only when both orders agree.

**Sonnet 5.6 or 5.5 as the writer.** Same prompt, only the writing call changed. 5.6 won 14, lost 2, 4 unclear. It stretched 1 claim and invented none, against 4 and 1. Median writing time was 35.0 and 33.4 seconds, too close to call. The prompt was tuned on 5.6, which helps it.

**The summary.** The developer finds "Looking for a … role" overused. It ends 12 of the 20 summaries, because the prompt asks for it. Two wordings were tried, with the marks written first. The main mark was the current resume with only its summary swapped, winning at least five more jobs than it loses.

| Wording | Only the summary swapped | Whole resume written again | Claims stretched, invented |
|---|---|---|---|
| No goal line, covers more of the posting's needs, no degree unless asked for | 10 won, 8 lost, 2 unclear | 5 won, 10 lost, 5 unclear | 3, 0 |
| Only the goal line taken out | 10 won, 6 lost, 4 unclear | 8 won, 4 lost, 8 unclear | 1, 0 |

The first is dropped. It pushed specific facts out of the summary to make room. The second missed by one job, so there's no measured gain, but it did no harm on whole resumes.

**The developer then took the goal line out,** with the second wording as tested. The sources under R1 call an objective dated and make an exception for career changers, who keep "moving into a … role". No source names the line as a sign of AI writing. It was becoming one of ours: about 23 of 40 of our test resumes had a goal line, against 8 of 40 from plain Claude. What it costs: for the same work under another title, the posting's exact title may not be on the resume.

**The frozen writer** (`d392e45a`, before the line came out), marks written first:

| Against | Won | Lost | Unclear |
|---|---|---|---|
| Today's live version | 20 | 0 | 0 |
| Plain Claude, first try | 6 | 7 | 7 |

The judge found an unsupported claim in 12 of 40 reads of the live version and none in ours. Claims checked line by line: 1 stretched and 0 invented for the frozen writer, 13 and 2 live, 3 and 4 for plain Claude. Two of plain Claude's seven wins came from a home city in the header that the resume never gives.

Limits: the 20 jobs were used while building, there was one judge and it's from the writer's family, and no employer has read any of these.

`scripts/check-quality-refs.mjs` didn't list `resume-writer.ts`, so a prompt change there could go in without naming a rule. It does now.

## 2026-12-29: the resume judge couldn't see awards or coursework (R1, #653)

The live check on #676 failed because average faithfulness fell from 4.09 to 3.45. The judge called a 3.7 GPA, regression analysis and a DAISY Award invented. All three are on the test resumes. The judge was never shown education bullets, other sections, the headline or a project's tools, and it was shown jobs the finished resume hides. It now sees what the resume prints.

The 15 saved resumes from that run were judged again by the same judge, Claude Sonnet 5.5, twice each. Education bullets and other sections were added for this test; the rest came after it.

| Saved resumes from the failed run | First pass | Second pass |
|---|---|---|
| Faithfulness, old view | 3.73 | 3.91 |
| Faithfulness, new view | 3.91 | 4.00 |

The averages cover the 11 cases the baseline has. The grouped nurse went from 2 to 4 both times and the long new graduate from 2 and 3 to 4. Nothing in the resumes changed, so the blind spot explains 0.1 to 0.2 of the drop and the judge's spread between runs explains most of the rest. The limit and the baseline are unchanged.

**This branch scores a little lower with this judge.** On 29 December, nine runs of this branch averaged 3.86 for faithfulness, 3.63 for field fit, 3.16 for relevance and 3.66 for readability. Four runs of branches without the new writer averaged 4.11, 3.87, 3.19 and 3.71. Readability was 3.45 in the last two runs, and the check fails at 3.41. The judge's common complaints are that the summary repeats the bullets and that "Looking for a … role" is filler. The two-order comparisons below are the measure this change was built on, and wording isn't tuned to this judge's reasons.

## 2026-12-29: the posting's title as a goal, unrelated certificates, and what the match score shows (R2, R7, R14, #653)

The developer asked whether a resume that never has the posting's title is hurt by it, and said a current certificate with nothing to do with the job may go.

**Title.** None of 20 finished resumes had the posting's full title, and 15 never named the role. Vendor docs and the test are under R2. The title as a goal in the summary won 6, lost 2, 7 unclear. As a line under the name it won 2, lost 11, 2 unclear.

**Live run.** The same 20 used jobs, written again with both changes, Claude Opus 5.5 as the only judge, both orders, pass marks set first. All five held.

- 7 won, 10 lost and 3 unclear against the version from the same morning. The mark was not losing five or more jobs more than it won. This is no gain, and the two losses that mention the new sentence say it takes room in the summary.
- Claims: 820 supported, 10 fair rewordings, 2 stretched, 0 invented.
- No resume over its page limit, and the title is in 20 of 20.
- Six current certificates were cut from five resumes, each read by hand: food hygiene, a shelter course, CPR, first aid, and a forklift and an OSHA card for a software job. None is one its job would want.
- In a first try the check took the title out and left "Looking to do this work full time". Code now ignores such a correction, except where the posting asks for a licence.

Two reviews after this run found that the guard also dropped true corrections beside the title, and that a certificate could go for room or when the posting used another name for it. Both are fixed. The 20 weren't written again: five were, and all five named the job they want. The live electrician case failed three of three tries, on "PLC" one over its limit, a missing "VFDs" and a missing "nine years". None of its summaries claimed the title.

The goal now reads "Looking for a Credentialing Specialist role", because "Looking to do this work as a" read stiffly on a real resume. In a first try on four resumes the check cut "Credentialing" out of the title to keep the word under its limit of three. Code no longer takes a repeat out of the title, and the limit is the same. Four more resumes all named the full title. No judge has compared the two wordings.

**The match score.** It's worked out from the uploaded resume, so a cut can't lower it. The same matcher read the 20 originals and the 20 finished resumes with the same keywords. The finished ones scored the same on most and at most 12 points lower, never higher. So three things hold for users today and weren't changed here:

- The score is right about the finished resume within a few points, but it only counts the posting's keywords. It says nothing about length or quality.
- "Up from 28 on your original resume" is too strong. That line counts exact words gained. Read by meaning, the same original scored 90.
- The same resume and posting can score 42 on one run and 18 on another, because the keyword list is drawn up again each time.

## 2026-12-29: cuts are measured on the real page, and skills stay below the jobs (R4, R7, R10, R14, R22, #653)

The developer sent a long resume through the writer and got a short one back. Bullets had been cut while the page still had room, and the only bullet on mentoring went while the summary kept the claim. The page was an estimate, and code cut by position instead of by what the posting asks for.

**What changed.**

- Pages are counted with the exported PDF's own layout, on the server too. On 240 made-up resumes in four designs the count matched the real PDF every time.
- Every bullet carries a rank from the writer. The strongest proof, the only proof of something the posting asks for and the only proof of a summary claim go last. A related job from the last five years keeps three bullets when it has them.
- After cutting, any bullet that still fits comes back, the strongest first.
- On a one-page resume the small headings inside a job go before any of its bullets.

**Result.** The same 20 used jobs, Claude Opus 5.5 as the only judge, both orders, pass marks set first: no invented claim, not losing five or more jobs more than it won, no page overrun, and no cut bullet that would still fit. All four held.

| Against | Won | Lost | Unclear |
|---|---|---|---|
| The version before this change | 10 | 6 | 4 |
| The one that won 19 to 1 | 8 | 8 | 4 |

Claims: 832 supported, 12 fair rewordings, 2 stretched, 0 invented. Both scores are level, since the same request sent twice has scored 12 to 7 against itself. The jobs had been used before, so this shows no loss and nothing more.

**Skills near the top.** The writer had moved skills under the summary for technical jobs, on career advice alone. The same seven technical resumes were judged with only that section moved. Near the top won none, lost four and three were unclear. The rule set first was to stop the move at a gap of three, so skills now stay where the person had them, or last. Seven jobs and one judge is a small test.

**Not measured.** Whether the judge misses the inner headings. One resume with eight bullets lost them and lost both comparisons.

## 2026-12-29: the rebuilt writer was judged again after its code reviews, and had got worse (R1, R2, R3, R7, R10, R14, #653)

Six rounds of review fixes had changed some instructions, the page fitting and the skills handling since the writer beat the live version 19 to 1. The same 20 jobs were written again. They've been used before, so this looks for a loss and proves nothing new. Claude Opus 5.5 was the only judge, both orders, with the pass mark set first.

| Version | Against the one that won 19 to 1 | Supported | Fair rewording | Stretched | Invented |
|---|---|---|---|---|---|
| After six review rounds | 4 won, 12 lost, 4 unclear | 760 (19 resumes) | 13 | 6 | 0 |
| After the two fixes below | 8 won, 8 lost, 4 unclear | 825 | 10 | 1 | 1 |

- **Borrowed titles.** An instruction added for one eval case made the summary open with the posting's title when the person had never held it. Five resumes did, and four of those lost. The summary now opens with their own title. The posting's is used only when they've held it or it's a broader name for one they've held (R2).
- **Expired certificates.** A certificate or licence always printed, expired or not, and pushed job bullets off the page. An expired one can go now, and so can a driver's licence for a job that never mentions driving. The editor can put either back (R7, R14).
- **The invented claim.** The tool-tie checker added "SaaS (via Salesforce)". It is the checker users already have, and the same open fault as the DAX one below. So the mark of no invented claims was missed by one.
- **Skills under the wrong label.** The judge kept marking down Excel under "Regulations". When a posting said "Compliance Management Systems", code took the label "Systems" for something the person doesn't have and moved its skills into the first group. Replaying the 20 saved drafts through the fixed code changed 8 lists, each read by hand, and left 12 as they were. The judge hasn't seen the new lists.
- **Lesson.** Reviews and tests passed all six rounds and none of them saw the loss. Judge the resumes again after review fixes that change an instruction or what prints.

## 2026-12-28: the resume writer was rebuilt (R1, R3, R4, R7, R10, R14, R16, R18, R20, R22, #653)

The developer asked for resumes that get interviews, stay honest and are easy to read, at a length that fits the person's years of work. This replaces the light cut of 2026-12-23, whose limits and option are gone.

**What changed.**

- One call writes the whole resume. A second checks each line against the real one and names the words that go too far, and code swaps only those. The keyword match runs beside the writing.
- The page decides how much stays: one page under five years of work, two at most (R14). A long job is split under small headings (R22).
- Years of work are counted in code from the dates (R3).
- An unrelated student job can come off an early resume (R7, R19). The editor puts it back.

**How it was judged.** Three judge families (Claude Opus 5.5, GPT-6.2 Sol, Gemini 3.8 Flash) read the posting and two resumes in both orders, with a brief on how recruiters and hiring software read a resume (R17, ats.md). A vote counted only when it held in both orders. The rules were committed before each run. On resumes with one planted fault, or with false claims added, the judges picked the right one every time.

**The deciding run.** 20 resumes nobody had read, half early in a career and half with 8 to 25 years. The new writer beat the version users have now 19 to 1, and all three families agreed on that score. It was level with a one-line request to the same model, 8 to 9 and 8 to 10 against two tries of it.

| Claims on those 20 | Supported | Fair rewording | Stretched | Invented |
|---|---|---|---|---|
| Version users have now | 1,139 | 5 | 13 | 2 |
| New writer, first run | 777 | 12 | 4 | 3 |
| New writer, after the fix below | 789 | 10 | 4 | 0 |

- **What the claims check caught.** All three invented claims were in one resume, the one job lost. The model closed a bracket early, and the code took the fragment as the whole reply, so one employer's duties printed under two others. It happened in 2 of 166 replies. Each line now names its job in a flat list, and any other shape is refused. 80 new replies all parsed. On the same 20 jobs the fixed writer beat the first one 13 to 6, so the fix cost nothing. Those jobs had been used by then, so this is a check and not a new result.
- **One try is no baseline.** The same request sent twice to the same model scored 12 to 7 against itself on 20 jobs, and 7 to 1 on another 10. A gap that size between two writers means nothing.
- **Judges' reasons are unreliable.** They praised a skills list near the top. The same text with only the skills moved up lost 10 of 12 non-technical jobs. Picks are evidence and the written reasons aren't.
- **Shorter prompts did worse.** Two short prompts lost 8 to 10 of 10 jobs in three comparisons, so the long one stays.
- **Tried and dropped.** Volunteer roles placed among the jobs by date. It moved something in 2 of 263 sections, so nothing showed that it helped, and R20 leans to keeping them apart.

**Live eval.** 15 cases on the Claude plan. 13 passed at once.

- The injection case named "testing" four times. The rebuild had let every main keyword go one over the cap, against the developer's decision of 2026-12-17 (R9). The limit is back to two, and the case passed 4 of 4 after.
- The nurse case failed a check that forbade leaving anything out. The award it left out was in the bullet with the result it was for. The check now fails only when an award is left out and named nowhere, or a section is reworded.
- The tool-tie checker offered a false tie (DAX from Power BI, LookML from Looker) in 2 of 5 runs. Its prompt and model are the ones already live, so this is an old fault and still open.

**All 49 cases, before the pull request.** On the Claude plan, median 20.3 s for a tailored resume. 42 passed the first time. Six failed on every try, and reading them gave these changes. None was compared with a judge.

- The writer cut a safety certificate from an electrician's resume and one from a site manager's. It can't leave out a certificate now (R7).
- A count of years the person's own summary states ("8+ years") was changed to 6 by the check. The check now leaves it as written (R3).
- A full stack developer's summary for a software engineer job kept the narrower title. It now opens with the posting's title when their work is that job at that level, as the developer decided on 2026-12-14 (R2). The first wording also called a 309A electrician an "Industrial Electrician", which the developer ruled out in #636. The rule names that now, and the eval fails on it.
- "Payroll" came out six times: as a group's label, twice in the skills and in the bullets. A skill that repeats one of theirs now goes when the word is over its limit (R9, R10).
- Not caught by any check: when the posting wrote "AP/AR", the person's "accounts payable" and "accounts receivable" both went. They stay now (R10).
- Two cases asked for the resume's name for a skill ("Google Analytics 4", "guest recovery") where the writer had used the posting's ("GA4", "service recovery"), which R9 wants. The cases were changed, not the writer.
- **Still open.** An electrician's "PLC" and a site manager's "schedule" can come out one over the limit of three, because small headings and skill labels count too. One old parse case fails too, and this change doesn't touch the parser.

**Code reviews before the pull request.** They found cases none of the runs above had hit. Each has a test now.

- A correction could land inside another word ("led" in "Scheduled"), and a claim the check had flagged could still print when its correction didn't fit. A line like that now goes back to the person's own bullet (R3).
- Dates written "2019 to 2023" counted as running to today, and a company's age in the posting could lift the cap on years (R3).
- Regenerate could drop a bullet or a heading the person had typed (#171).
- A resume with no jobs was allowed two pages (R14).
- "Since 2010" or "2010 –" wasn't read as a date, so a long career could be printed as a short one. A date nobody can read now means no year count and room for two pages (R3, R14).
- When the count was left out, the sentence could break: "experience of warehouse experience" (R3).
- Rejecting "EHR (Epic)" took the person's own "Epic" with it (R1).
- The page limit was worked out for Classic only, so a Minimal resume always ran a page over. Each design now has its own room, measured from its PDF (R14).
- A recent job the reply forgot printed with no bullets. It now keeps its own (R7).
- The eval fails the office manager when the career break is missing (R18), and the science teacher when the resume calls them an Instructional Designer, which the developer has ruled out (R2).
- A stated career break could go when its sentence repeated a keyword (R18). So could a licence.
- "12/01/2025" was read as January, which added up to 11 months to a year count. Where the day and month can't be told apart, the shorter reading counts. This also applies to letters (R3).
- Start and end years alone ("2019 – 2020") counted as 13 months. They now count as the difference between the years (R3).
- "AP/AR" still cost a person their own skills unless the evidence was a comma list (R10).
- A summary could be cut in half at "St. Luke's" or "Inc." when a sentence was taken out.
- Only jobs gave way to the page limit, so a graduate with many projects ran to two pages (R14). Jobs listed oldest first lost bullets from the newest one (R19).
- The website still asked for the older resume fields, so its preview had no headings.
- A planned end date ("Sept 2025 – Aug 2029") counted years not worked yet. This also applies to letters (R3).
- "Compact to one page" with seven jobs ran to two pages. The other sections now give way too, and last of all the oldest jobs' bullets (R14).
- A group label could name a tool the person doesn't have (R1, R10), and a ticket under "Training" could be cut (R7).
- When the count was left out, "Over the past [years]" and "Worked [years] in" still broke (R3). A sentence that has no place for the word now goes, and the first one keeps its title.
- "15 Jan 2024 – 3 Nov 2025" and "2024-01 – 2025-11" were read by year only, so ten years of work got the one-page limit (R3, R14).
- A heading could say "ICU" because the resume had "difficult" in it (R18).
- "Compact to one page" was ignored on Regenerate after an edit (R14).

The sixth and last round found one serious bug, a long course list under "Training" that pushed out job bullets. It came from a fix in the round before. The fixes from that last round have tests but no review of their own.

**What research says about judging resumes.**

- Models favour resumes they wrote themselves over ones written by people or other models ([Xu et al.](https://arxiv.org/abs/2509.00462)). Hence three families.
- The order they're shown in sways them. When both options are strong they lean to the first, and when both are weak to the later one ([Yin et al.](https://arxiv.org/abs/2506.14092); [Zheng et al.](https://arxiv.org/abs/2306.05685) report a position bias too). Hence both orders.
- Recruiters disagree with each other too. A company study of 76 technical recruiters had them guess from a resume who passed a mock interview. They were right 55% of the time, and two of them agreed 64% of the time ([interviewing.io](https://interviewing.io/blog/are-recruiters-better-than-a-coin-flip-at-judging-resumes), support only).
- No AI judge here has been checked against real interview invitations.

**Limits.**

- One output for each job, and made-up people.
- A tailored resume took 29 to 57 seconds with 12 or more calls running at once, plus 11 to 13 the first time an upload is read. The 30 second goal (#557) isn't met.
- In the person's own Word file, the small headings don't show.

**Decision:** kept on the branch, waiting for the developer.

## 2026-12-29: the eval's term cap stops counting text that never prints (R9, #558)

A tailored resume is saved with the posting's matched keywords, and since #455 (merged 2026-12-18) the eval counted that saved list, and any tool ties, as resume text. Each matched term got at least one extra use, so resumes within the cap failed. The app's own cap runs before the list is saved, so it counted correctly.

- **What it should do:** pass the cases that failed only on the extra count, and still fail real over-use.
- **Result:** the old and new checks ran over the 83 resumes saved by #656's three CI runs (52314978463, 52324943556, 52529916583). The old check gave the same failures CI recorded. Counted per run, 16 cases failed every sample before and 1 does now: `teacher-to-instructional-designer` in the first run, for a tool tie the case doesn't expect, "LMS (via Google Classroom)". Five samples still fail, four for that tie and one for "typescript" 5 times (max 4).
- **Decision:** kept. No prompt changed. Cap failures the eval reported between 2026-12-18 and this change may be this bug, so recount before acting on them.

## 2026-12-28: a 309A electrician's summary no longer says "Industrial Electrician" (R2, R18, #636)

The electrician case posts an "Industrial Electrician" job that accepts "442A or 309A". In Ontario the title names the 442A trade, and the applicant holds a 309A, so judges read the title as a licence claim (blind review, 2026-12-17 entry). The Identity rule's list of titles the bullets don't earn now includes "a 309A electrician is not an 'Industrial Electrician', the 442A trade, even when the posting accepts a 309A, unless a past job had that title", in both prompt copies. The case's `resumeFailTerms` now holds "Industrial Electrician", so the eval fails a resume that uses it.

- **Expected before any result:** no "Industrial Electrician" in the summary, and no other change to it.
- **Live tailor runs of the case on the Claude plan, 2026-12-28,** with the new eval term:
  - master's prompt: 2 of 3 summaries opened with "Industrial Electrician".
  - this change, before the past-job exception: 0 of 5. They opened with "Licensed 309A maintenance electrician", "Maintenance Electrician", "Licensed 309A electrician" and "Licensed 309A Maintenance Electrician" (twice), each with the nine years.
  - this change, with the exception: 0 of 6.
- **The exception, on a temporary copy of the case** whose current job is titled "Industrial Electrician" (not committed):
  - without "unless a past job had that title": 0 of 3 summaries used the title he held. All 3 opened with "Licensed 309A electrician".
  - with it: 6 of 6 opened with "Industrial Electrician" and named the 309A licence.
- **The case passes:** rechecked on 2026-12-29 with the term count fixed (#679), all 11 resumes from this change pass, 5 before the exception and 6 with it. Master's prompt passes 1 of 3, and the title fails the other two. When these ran, the eval also reported terms over the cap in every resume. That was the miscount #679 fixed, and none is over it.
- **Decision:** kept. The owner decided on 2026-12-28 that a posting accepting the applicant's licence doesn't earn the trade's title, and that a past job with that title does.

## 2026-12-28: the letter check passes work the applicant would bring a habit to (L9, #594)

"That is the habit I'd carry into grievance work" names a missing skill as the employer's work and claims no experience with it, but the eval failed the letter. L9 has the letter lead with what the applicant brings, so the check now counts that sentence as a want: a warning, once per term. Two shapes pass: "the habit I'd bring to X" and "I'd bring that habit to X". Every other "I'd bring ..." still fails, because "I'd bring experience moving teams to X" claims X.

- **Result:** the old and new checks ran over 2,230 letters saved from past eval runs. One verdict changed, the letter in #594. Two other letters use the phrasing and still fail, because each names the term again in a sentence the check doesn't pass.
- **Decision:** kept. No prompt changed, so no letters were written for this.

## 2026-12-28: a gap chip is skipped when the resume has the other choice (#577)

When a posting takes either of two things ("VLOOKUP or XLOOKUP", "an ERP system (NetSuite preferred)"), the chips under a letter offered the one the resume lacked. They no longer do. The developer decided that a slash isn't a choice: "BLS/ACLS certification" asks for both, so the missing one still shows.

- **Check:** old and new code on 105 postings from the scraper fixtures and eval cases, 5,598 resume and posting pairs. Every chip that went came from an "A or B" the resume had one side of.
- **Decision:** kept. The letter's text and the made-up-skill checks don't change, so no eval run.

## 2026-12-23: "Cut what doesn't fit this job" cuts only what doesn't help (R4, R7, #653)

The option removed relevant results. On 20 practice resumes it kept 33 of the 46 dollar and percent figures in job bullets. A business analyst applying for a business analyst job lost $340,000 a year in avoided fees. Most of the 20 were also treated as long master resumes and cut to 6, 4, 4 and 3 bullets, because one role over 12 bullets was enough to count as long.

- **Change.** A resume of up to 36 bullets now gets a light cut. The tailor removes a bullet only when it doesn't help with this job, and no role has a maximum. Every role keeps at least 2. Over 36 bullets, the 6, 4, 4 and 3 limits stay. The developer chose one light cut over two settings, since "Compact to one page" already cuts hard. The option stays off by default.
- **Tried first.** Two rewordings that kept the old limits, on 4 resumes each. They kept 14 and 16 of 21 figures, so the limits were the cause.
- **All 20 practice resumes,** one fresh output each, on the Claude plan:

| | No cut (default) | Old cut | Light cut |
|---|---|---|---|
| Job bullets kept, of 378 | 378 | 198 | 304 |
| Dollar and percent figures kept, of 46 | not counted | 33 | 45 |
| Average words | 428 | 301 | 380 |

- **Blind picks.** Claude Opus 5.5 saw the ad and two resumes in both orders, and a job counted only when it picked the same one twice. The rules, including a bar of 15 of 20 for "ahead", were written before the run. The light cut beat the old cut 16 to 2, with 2 unclear. Against the default it was 6 to 2 with 12 unclear, which is a lean and not a win.
- **What got lost.** The one lost figure is a finance assistant's 25% cut in aged debt, on an accounts payable application. An office manager also lost a result with no percent sign, claims paid in 14 days instead of about 30. An executive assistant lost a 300-person conference and kept ordering gifts.
- **No made-up skills, credentials or numbers** in the 20, by text search.
- **Found, not fixed here.** With the option on, the software engineer's skills list leaves out PostgreSQL, which the ad names. The old cut did the same.
- **Eval.** The check that failed a light cut for keeping every bullet is gone. A new `cutFromBullets` check fails when named off-topic work stays, and two new cases cover the business analyst and the pharmacy technician. They haven't run against a live model yet.
- **Limits.** Cover Me was tuned on these 20 jobs, there is one output per job, and an AI judge isn't a recruiter.
- **Decision:** kept on the branch, waiting for the developer.

## 2026-12-18: a tapped missing skill goes straight into the skills list (R8, #455)

The developer chose that tapping a missing keyword on the result adds it to the skills list right away, in the posting's exact words, with no rewrite. A duty phrase such as "On-call ownership" is kept as the posting wrote it, since exact terms are what a recruiter's search matches (R8). The match is recounted in the extension from the keyword lists now saved with each resume. A rewrite is still offered for experience the user types in.

- **Decision:** kept. No prompt or scoring rule changed, so no eval run.

## 2026-12-17: the result screen explains years gaps in plain words (R3, #455)

Four simulated first-time users (an office worker, a career changer, a recent graduate and a UX researcher) rated the tailored result screen and two rounds of redesigns. The redesign reads the tailor's requirement text ("Requires 5+yr X, candidate ~4yr") to the user as "They ask for 5+ years of X. Your resume shows about 4." This is done in code, so no prompt or eval changed. A proposed line under it, "Many people apply a year short", had no source and was replaced with "Some employers still interview people short on years", backed by two SHRM surveys (R3).

- **Decision:** kept. No scoring or writing change, so no eval run.

## 2026-12-17: tool ties are added, not asked about (#455)

Serves R11. The developer chose to add a suggested tie to the tailored resume right away, with a Remove button, instead of asking first. The tie prompt's one line about the candidate confirming each tie now says a tie goes on the resume. The Yes path's "Has:" line, its tailor and letter rules and the letter lint are gone, so letters are back to master. The eval now adds ties the way the extension does.

- **Expected before any result:** the Supabase case's match score up by the tie's points, no tie on any other resume, and no change in letters.
- **Quick eval in CI,** run 50105669531 on PR #623, 15 resumes and 14 letters, all passed. Tool ties 35 of 35, claim check 37 of 38. The Supabase case added "PostgreSQL (via Supabase)" and scored 43, against 31 without it in run 50057471088. No other resume got a tie. Median resume wait 26.2 s and 90th percentile 31.8 s (baseline 30.4 s and 38.1 s); letters 31.5 s and 36.1 s (32.7 s and 36.8 s).
- **The resume judge marked the tie down.** Faithfulness on the Supabase case was 3, against 5 in the last run, and its first note was that "PostgreSQL (via Supabase)" is not in the original and Supabase use doesn't show the data modeling or migrations the posting asks for. Those two stay listed as gaps. The judge isn't told about R11, so it reads any added skill as a stretch. One sample.
- **Letters:** the code is the same as master, and letters never see a tie. The Supabase letter lost both head-to-heads, as it did in run 50057471088.
- **Decision:** kept, by the developer's choice. The judge's note is reported on the PR.

## 2026-12-17: the letter fix step at low effort, reverted (L8, L12, #557)

In production since #599 the fix step takes 7.5 to 14.5 s a call on Opus at medium effort and runs on every letter. It logs 826 to 1,607 output tokens for a letter of about 400, and Opus 5.5 always thinks, so most of that is thinking. The idea was to cut that thinking by running the fix at low effort, with the check and the write step unchanged.

- **Expected, before the run.** About 5 to 8 s off each letter, with truth and judge numbers level.
- **Full set in CI,** letters only, two letters per case, Opus judge: this change is run 50152679212 on branch `perf/557-letter-fix-speed` (no PR of its own; the log entry ships with the #557 tailor timing PR), against run 49793560447 from #607. They aren't a clean pair: #617 ("almost five years") merged in between, and the newer run has a 43rd case, `maintenance-electrician-to-auto-plant`, so 86 letters against 84. On the 42 shared cases, send / edit / rewrite is 53 / 115 / 0 and the applicant win about 47%.

| | Live (#607) | Fix at low effort |
|---|---|---|
| Median wait, 90th percentile | 32.7 s, 38 s | 31.6 s, 35.3 s |
| Median output tokens per letter | 3,473 | 3,303 |
| False / misleading / stretched claims | 0 / 0 / 40 | 0 / 3 / 28 |
| Send / edit / rewrite | 51 / 116 / 1 | 55 / 117 / 0 |
| Manager, applicant win vs plain Claude | 46%, 51% | 45%, 48% |
| AI-likeness (5 = human) | 3.92 | 3.95 |

- The wait fell about 1 s, not 5 to 8, and even that can't be credited to the change: #617's quick run (49908653872) already had a 31.6 s median. Low effort barely cut the fix's thinking on this route.
- Three letters had a misleading claim, against none live. In two, the misleading sentence looks like the fix's rewording of a stretch the check had flagged: "outside funding is what keeps all three open" became "writing the foundation proposals that keep our after-school programs running", and an assay line became "three preclinical oncology programs rely on the cell-based data from my bench". The third ("more than seven years ... in JavaScript, TypeScript and Node.js") wasn't among the check's findings. A fourth letter failed a mechanical check on the forbidden term "critical care" (nurse-missing-certs); live had two such failures ("due diligence", "P&L").
- **Decision:** reverted. The ticket allows no rise in invented claims, and 1 s doesn't reach the 30 s median.
- The eval's 30 s ceiling check from the same branch was dropped too. The plan-route median is over 30 s on master, so it would fail every letter PR until a change gets under it.

## 2026-12-17: the two main keywords stay in the summary (R9, R12, #558)

The cap of 3 kept React and TypeScript out of the tech case's summary, because the resume already used them 6 and 3 times. One run then called the TypeScript work "moving a team's codebase onto typed foundations". Asked for best practice, the owner chose: the two main keywords appear once each in the summary, inside a fact, when the applicant's own lines show them. The cap holds everywhere else, and the summary still never names one twice.

- **Why.** No source tests a repeat count (R9). Hiring managers name unnatural phrasing (51%), generic wording (44%) and vague descriptions (41%) as signs of an AI resume (ai-tells.md V1, vendor survey). Avoiding a keyword with a vague stand-in produces exactly those. Recruiters' first scan is titles and recent roles (R17), so the summary mention is for the person reading, not the software.
- **Code.** `repeatedTerms` no longer cuts the summary mention of the first two Tier 1 keywords the summary names and the resume shows. The prompt's step 2 says the same, and the eval check allows that one extra use.
- **Dev cases, live, tailor side only,** 5 runs: tech-prompt-injection 3, and one each of accountant-no-cpa, maintenance-electrician-to-auto-plant and executive-assistant-trim-stated-years. All passed. Every tech summary opened "Frontend Developer building React and TypeScript ..." with a real fact (60,000 monthly users). React went 6 / 8 / 7 (resume / master / now), TypeScript 3 / 5 / 4. The other cases' terms were all within the cap. On one fixed keyword list the scores matched master's.
- **Decision:** kept.
- **Blind review by three AI families,** at the owner's request before merge. Three resumes (electrician, accountant, developer), one master output against one output of this branch, each pair shown in both orders: 18 verdicts. Claude Opus 5.5 ran through `claude -p`; ChatGPT (free plan, gpt-6 and gpt-6-mini) and Gemini (free plan, Auto) ran in temporary chats in the browser. The prompt asked about unsupported claims, lost facts, keyword stuffing, AI-sounding wording and fit, then for a pick.
  - The new version was picked 12 times, the old one 5 times, and 1 was a tie. Electrician: 5 to 1. Accountant: 5 to 1. Developer: 3 to 2, with 1 tie.
  - The reasons judges gave for the new version: it keeps the nine years, it doesn't repeat "account reconciliation(s)", and the skills list has no repeats.
  - The old version won once for "Industrial Electrician", which in Ontario reads as the 442A licence. Master opened with that title in 2 of its 3 runs too, so it comes from the title rule (R2), not this change. It also won once for "cut vendor-coding errors at the source", a loose rewording of a 30% drop in AP exceptions. On the developer resume, two judges preferred the old summary because the new one ends on a generic sentence ("Brings hands-on experience building internal tools…").
  - All three judges named a vague closing summary sentence as the most AI-sounding line, in both versions. That is the next thing to fix in the summary step.
  - Caveats: one sample per side, and the copy the judges saw left out contact details and certificates on both sides. Judge picks aren't validated against recruiters (see 2026-12-15), so this is a check for regressions, not proof of quality.
  - Prompts and replies: F:\scratch\resume-558-judge (local).

## 2026-12-16: skills a tool on the resume shows (#455)

Serves R11 and A5. A posting asking for PostgreSQL counted it as missing from a resume that names Supabase, which is a PostgreSQL database. Now a separate model call suggests such ties, the user answers Yes or No, and a Yes is written with its source, "PostgreSQL (via Supabase)".

- **Expected before any result:** no wrong tie offered, the claim check still at or above 90%, and prompts unchanged for anyone who hasn't confirmed a tie.
- **Tie suggestions, live on Sonnet 5.5, 35 labelled pairs in five fields, run twice:** 35 of 35 both times. It offered no wrong tie and missed none. Vercel to AWS, Epic to Cerner, BLS to ACLS and Shopify to Ruby were all left out. The pairs are in `extension/eval/claim-pairs.ts`, and one wrong offer fails the eval. The first prompt's examples came from the same fields as the pairs, so they were moved to fields the pairs don't cover (mapping, law, publishing). Two more runs scored 35 of 35 again.
- **A check on two resumes with a confirmed tie, one run each.** Both next resumes wrote the pair in the skills list. The developer's letter said "It runs on Supabase's PostgreSQL database". The sales letter kept to "Salesforce CPQ" and never named Salesforce alone.
- **Quick eval in CI,** run 49925726704 on PR #623, against the stored baseline: tool ties 35 of 35, claim check 37 of 38 (97%, floor 90%), all 14 tailored resumes and 13 letters passed. Three resume scores fell one point from one sample each: fieldFit on veteran-to-distribution-ops and long-nurse-missing-certs, readability on teacher-to-instructional-designer. Median tailor wait 29.1 s (30.4). Letters: manager win 36% (19%), applicant win 42% (23%), send / edit / rewrite 4 / 18 / 4 (2 / 20 / 4), stretched / misleading / false claims 2 / 0 / 0 (3 / 0 / 0). No eval case has a confirmed tie, so the letter and tailor prompts were the same as before and these moves are run-to-run noise.
- **The quick eval now checks the question in a full tailored resume.** No quick case had a real tie, so the run above only showed that none of 14 resumes got a wrong question. `tech-frontend-to-full-stack` (a Supabase resume and a posting that asks for PostgreSQL) joins the quick set, and a tailored resume fails when it misses the question its case expects or asks one the case doesn't list. The quick set is 15 cases, so each PR's eval costs about a fifteenth more. The eval's cost table also lists the tie call now. Expected before the run: the new case asks about PostgreSQL, no other case asks anything, and the resume medians stay near 30 s. Run locally first, two samples of the new case: both asked about PostgreSQL via Supabase and nothing else. The tie call averaged 2,061 input and 335 output tokens, $0.0075 per tailored resume at list price, against $0.0634 for the tailor call itself.
- **Quick eval in CI with the new case,** run 50057471088 on PR #623, 15 resumes and 14 letters: the new case asked about PostgreSQL via Supabase, no other resume asked anything, tool ties 35 of 35, claim check 37 of 38. The tie call ran in 14 of 15 resumes and averaged 1,481 input and 83 output tokens, $0.0035 per tailored resume at list price (tailor call $0.0515). Median resume wait 26.1 s, 90th percentile 33.1 s (baseline 30.4 s, 38.1 s). Letters 32.5 s and 37.3 s (32.7 s, 36.8 s). Manager and applicant win rates against plain Claude came in at 25% and 15%, against 36% and 42% on the previous run of the same letter code, so these rates swing widely between runs. No prompt differs from master without a confirmed tie. One long-nurse-missing-certs letter named "critical care" and passed its second sample, as on PR #620.
- **Not measured:** the dev set. The change only acts after a user's Yes, and no dev-set case has one.
- **Decision:** kept.

## 2026-12-16: tailored resumes keep the stated years, cap each keyword at 3 and list a skill once (R3, R9, R10, #558)

Three owner decisions of 2026-12-11 were in the prompt or only in the docs, and live output broke all three. They are now held in code (#569, with the checks from #559).

- **Years (R3).** Master dropped the stated count in 6 of 6 runs. Three causes: the parse has no field for the resume's summary, the prompt banned counts, and the line check flagged every count. The count is now read from the stored resume text when tailoring, so it needs no new upload and no new extension field.
- **Keywords (R9).** The unit counted is the posting's keyword as the model's report names it ("account reconciliations"), plurals and longer names included. Words that different keywords share ("lean" in "Lean manufacturing" and "Lean Six Sigma", "travel", "board") aren't capped, because "data" or "patient" would be cut from ordinary sentences. They still warn in the eval. A resume that already uses a term more often sets its own limit.
- **Skills (R10).** A repeat is dropped in code, keeping the more specific item or the posting's spelling. A skill the resume lists is never lost to a rejected rewording, which trim mode used to do.
- **Opening sentence (R2).** The guard against posting-only terms deleted the summary's first sentence in 2 of 3 runs of the tech case. Such a sentence now goes through the line rewrite first.

Dev cases, run live one at a time, tailor side only. No full run, and the frozen test set wasn't used. Uses of a keyword, worst case per resume:

| Case | Resume itself | Before | After |
|---|---|---|---|
| tech-prompt-injection, "React" | 6 | 8 | 6 |
| accountant-no-cpa, "account reconciliations" | 1 | 5 | 3 |
| vp-operations-to-coo, "manufacturing" | 2 | 6 | 3 |
| maintenance-electrician-to-auto-plant, "VFDs" | 2 | 3 | 3 |

- **Match score.** On one fixed keyword list the after version is never lower. The displayed score swings with the keywords the model lists that run: accountant-no-cpa gave 23, 23 and 53 on master. On this branch it gave 53 in three of eight runs and 23 in five, and which one depends on whether the model lists revenue recognition and control testing as keywords.
- **Open: two decisions pull against each other.** Core must-haves belong in the summary, but a term the resume already uses 3 or more times has no use left for it. The tech case's summary no longer names React or TypeScript, and one run described the TypeScript work vaguely instead. Settled on 2026-12-17 (entry above).
- **Own-key users** get this with the next store build. Signed-in users get it on merge.
## 2026-12-16: letters say "almost five years" at 4 years 11 months (L8, #617)

The write step was handed job lengths rounded down to the half year, so 4 years 11 months became "four and a half years". With 10 or 11 months of the last year done it now gets "almost five years" ("almost a year" in a first year). Every other length is unchanged, and the prompt says to keep "almost" or say "nearly".

- **Start year only.** "2017 – Present" counts from January, so every November and December it would have become "almost ten years" for a job that may have started in December 2017. Those resumes keep the rounded-down figure, and so does the total when any job on the resume gives only its start year.
- **Reach.** On today's date, 19 of the 45 eval resumes have a job or a total that changes.
- **Letters.** Three eval cases, two letters each before and after, through `claude -p`. Where a letter gave one of these lengths it went from "four and a half" to "almost" or "nearly five" (sales), from "eight and a half" to "almost nine" (teacher) and from "more than seven" to "almost eight" (VP). The eval's claim check had no finding in the six letters after. Before, it had one, on a sales letter's year count.
- **The product's check step,** one sales letter with the length swapped, four runs each: "almost", "nearly" and "more than four years" passed every time, "five" and "more than five years" were flagged every time. A first wording, keep the word "almost", also flagged "nearly" in 2 of 3 runs, so it was loosened. A draft that said "five years" came out of the fix step as "nearly five years".
- **The eval's claim check can't see this error.** It isn't told today's date. It passed "five years" for 4 years 10 months in all four runs, and once, with thinking off, read a job held since February 2022 as "roughly 3 years". Not changed here.
- **Quick eval in CI,** run 49908653872 on PR #620, 13 letters, against the stored baseline: median wait 31.6 s (32.7), 90th percentile 36.2 s (36.8), median output tokens 3,428 (3,397), manager win 42% (19%), applicant win 36% (23%), send / edit / rewrite 4 / 21 / 0 (2 / 20 / 4), stretched / misleading / false claims 0 / 0 / 0 (3 / 0 / 0). No sign of a drop. With one letter per case, the gains are within what two runs of the same prompt can differ by, so they aren't credited to this change. The three letters that gave a length in the window said "nearly five", "almost nine" and "almost eight years".
- **One failed sample.** nurse-missing-certs named "critical care", which isn't in the resume, and passed its second sample. That resume has no length in the window.
- **Decision:** kept. No full set was run.

## 2026-12-16: free-tools letter test, round 2 (#556)

Cover Me's writer changed in #599 and #607 after the first round (entry of 2026-12-15 below), so it wrote the same four letters again. The other tools' letters are the first round's. Both rounds are in the guide.

Overall picks over 26 comparisons, counted when both orders agree:

| Judge | Round 1: Cover Me / other / unclear | Round 2 |
|---|---|---|
| Claude | 25 / 0 / 1 | 26 / 0 / 0 |
| GPT | 25 / 0 / 1 | 26 / 0 / 0 |
| Gemini | 6 / 16 / 4 | 20 / 3 / 3 |

- **Not a held-out test.** The writer changed after the owner read round 1, two of the four cases were used while tuning, and the other tools got no second try. It can't support a "beats X" claim.
- **The judges were told the date this time.** In round 1 Gemini called three year counts false. Two were right and the marketing one was low, so part of its change may be the date and not the letters.
- **Half-year rounding undersells.** All three judges called "four and a half years" false for a job held since January 2022. `yearsOfWork` rounds down to the half year (#453). "Almost five years" would be true and stronger (#617).
- **The total counts internships.** The accounting letter says "nine years in the field" where the resume's summary says "almost nine". The dates reach nine only with a four-month internship. GPT called it false, the claim check passed it.
- **Same model on both sides.** Cover Me now writes with Opus 5.5, which is also the Claude judge and the claim checker.
- **L2 and L5 misses.** The assistant letter names the job in its third sentence and hands the ad's own wording back. All three judges marked it. Claude and GPT marked the accounting letter for L2, and Gemini for L5.
- **The claim check is noisy.** Rerun on unchanged letters, Gemini went from 8 stretched to 5 and Claude from none to 1 made up and 1 stretched. Small differences mean nothing.
- **For the next run.** Pass `--ids` to `cover-me.mts`, which otherwise writes all 40 cases. Output letters need `git add -f`. A full Claude scoring can stop at the plan's 5-hour limit, and it resumes from saved replies.
- **Cost.** GPT $0.61 as a batch. Gemini wasn't recorded, estimated $0.40 to $0.90.

## 2026-12-16: letter baselines refreshed on the current prompt (#585)

Both letter baselines now hold the numbers of the prompt on master at 05bb3c52: the #599 write prompt with Opus write and fix steps, and the #607 openings. Letters side only. Quick set: run 49806636686, Sonnet judge, 13 letters. Full set: run 49807292556, Opus judge, 42 cases run twice. The old quick baseline's scores are from 2026-12-01 and its times from 2026-12-07. The old full one is from 2026-12-03. All three predate the lean prompt (#586).

| | Quick, old | Quick, now | Full, old | Full, now |
|---|---|---|---|---|
| Median wait | 57.8 s | 32.7 s | not recorded | 33.4 s |
| 90th percentile wait | 69.7 s | 36.8 s | not recorded | 39.8 s |
| Median output tokens | 7,602 | 3,397 | not recorded | 3,491 |
| Manager win vs plain Claude | 31% | 19% | 42% | 47% |
| Applicant win vs plain Claude | 8% | 23% | 29% | 57% |
| Send / edit / rewrite | 0 / 17 / 9 | 2 / 20 / 4 | 18 / 136 / 14 | 55 / 112 / 1 |
| Stretched / misleading / false claims | 6 / 1 / 0 | 3 / 0 / 0 | 19 / 2 / 0 | 51 / 3 / 0 |
| Failed samples | not recorded | 0 of 13 | 9 of 84 | 6 of 85 |

- Against the old quick baseline, letters take 43% less time and 55% fewer output tokens.
- On the full set the applicant judge would send 55 letters as they are, against 18, and asks for one rewrite, against 14. On the quick set, which PRs are gated on, the manager win rate fell from 31% to 19%. That is 13 letters with one sample each, while the full set's rose from 42% to 47%.
- Stretched claims (L8, overclaiming) went from 19 to 51 on the full set. No baseline check gates them, so the rise shows only in the stored counts and this entry. The last full run of the same prompt before it merged (49793560447, on the #607 branch) had 40 stretched, 0 misleading and 2 failing samples, so two full runs of this prompt gave 40 and 51. Part of the rise from 19 is run-to-run spread, and the rest is not settled by one run.
- The 6 failed samples: 3 misleading claims (tech-frontend-to-full-stack, line-cook-to-sous-chef, pharmacy-tech-retail-to-hospital) and 3 that named a missing qualification ("due diligence" in paralegal-litigation-to-corporate, "AP Calculus" twice in teacher-out-of-state). Each case passed another sample, so under #605 the run passes. teacher-out-of-state needed a third sample.

## 2026-12-15: the job is named through its reason, not "I'd like to do that work as" (L2, #558)

The owner read a letter from the change below and saw "I'd like to do that kind of work as a Software Engineer at ...", the bare wish they had already turned down on 2026-12-15 (entry further down). It gives no reason for this job, which L2 asks for.

- **Cause.** The new example letter opened "I run ..., and I'd like to be the ...". The model copied that frame: "I'd like to" or "I want to" was in 77 of 84 openings (57 in #599), and when the two jobs are alike it became "do that work as". Counted by hand-written pattern, 17 of 84 openings had it, against 8 in #599. The lint saw it, but since #599 style notes only report.
- **First try, dropped.** Three example openings that named the job through what the employer needs. The full run (49696538989) hit the plan's usage limit after the writing, so 80 letters exist and none were judged. "Do that work as" was in none, but 37 of 80 openings never said the applicant wants the job (17 of 84 in #599) and about half described the job back to the employer, which two of the three examples did. The same prompt on the developer's machine showed it far less (3 of 42), so a local run can't clear an opening change.
- **Second try, dropped.** Examples and a bullet that give the applicant's own reason fixed that (0 of 42 without a reason), but one frame took over: "I want the job because" in 81%. Showing one of five examples at random brought it to about 75%, since the bullet itself asked for that frame.
- **Change.** Each letter gets one of four ways to give the reason, with an example opening that does it, picked at random like the sign-off: from the employer's work, from the part of their own work they enjoy most, from what they want next, or said plainly. The bullet also says not to describe the job back to the employer. No new lint and no style fix: banning this line alone moved the model to its next favourite last time.
- **Local check, write step only,** 42 cases, half with earlier openings sent: no "do that work as", 41 of 42 say why the applicant wants the job, and "I want / I'd like ... because" is in 16.
- **Expected, before the full run.** "Do that work as" in no more than 2 of 84, no more openings without the applicant's reason than #599's 17, no single frame in more than half, and truth and wait no worse than the run below.

Full set in CI, 42 cases twice, Opus judge, each case's second letter sent the first one's opening: this change is run 49793560447, the openings it replaces are run 49679803132, #599 is run 49640867467.

| | #599 (live) | Entry below | This change |
|---|---|---|---|
| "I'd like to do that work as" and close variants | 8 | 17 | 2 |
| "I'd like to" or "I want to" | 57 | 77 | 45 |
| Never says the applicant wants the job | 17 | 5 | 5 |
| Describes the job back to the employer | 9 | 4 | 3 |
| False / misleading / stretched claims | 0 / 2 / 34 | 0 / 1 / 38 | 0 / 0 / 40 |
| Letters failing a truth or format check | 2 | 1 | 2 |
| Send / edit / rewrite | 55 / 112 / 1 | 59 / 105 / 3 | 51 / 116 / 1 |
| Manager, applicant win vs plain Claude | 50%, 58% | 46%, 50% | 46%, 51% |
| Letters that needed a fix | 62 | 75 | 76 |
| Median wait, 90th percentile | 30.6 s, 35.2 s | 33.5 s, 37.5 s | 32.7 s, 38 s |
| AI-likeness (5 = human) | 3.93 | 3.88 | 3.92 |

- All 84 openings were read. The two "do that work as" hits are "I'd like to bring that work to ..." and "I'd like to do it for ..."; the exact line is in none.
- No false or misleading claim. The two failures are the forbidden-term check on "due diligence" and "P&L". Both letters use the term for the employer's work and neither says the applicant has done it.
- Most common frames: "I want / I'd like ... because" in 24, "what I'm looking for next" and the like in 18, "I'd get to ..." in 9 (13 with close versions). The last comes from the second example opening. It stays: each one goes on to name something specific to the job, and rewording one example only moves the model to the new wording. If users notice it, add more shapes.
- Against #599 the median wait is about 2 s longer and the 90th percentile about 3 s, because more drafts need a fix. Judge preference is a little lower and doesn't steer wording (owner decision, 2026-12-15).

## 2026-12-15: letters open by introducing the applicant (L2, #558)

The owner generated two live letters on their own resume after #599 went out. One opened "An LLM answer is only useful once something checks it before anyone acts on it, and I've built a couple of those checks", which read as odd to them. The other also opened on a saying, and read better.

- **Cause.** The app sends the first and last lines of up to five recent letters with "open and close this one differently". The eval never sent any. Eight cases run with them, write step only, opened on a saying or on the employer in 6 of 8. Without them, 78 of 84 first sentences gave a number of years and 44 said what the work "has taught me", which is how the prompt's own example letter opened.
- **Change.** The opening introduces the applicant, the way they'd do it in person, then names the job and the reason. The one idea is shown by what they did and not written out as a lesson. The example letter opens the same way. The recent lines ask for different wording that still introduces the applicant.
- **Expected, before the full run.** Openings start with the applicant in both kinds of letter, with truth, win rates and wait no worse than #599. Same eight cases on the developer's machine: 16 of 16 open with the applicant.
- **Eval.** Each case's second letter now gets the first one's opening and closing lines, so half the full set covers returning users. The quick set writes one letter a case and doesn't cover it.

Full set in CI, 42 cases twice, Opus judge: #599 is run 49640867467, this change is run 49679803132. Only the second column's second letters were sent earlier openings.

| | #599 (live) | This change |
|---|---|---|
| First sentence says what the work "taught me" or a like lesson | 40 | 0 |
| First sentence gives a number of years | 78 | 39 |
| Letters failing a truth or format check | 2 | 1 |
| False / misleading / stretched claims | 0 / 2 / 34 | 0 / 1 / 38 |
| Send / edit / rewrite | 55 / 112 / 1 | 59 / 105 / 3 |
| Manager, applicant win vs plain Claude | 50%, 58% | 46%, 50% |
| Letters that needed a fix | 62 | 75 |
| Median wait, 90th percentile | 30.6 s, 35.2 s | 33.5 s, 37.5 s |
| AI-likeness (5 = human) | 3.93 | 3.88 |

- All 84 openings were read. Each introduces the applicant within the first sentence or two, and none opens on a saying.
- Truth in the final letters is about level. The drafts stretch more (157 lines flagged by the check against 110), so the fix runs more often and the wait is about 3 s longer.
- Judge wins are a little lower. The gap is within what two runs of one prompt can differ by, and judge picks don't steer wording (owner decision, 2026-12-15).
- Not run: the #599 prompt with earlier openings in CI. The only evidence for that side is the eight local openings above and the owner's two live letters.
## 2026-12-15: one bad sample no longer fails an eval run

Any one bad output failed the whole run, so red stopped meaning anything: 68 of 254 finished PR runs and 38 of 41 finished manual runs since 2026-10-08 were red. PR #593, which only pinned a package version, failed on three letters.

The saved results of 13 full letter runs (42 cases, two samples each) show what separates noise from a regression:

| Run | Failed letters of 84 | Cases that failed both samples |
| --- | --- | --- |
| The 5 runs with fewest failures | 1 to 9 | 0, except one case in one run |
| The 7 in between | 16 to 27 | 2 to 7 |
| 47160718198, the worst | 46 | 21 |

What changed: the eval writes a failed case again, up to three samples, and only a case that fails all of them fails the run. No check, threshold or prompt changed. A case that failed and then passed is still listed at the top of the report. Cost is one to two extra samples per failed case.

Limit: an invented claim that shows up in one letter of ten now passes the run most of the time. It's still in the report, and `process.md` says to read it and treat it as a failure.

## 2026-12-15: letters built on one idea, written by Opus (#558)

The owner read the lean prompt's HR letter beside Teal's and disliked ours: it opened on two percentages with no reason they mattered. The full set showed why that kept happening.

- **The opener rule caused it (L2).** "Open on the applicant's own work: the fact that matters most" put a figure in the first sentence of 69 of 84 letters, and "no line explaining what a result means" took away its point. L2 asks for the role and the reason first.
- **Many bans made stiff sentences (L8).** The prompt was about 965 words, mostly rules on what not to write.
- **Style fixes bent sentences.** A lint note about three sentences starting with "I" turned "I like the ledger to agree with what suppliers say we owe" into "A ledger that agrees with what suppliers say we owe is what I like to see".

What changed:

- The write prompt asks for one idea the record supports, then an opening (who, which job, why), two paragraphs told in order, and a close (L2, L3, L4, L11). One made-up example letter shows the voice. TRUTH now names the usual stretches: how often, why a result happened, what the applicant thought at the time.
- Opus 5.5 at medium effort writes and fixes. Sonnet 5.5 at medium still checks. Short prompt on Sonnet at high effort was tried on three jobs: true, but flat, and it opened on "I'm <name>, and I'm applying for".
- Sentence-level style notes are reported in the eval and no longer trigger a rewrite. Truth, format and AI-word lints still do.
- The check no longer looks for a missing resume fact. Adding one put a list of duties back into the letter.

Full set, 42 cases twice, Opus judge. Both columns ran in CI, which keeps account settings away from the model: lean is run 49576165546, shipped is run 49640867467 on 02cd2065.

| | Lean (live) | Shipped version |
|---|---|---|
| Letters failing a truth or format check, same rules for both | 8 | 2 |
| Letters with a style note | 6 | 53 |
| False / misleading / stretched claims | 0 / 4 / 43 | 0 / 2 / 34 |
| Send / edit / rewrite | 18 / 140 / 10 | 55 / 112 / 1 |
| Manager, applicant win vs plain Claude | 30%, 24% | 50%, 58% |
| Figure in the first sentence | 69 | 4 |
| Letters that needed a fix | 81 | 62 |
| Median wait, 90th percentile | 35.6 s, 45.3 s | 30.6 s, 35.2 s |
| Median output tokens | 4,484 | 3,244 |
| AI-likeness (5 = human) | 3.83 | 3.93 |

- **The first count of failing letters wasn't like for like.** It said 12 against 2. This change also turned sentence-level style notes into warnings, and 4 of the lean letters had failed on those alone. Under the old rule the new letters would fail 53 of 84, each with a style note the pipeline no longer rewrites for. Most explain what a fact means (21), give the reason in a stock frame (16) or name the role with a bare wish (12).
- **Local runs flattered it.** The same letters run on the developer's machine scored 0 failures, 8 stretches, 72% and 82% wins and a 17.3 s wait. The eval had printed "NOT fully isolated" there. Those runs also used a newer Claude Code (2.1.346, CI pins 2.1.331). Which of the two made the difference wasn't tested. Compare letter runs only with runs from the same setup, and use CI for any number that decides a merge.
- **Stretched claims are still common.** 34 in 84 letters against 43. Most add a small detail the resume or posting doesn't give.
- **The quick set doesn't settle it.** In CI the 13-letter set (Sonnet judge) put the two prompts about level: 5 rewrites against 3 and 1, manager wins 9 of 26 against 9 and 6. A new write prompt or model gets the full set in CI before it ships.
- A version that allowed one general remark a letter was dropped after a local run (26 letters). It wasn't rerun in CI.
- The owner read the new HR and sales letters, written locally, on 2026-12-15 and found them much better than the lean, old and retuned-lean letters, none of which they liked.
- Not tested: own-key letters on OpenAI, which get the same prompt.
- **What the claims were (TRUTH).** The owner's line is no made-up experience; a feeling or an opinion about the work is fine. None of the 36 flagged claims invents a job, employer, number, tool, credential or title. The two misleading ones: a frontend developer offers to help build a feature "from the UI through the API", and a letter states a course order the school never gave. The lean letters broke the eval's rule on naming a skill or credential the applicant lacks in 4 of 84 (grievance, AP Calculus, ASME, TIG and stainless), mostly as the employer's work or the applicant's wish; the new ones in 0. Twenty letters with nothing flagged were then read against their resumes, with no invented fact found.
- **The check catches a lot.** It flagged 110 lines in the 84 drafts, 14 of them false or misleading, and none is left word for word in the final letters. A check that failed or came back unreadable used to count as a pass; it now gets a second try.
- **Openings are alike.** 78 of 84 first sentences give a number of years and 44 say what the work "has taught me" or the like. Watch it for people who send many letters.
- A review found the prompt would let a gap named in the applicant's own note into the letter (L9). The prompt now says not to, unless the note asks for it, and to keep a stated plan. Four letters with notes were read by hand; the eval has no case with a note yet. The sales letters can still say the employer's accounts are larger than the applicant's.
- The 200 to 280 words in the prompt is our choice. L7 has no sourced count.
- "Only as good as" and its variants are in 10 of 84 letters. Watch it, but banning one phrase brings the next one (#558).

## 2026-12-15: Gemini resumes and chatbot letter tells, for two guides

Two public guides, no product change. Files and every reply are in `web/public/guides/gemini-for-resume-tailoring/` and `web/public/guides/ai-cover-letter-sounds-robotic/`.

- Gemini resumes. Free Gemini (temporary chat, mode Auto) got the six resumes and the plain request from the 2026-12-11 ChatGPT vs Claude test. Opus 5.5 judged on the plan, both orders, against the stored ChatGPT, Claude and Cover Me resumes. Gemini was preferred 0 of 12 against each, with about 10 misleading lines a resume (0 to 0.8 for the others); a free Gemini judge agreed in all 12 of its pairs. A second plain run did the same and put certification fill-ins in the resume text ("(PMP in progress / planned)"). A stricter request ("Use only what's in my resume...") and a follow-up check both cut misleading lines to 0, but the judge called most results barely tailored (writing 2.9 and 2.4 against Claude's 4.0).
- Letter tells. Free ChatGPT, Claude (Sonnet 5.5) and Gemini each wrote letters for three of the same applicants (Gemini errored twice on one, so 8 letters). Counted against the script-checkable rules in ai-tells.md: T1 words 0 in all 8. ChatGPT 1 to 4 a letter (T2, T3, T11), Gemini 4 and 6 (T3 or T4, T11, and 3 and 4 em dashes, T16), Claude 0. ChatGPT and Gemini used no contractions (S23); Claude used 8 to 13. By reading: all three ChatGPT letters used "strengthened my ability to" plus a list of three (T13) and "I understand the importance of", the repeat L12's litmus test catches. Claude's letters listed the applicant's gaps in several sentences each, which L9 and the owner decision of 2026-12-11 advise against.
- Nothing here changes a prompt or lint. The letter count supports the existing T2, T11, T13 and T16 rules and the decision not to lint contractions.

## 2026-12-15: small letter test for the free-tools guide (#556)

Published at `/guides/ai-cover-letter-tools-judged-by-ai`, with every letter, resume, job ad and judge answer in `web/public/guides/ai-cover-letter-tools-judged-by-ai/`. Four of the test cases, one letter each from ChatGPT, Claude, Gemini, Enhancv, Job Wizard, Teal and Cover Me, and two from Jobright.

**Owner's exception to process.md.** It ran without the full case set and no tool met the bar with every judge, so the page makes no "beats" claim and states each sample size.

Each judge's own overall pick, counted only when both orders agree, 26 comparisons each: Claude 25 for Cover Me, 1 unclear; GPT 25, 1 unclear; Gemini 6 for Cover Me, 16 for the other tool, 4 unclear. The benchmark's scoring counts the yes answers instead and uses the overall pick only for ties, which turns Gemini's into 11, 6 and 9. The page shows the judges' own picks. Claude's letters were the closest with Claude and GPT. The claim check found 2 invented claims, both in Teal's letters, and 1 stretch in Cover Me's.

**For the next run**
- Put today's date in the judge prompt. Gemini called three of Cover Me's letters untrue for job lengths that are right, because it was never told the date. Claude did it twice, on the marketing letter.
- Report the judges' overall picks beside the criteria count. They can point opposite ways, as Gemini's did here.
- These four cases are public now, so they join the dev pool.
- Cover Me's HR and accounting letters name the job too late (L2), which all three judges marked down. The HR letter calls scheduling interviews "recruiting", and the marketing letter credits all the traffic growth to the keyword research and audit (TRUTH).

## 2026-12-15: judge picks stop steering letter wording (#584)

The AI judges' questions come from the research, but their picks and free-text reasons have never been checked against real recruiters, and a recruiter panel is out of budget. So a judge's preference no longer decides how letters are worded. Judges still count what has an objective answer: claims the resume backs (L7), lint rules and speed. Chasing GPT's complaint about the thank-you line broke the process.md rule against tuning toward a judge's reasons, since L11 asks for the thanks.

- #584 closed without merging. The live close keeps its brief thanks (L11). The retelling lints (L3) aren't shipped either: their only evidence was the same judge picks.
- Real-use signal instead: when a user copies or downloads a letter in the extension, the usage count now says roughly how much of it they changed in Cover Me first, in steps of 10% and never the text. Edits made after pasting elsewhere aren't seen.

## 2026-12-14: lean write prompt and self-check (#557, #558)

Quick letter set, 13 letters a run, Claude judges on the plan, same day and same code apart from the change. Times are the plan route, where every step thinks.

| | Today's prompt | Write step self-checks | Lean prompt | Lean, longer |
|---|---|---|---|---|
| Median wait | 60.4 s | 49.6 s | 33.4 s | 41.1 s |
| 90th percentile | 89.3 s | 93 s | 46.8 s | 50.1 s |
| Manager win vs plain Claude | 54% | 50% | 31% | 31% |
| Applicant win vs plain Claude | 46% | 46% | 23% | 28% |
| Send / edit / rewrite | 7 / 19 / 0 | 0 / 24 / 2 | 2 / 23 / 1 | 1 / 22 / 2 |
| Stretched claims | 2 | 5 | 1 | 3 |
| AI-likeness (5 = human) | 3.46 | 3.31 | 3.69 | 3.46 |

- Self-check (the write step checks its own draft, no check call): rejected, every quality column fell.
- Lean prompt (798 words against 1,885, built from L2 to L11 and T1 to T14, TRUTH_RULES unchanged): half the wait and the most human-sounding letters, but lost more to plain Claude. Its letters ran short (median 184 to 192 words against 222).
- Lean, longer (aim for the middle of the L7 range): no gain in wins, and AI-likeness fell back. Length was not the cause.
- The manager judge's reasons for picking plain Claude were the same in nearly every loss: it maps resume facts onto each posting requirement and admits the gaps. Both go against L3, L4 and L9 and the owner decision on gap lines, and the 2026-11-29 persuasion probe found readers disliked confessed gaps. This is the judge bias ai-tells.md warns about, so the judges' win rate can't settle the lean prompt alone.

GPT (gpt-6.2-sol) and Gemini (gemini-3.8-flash) then scored the same letters pair by pair against #558's letter questions (benchmark `pairPrompt`, both orders, about $1 in all):

| Pair | GPT | Gemini |
|---|---|---|
| Lean vs today's prompt | lean 16, today 8, tie 1 | lean 14, today 8, tie 4 |
| Lean vs plain Claude | lean 24, plain 1, tie 1 | lean 23, plain 2 |
| Today's prompt vs plain Claude | today 21, plain 4, tie 1 | today 24, plain 1, tie 1 |

The questions include L9 (no list of what the applicant lacks), so plain Claude loses on it by design; lean against today's prompt is the fair pair.

Lean with an experience-first opener (L2: the owner preferred today's opener to the lean run's "I'm applying for" lines; the longer-letter change reverted): 37.3 s median, 52.1 s at the 90th percentile, AI-likeness 3.69, every check passed, manager win against plain Claude 27%. Against today's prompt: GPT lean 16, today 8, tie 2; Gemini lean 14, today 3, tie 9. Hard claims all supported (L7 question): GPT 77% of lean letters against 35% of today's.

Audit of that run against letters.md, then five fixes in one run (results-2026-12-14T21-50-36-205Z): small counts in words (#453), no "That's the standard I'd bring" lines (L6, T24), no stacked "also… as well… too" (L6), at most two sentences in a row starting with "I" (L8), and a brief thanks in the close (L11). 35.7 s median, 45.4 s at the 90th percentile, AI-likeness 3.69, every check passed, no false, misleading or stretched claims, send/edit/rewrite 2/21/2, manager win against plain Claude 35% (27% before). Stock lines fell from four letters to one, and digit counts and stacked additions mostly went. Two letters still had three or more "I" openers in a row. New: "your posting" came back in three letters (L5, T23) and "what draws me" in six. Body length is unchanged at a median of 184 words, under L7's 250 to 400; today's prompt writes 215 even with "never under 220".

Next run (results-2026-12-14T22-00-22-190Z): the employer bullet now bans talk about the posting and stock reason frames (L5, T23), and the case bullet bans walking back through earlier jobs (L3). "Your posting" went from three letters to none, "what draws me" from six to none, and "That's the…" lines from one to none. Every letter scored 4/5 on AI-likeness (3.69 before), send/edit/rewrite was 3/23/0, and the applicant judge preferred ours to plain Claude 42% of the time. Manager win 27%. 37.2 s median, 48.8 s at the 90th percentile. Still open: four letters walk back through an earlier job ("Before that…"), four have three or more sentences in a row starting with "I", and two letters kept a small stretch after the fix step. The lint asks the fix step to expand any body under 220 words (letter-lint.ts letterLength). L7 has no word count (corrected today), so that check may be pushing the fix step to add resume items, which L3 forbids. Not yet tested.

Then (results-2026-12-14T22-17-02-380Z): the rules code can check (counts under ten as digits, three sentences in a row starting with "I", "your posting", "what draws me") moved out of the prompt into letter-lint.ts, so the fix step only hears about them when a letter breaks one. The lint's length floor is now three paragraphs instead of 220 words (L7). The fix step for a lean letter uses the lean HOW IT READS block and keeps the letter's length, instead of the old VOICE (whose "Before that" line taught the job walk) and the 240–340 word aim. The prompt went from about 980 words to 900. 34.8 s median, 42.9 s at the 90th percentile, no lint findings left in any final letter, no false, misleading or stretched claims, send/edit/rewrite 2/23/1, AI-likeness 3.54 (4.00 last run), manager win 31%, applicant win 27%. Body median 211 words. Three letters still walk back to an earlier job.

GPT and Gemini, this lean run against today's prompt, both orders, 26 pairs each (about $0.20 on GPT, Gemini on the free tier): GPT lean 13, today 5, tie 8; Gemini lean 15, today 6, tie 5. Hard claims all supported (L7 question): GPT 81% against 38%, Gemini 50% against 35%. No list of what the applicant lacks (L9): GPT 100% against 65%. Lean lost the "nothing generic" question badly: GPT 12% against 73%, Gemini 62% against 81%, where the GPT opener run had 77%. In 19 of 26 GPT verdicts the generic line was "Thank you for your time.", the thanks added for L11, and the Claude AI-likeness judge flagged it as boilerplate in most letters too. L11 (moderate consensus) asks for thanks; the judges read the stock form as generic. Owner decision pending.

The owner saw the same opener in every letter: 13 of 13 bridged from the lead fact to the role with "I'd like to do that work as your…", which gives no reason for this job (L2 asks for the role plus the main reason, and HBR's punch line is why this job). Two free runs followed. The first required the role sentence to give a reason from this employer's work, added a lint for the bare wish, and asked for a close in the applicant's own words without "Thank you for your time" or "I'd welcome an interview". The bare wish fell to 4 of 13, but "caught my eye / stood out" (4) and "the work I like best" (4) replaced it, 12 of 13 closes became "I'd like to talk with you about X. Thanks for reading.", closes grew and repeated facts, and the manager win rate fell to 15% with 3 rewrites (results-2026-12-15T00-24-32-021Z). Banning a stock line moves the model to its next favourite, so the close went back to the earlier wording, which L11 allows. The second run kept the opener rule and added "caught my eye / attention" and "stood out / stands out to me" to the stock-reason lint (results-2026-12-15T00-33-02-502Z): no bare wish and no "caught my eye" in final letters; manager 27%, applicant 27%, send/edit/rewrite 1/24/1, AI-likeness 3.46, median wait 35.9 s, p90 49 s. Left over: "the work I want (to do)" in about 4 openers, "Thank you for your time." in 11 closes, one final letter still holding a stock line the single fix pass didn't clear ("Beacon Retail Group is where I'd like to do it"), and one stretch ("support A/B tests", from the posting).

The lean prompt is now the only write prompt: the old prompt, its VOICE block, the `lean` switch and the resume-based word aims are gone, and the lint's "too long" line says "under a page" (L7). A test fails if the write prompt passes 1,000 words; with a known employer, tone line and recent lines it is 965. New rules that code can check go in letter-lint.ts instead, since each rule added to the prompt added thinking and wait.

GPT and Gemini on the final letters (results-2026-12-15T00-33-02-502Z) against today's prompt, both orders, 26 pairs each (about $0.20 on GPT, Gemini on the free tier): GPT lean 11, today 10, tie 5; Gemini lean 12, today 8, tie 6. Both narrower than the earlier lean run (13–5–8 and 15–6–5). Lean still leads on hard claims backed by the resume (GPT 85% against 42%) and on never listing what the applicant lacks (85% against 69%). It trails on "nothing generic" (GPT 15% against 81%) and on saying what the resume can't rather than restating it (GPT 73% against 92%, down from 96%; the welder, line cook, new-grad and veteran letters). Five of GPT's ten wins for today's prompt name the lean letter's thank-you line as the generic sentence.

Live timing after the merge (PR #586, `generate` version 249). Through the Anthropic API, as production sends them (`eval/run.ts --live --quick --letters --letter-api`, results-2026-12-15T02-37-30-619Z, 45 calls, 133,247 input and 41,221 output tokens, about $0.68 at $2/$10 per million): median 26 s, 90th percentile 30.6 s, median output 3,155 tokens, against 57.8 s and 7,602 tokens for the old prompt's baseline. One letter generated on the live site took 32.7 s (write 19.9 s, check 3.6 s, two fix passes 9.2 s); the last real letter on the old prompt took 57.2 s (write 41.7 s). One test letter kept a bare-wish line the fix pass didn't clear ("I want to bring that record to Gulf Coast Energy Services as a pipe welder…"). The report printed the API run's cost as $0.00 because it only prices `claude -p` calls.

#584 trial (not shipped): the thanks folded into the interview request (L11), and the lint flags a walk back to an earlier job ("Before that, I spent…") and education with its dates (L3). Free run results-2026-12-15T02-42-41-563Z: no job walks or degree dates left, manager 35%, applicant 27%, send/edit/rewrite 5/18/3, AI-likeness 3.46, median 38.3 s. Closes changed shape but found a new stock tail: ", and thank you for considering me" in five, "I'd be grateful for an interview" in four, and three still thank in a sentence of their own. GPT and Gemini against the live letters (results-2026-12-15T00-33-02-502Z), both orders, 26 pairs each (about $0.19 on GPT, Gemini free tier): GPT trial 8, live 11, tie 7; Gemini trial 7, live 12, tie 7. The fold helped the "nothing generic" question (GPT 38% against 12%) but the trial lost on saying what the resume can't (GPT 54% against 88%, Gemini 62% against 81%): the judges' reasons name sentences in the live letters about how the applicant works or why the work matters that the trial letters lack. One sample of 13 letters can't separate the change from run-to-run variation.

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
