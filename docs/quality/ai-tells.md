# What makes resumes and cover letters read as AI-written

Date checked: 2026-12-11

Scope: measured evidence on the words, phrases and shapes that mark LLM text, what hiring people report, and where a "tell" is an ordinary word in some field. Written to audit `extension/src/lib/ai/letter-lint.ts` and the word lists in `letter.ts`, `answer.ts` and `resume-tailor.ts`.

## Source tiers

- A: peer-reviewed papers and large corpus studies. arXiv preprints count as A data but are marked "preprint" when no peer review is confirmed.
- B: Wikipedia's "Signs of AI writing" (editor catalogue with cited examples), university career centres, named hiring people in an editorial outlet, primary reference pages for field terms.
- Vendor survey: allowed only when it publishes sample size and method, and never used alone.
- Tier C (humanizer and detector vendor blogs, resume-builder advice, "AI words to avoid" listicles) is excluded.

Every source below was fetched and its claim checked on 2026-12-11. The Kobak word check was run against the authors' own published list (`results/excess_words.csv` in the paper's repository).

## Sources

| # | Source | Tier | Year | Status | Finding used here |
|---|---|---|---|---|---|
| S1 | [Kobak, González-Márquez, Horvát, Lause. Delving into LLM-assisted writing in biomedical publications through excess vocabulary](https://arxiv.org/abs/2406.07016) ([word list](https://github.com/berenslab/llm-excess-vocab)) | A | 2025 | Science Advances 11(27) | 15M PubMed abstracts. 2024 excess vocabulary is almost all style words (66% verbs, 14% adjectives), unlike Covid-era content nouns. delves r=28.0, underscores 13.8, showcasing 10.7. Common markers: across, additionally, comprehensive, crucial, enhancing, exhibited, insights, notably, particularly, within. At least 13.5% of 2024 abstracts LLM-processed. |
| S2 | [Liang et al. Monitoring AI-Modified Content at Scale (peer reviews)](https://arxiv.org/abs/2403.07183) | A | 2024 | ICML 2024 | 6.5% to 16.9% of AI-conference reviews substantially LLM-modified. "commendable" 9.8x, "meticulous" 34.7x, "intricate" 11.2x. AI-heavy reviews were more alike and cited less ("et al."). |
| S3 | [Liang et al. Mapping the Increasing Use of LLMs in Scientific Papers](https://arxiv.org/abs/2404.01268) | A | 2024 | preprint | Top 4 words by log odds, LLM vs human: realm, intricate, showcasing, pivotal. |
| S4 | [Juzek and Ward. Why Does ChatGPT "Delve" So Much?](https://arxiv.org/abs/2412.11385) | A | 2025 | COLING 2025 | 21 focal words: delve(s/d/ing), showcasing, showcases, boasts, underscore(s/ing), comprehending, intricacies, intricate, surpassing, surpasses, garnered, emphasizing, realm, groundbreaking, advancements, aligns. Points to RLHF as a likely cause. Readers disliked "delve" in a first sentence (p=0.023), not the other words. |
| S5 | [Geng and Trotta. Is ChatGPT Transforming Academics' Writing Style?](https://arxiv.org/abs/2404.08627) | A | 2024 | preprint | About 35% of CS abstracts LLM-style by early 2024. |
| S6 | [Geng and Trotta. Human-LLM Coevolution: Evidence from Academic Writing](https://arxiv.org/abs/2502.09606) | A | 2025 | preprint | "delve" and other publicized words fell after early 2024; "significant" and other LLM-favoured words kept rising. |
| S7 | [Galpin, Anderson, Juzek. Exploring the Structure of AI-Induced Language Change in Scientific English](https://arxiv.org/abs/2506.21817) | A | 2025 | FLAIRS 38 | Spiking words rise together with their synonyms (change is semantic, not one-word swaps). "important" fell as "crucial" rose. |
| S8 | [Reinhart et al. Do LLMs write like humans? Variation in grammatical and rhetorical styles](https://arxiv.org/abs/2410.16107) | A | 2025 | PNAS 122 | GPT-4o vs human: present participial clauses 5.3x (2 to 5x across instruct models), "that" clauses as subjects 2.6x, nominalizations 2.1x (1.5 to 2x), phrasal coordination 1.9x, agentless passive about 0.5x. Words: camaraderie 162x, tapestry 155x, intricate 119x, underscore 107x, amidst 100x, palpable 95x. Gaps are larger in instruction-tuned models than base models. |
| S9 | [Herbold et al. AI, write an essay for me](https://arxiv.org/abs/2304.14276) | A | 2023 | Scientific Reports (DOI 10.1038/s41598-023-45644-9) | ChatGPT essays: more nominalizations, higher lexical diversity, fewer discourse and epistemic markers; teachers rated them higher. |
| S10 | [Muñoz-Ortiz, Gómez-Rodríguez, Vilares. Contrasting Linguistic Patterns in Human and LLM-Generated News Text](https://arxiv.org/abs/2308.09067) | A | 2024 | Artificial Intelligence Review 57:265 | Human sentence lengths vary more; humans use a wider vocabulary and more negative emotion; LLMs use more numbers, symbols, auxiliaries and pronouns. |
| S11 | [Sourati et al. The Shrinking Landscape of Linguistic Diversity in the Age of LLMs](https://arxiv.org/abs/2502.11266) | A | 2026 | Nature Human Behaviour | 880,000+ texts. LLM rewriting keeps content but cuts writing-complexity variance by 21 to 50%. Names hiring assessments as a risk area. |
| S12 | [Shaib, Elazar, Li, Wallace. Detection and Measurement of Syntactic Templates in Generated Text](https://arxiv.org/abs/2407.00211) | A | 2024 | EMNLP 2024 | Models produce templated syntax more than human references; 76% of model templates appear in pretraining data vs 35% for human text; RLHF does not remove them. |
| S13 | [Shaib, Chakrabarty, Garcia-Olano, Wallace. Measuring AI "Slop" in Text](https://arxiv.org/html/2509.19163v2) | A | 2025 | preprint | Expert taxonomy. Best predictors of a "slop" judgment: relevance, information density, tone. Example of stock filler: "In today's fast-paced modern world". |
| S14 | [Paech, Roush, Goldfeder, Shwartz-Ziv. Antislop](https://arxiv.org/abs/2510.15061) | A | 2026 | ICLR 2026 | "It's not X, it's Y" up to 6.3x human rate in some models. Banning tokens breaks output at about 2,000 patterns; their sampler handles 8,000+. |
| S15 | [Russell, Karpinska, Iyyer. People who frequently use ChatGPT for writing tasks are accurate and robust detectors of AI-generated text](https://arxiv.org/abs/2501.15654) | A | 2025 | preprint | Heavy LLM users reached 92.7% TPR; non-users were near chance. Clues: vocabulary (53.1% of explanations), sentence structure (35.9%, "not only... but also", lists of three), polished grammar (24.8%), no originality (23.7%), over-explaining (19.5%), neat optimistic summary endings (13.1%). Appendix word list includes realm, tapestry, testament, multifaceted, pivotal, paramount, crucial, robust, seamless, transformative, groundbreaking, comprehensive, vibrant, empower, fostering, navigate, resonate, elevate, harness, additionally, moreover, "it's important to note", "in conclusion", "it's not about X, it's about Y", "paving the way", "in a world where", "when it comes to". |
| S16 | [Sun, Yin, Xu, Kolter, Liu. Idiosyncrasies in Large Language Models](https://arxiv.org/abs/2502.12150) | A | 2025 | ICML 2025 | 97.1% accuracy telling five chat models apart; the signal is in word distributions and survives rewriting by another model. |
| S17 | [Juzek, Ming, Hernandez. Fully Automated Identification of Lexical Alignment and Preference-Stage Shifts](https://arxiv.org/html/2606.03165) | A | 2026 | preprint | In 6 open model families, instruct tuning raises "these", "this", "furthermore", "additionally", "highlight", "crucial", "strategy". |
| S18 | [Juzek. AI-Associated Lexical Shifts Across 34 Languages](https://arxiv.org/abs/2605.25358) | A | 2026 | preprint (committed to EMNLP 2026) | GPT-4.1 vs human news: "emphasize"-type verbs overused in 24 of 34 languages; top AI words rose 15.1% in human news 2020-21 to 2023-24 vs -4.5% for baseline words. |
| S19 | [Czuma. Em-ergence of the em-dash in medRxiv preprints](https://arxiv.org/abs/2606.29540) | A | 2026 | preprint, preregistered | 69,632 preprints. Discussion sections with an em dash: about 4% through 2023, 8.0% in 2024, 20.3% in 2025. Author: a population signal, not a per-document detector. |
| S20 | [Freeburg. The Last Fingerprint: How Markdown Training Shapes LLM Prose](https://arxiv.org/abs/2603.27006) | A | 2026 | preprint | Em dash rate ranges from 0.0 per 1,000 words (Llama) to 9.1 (GPT-4.1 even when told to suppress markdown). Explicit bans did not remove them in some models. |
| S21 | [Liang, Yuksekgonul, Mao, Wu, Zou. GPT detectors are biased against non-native English writers](https://arxiv.org/abs/2304.02819) | A | 2023 | Patterns | 7 detectors: 61.22% average false positive rate on TOEFL essays, near zero on US 8th-grade essays. 97.8% flagged by at least one detector. Low perplexity (plain, limited vocabulary) drives it. Asking ChatGPT to enrich word choice cut the rate to 11.77%. |
| S22 | [Weber-Wulff et al. Testing of Detection Tools for AI-Generated Text](https://arxiv.org/abs/2306.15666) | A | 2023 | Int J Educ Integrity 19:26 | 14 tools "neither accurate nor reliable"; obfuscation makes them worse. |
| S23 | [Loizidou et al. Corpus and Baselines for Distinguishing Authentic, AI-Generated, and AI-Enhanced Resumes](https://aclanthology.org/2026.lrec-1.581/) | A | 2026 | LREC 2026 | 420 resumes. AI-generated: shorter, more uniform sentences, fewer contractions. Authentic: widest variance on every feature. Commercial detectors: 55.7% and 25.0% accuracy. |
| S24 | [Xu, Li, Jiang. AI Self-preferencing in Algorithmic Hiring](https://arxiv.org/abs/2509.00462) | A | 2025 | AIES 2025 / EAAMO 2025 (non-archival) | LLM screeners prefer resumes they wrote over human ones 67 to 82% of the time; same-model applicants 23 to 60% more likely shortlisted. |
| S25 | [Cui, Dias, Ye. Signaling in the Age of AI: Evidence from Cover Letters](https://arxiv.org/abs/2509.25054) | A | 2025 | preprint | AI letter tool on a freelance platform raised letter-to-post alignment and callbacks, but the alignment-callback link fell 51%. Time spent editing the draft predicted hiring. Employers moved to work history. |
| S26 | [Galdin and Silbert. Making Talk Cheap: Generative AI and Labor Market Signaling](https://arxiv.org/abs/2511.08785) | A | 2025 | preprint | Freelancer.com. Employers' premium for tailored applications disappeared after LLMs. Simulated: top-quintile workers hired 19% less, bottom quintile 14% more. |
| S27 | [Wiles (van Inwegen), Munyikwa, Horton. Algorithmic Writing Assistance on Jobseekers' Resumes Increases Hires](https://arxiv.org/abs/2301.08083) | A | 2025 | Management Science | ~500k jobseekers: writing help raised hiring 8%; no drop in employer satisfaction. Clean writing helps. |
| S28 | [Wikipedia: Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) | B-catalogue | 2026 | editor guide | Vocabulary by era; copula avoidance ("serves as", "stands as", "boasts"); negative parallelisms; rule of three; trailing "-ing" analysis ("highlighting", "ensuring", "fostering"); "it's important to note" (2023-24); section summaries ("In summary", "Overall"); em dash overuse 2022 to Sept 2026, after which some models avoid them; promotional tone 2023-25. Says detectors and human judges are unreliable, a cluster of signs matters more than one word. |
| S29 | [OpenAI. New AI classifier for indicating AI-written text](https://openai.com/index/new-ai-classifier-for-indicating-ai-written-text/) | B (primary) | 2023 | | 26% true positives, 9% false positives; withdrawn 20 July 2023 for low accuracy. |
| S30 | [Pearlman. When all candidates sound the same (Korn Ferry Briefings)](https://www.kornferry.com/insights/briefings-magazine/issue-73/when-all-candidates-sound-the-same) | B (named hiring people) | 2026 | | Recruiters describe identical phrases and keywords across applicants and hundreds of near-identical resumes per role. |
| S31 | [University of Toledo Career Center: cover letters](https://www.utoledo.edu/career/students/coverletter/coverletter.html) and [UT Austin: Top 5 cover letter don'ts](https://news.utexas.edu/2016/05/19/top-5-cover-letter-don-ts/) | B (career centres) | 2016 to 2026 | | Avoid "To Whom It May Concern"; avoid generic letters. Toledo advises thanking the reader for their time. |
| S32 | Field term references: [MedlinePlus, Comprehensive metabolic panel](https://medlineplus.gov/lab-tests/comprehensive-metabolic-panel-cmp/), [Robust statistics](https://en.wikipedia.org/wiki/Robust_statistics), [Leverage (finance)](https://en.wikipedia.org/wiki/Leverage_(finance)), [Holistic nursing](https://en.wikipedia.org/wiki/Holistic_nursing) | B (reference) | | | These words are standard terms in their fields. |
| V1 | [Resume Genius 2026 Hiring Insights Report](https://resumegenius.com/blog/job-hunting/hiring-insights-report) | vendor survey, n=1,000 US hiring managers, method: Pollfish Random Device Engagement, self-report | 2026 | | Signs of an AI resume: unnatural phrasing or tone 51%, repetitive or generic language 44%, vague or inflated descriptions 41%, buzzword-heavy 41%, perfect grammar with no variation 39%, formatting habits such as em dashes 32%, incorrect or irrelevant details 27%. |
| V2 | [TopResume AI in hiring survey](https://topresume.com/career-advice/ai-in-hiring-survey) | vendor survey, n=600 US hiring managers, method: Pollfish, 15-16 May 2025, with a detection test | 2025 | | Shown four resumes, only 33.5% picked out the AI-written ones. |

Count: 27 tier A, 5 tier B entries (8 pages), 2 vendor surveys used only beside A/B sources.

## Rules

Strength: strong = several A sources agree, measured; moderate = one A source or A plus B; weak = B only or vendor survey plus B.

### Words

**T1. The core excess-vocabulary cluster**
- Pattern: delve, intricate/intricacies, underscore, showcase/showcasing, pivotal, realm, meticulous(ly), tapestry, garnered, groundbreaking, multifaceted, commendable, boasts, surpass.
- Evidence: strong. S1 (delves 28x, underscores 13.8x, showcasing 10.7x; every word here except tapestry and boasts is on the authors' style list), S2 (meticulous 34.7x, intricate 11.2x, commendable 9.8x), S3 (realm, intricate, showcasing, pivotal top 4), S4 (focal list), S8 (tapestry 155x, intricate 119x, underscore 107x), S15, S28.
- Field exceptions: "showcase" as a noun for an event or product (arts, marketing, trade shows); "intricate" in jewelry, surgery, machining.
- Instruction: keep these on the ban list in prompt and lint; they are rare in human letters, so false positives are few.

**T2. Connective adverbs at sentence start**
- Pattern: "Additionally,", "Furthermore,", "Moreover,", "Notably,".
- Evidence: strong for additionally and furthermore (S1 common marker set, S17 top instruct-tuning uplift, S28, S15); moderate for moreover (S15, S28); notably (S1).
- Field exceptions: none worth carving out.
- Instruction: ban as sentence openers; join with "and", "also", or a new sentence.

**T3. The GPT-4o and later verb set**
- Pattern: enhance, highlight, emphasize, align with, ensure/ensuring, foster/fostering, streamline, elevate, harness, bolster, navigate, resonate.
- Evidence: moderate. S1 (enhance, highlight, emphasize, align, ensuring, fostering, streamline, elevate, harness, bolster all on the style list), S4 (emphasizing, aligns), S17 (highlight), S18 ("emphasize" verbs in 24 of 34 languages), S28 (GPT-4o and GPT-5 eras: align with, enhance, fostering, highlighting, showcasing, emphasizing), S15 (navigate, resonate, elevate, harness).
- Field exceptions: high. "ensure" and "enhance" are routine in quality, compliance and engineering resumes; "streamline" is ordinary in operations; "fostered" means foster care in child welfare.
- Instruction: prompt-level preference for the plain verb ("improved", "showed", "matched"); lint flags only when two or more appear in one letter, never one alone.

**T4. Promotional adjectives**
- Pattern: transformative, innovative, vibrant, seamless, crucial, valuable, invaluable, impactful, remarkable, noteworthy, cutting-edge.
- Evidence: moderate. S1 (transformative, innovative, seamless, crucial, valuable, invaluable, impactful, remarkable, noteworthy), S7 (crucial rose while "important" fell), S15, S28 (promotional tone 2023-25, "vibrant").
- Field exceptions: "seamless" pipe and tubing (welding, oil and gas); an employer's own product or name; a quoted award title.
- Instruction: ban in prompt and lint; exempt the employer's name and quoted titles (the lint already exempts the employer).

**T5. Resume verbs with measured excess**
- Pattern: leverage/leveraging, utilize, harness, pioneering, pinpoint, adept, spearheaded.
- Evidence: moderate for leverage, utilize, harness, pioneering, pinpoint, adept (S1 style list; S28 lists "leverage" for mid-2026 models). Spearheaded: no A or B source found; unsourced.
- Field exceptions: "leverage" in finance (leverage ratio, leveraged buyout; S32). "orchestrate" in DevOps and music.
- Instruction: ban leverage and utilize in the verb sense; allow "leverage" when it is a finance noun or a compound ("leveraged finance").

**T6. Word lists drift by model generation**
- Pattern: 2023 words (delve, tapestry, testament) faded; newer models moved to enhance, highlight, showcase, emphasize, and per S28 to leverage, multifaceted, prioritize in 2026.
- Evidence: strong. S6 (delve fell after publicity), S7 (whole synonym groups rise together), S28 (era table, marked rough).
- Instruction: judge a letter by clusters of words, not one hit; re-check the list against our own model's output each quarter rather than adding words from news.

### Phrases

**T7. Negative parallelism**
- Pattern: "It's not X, it's Y", "not just X but Y", "X, not Y", "not only... but also".
- Evidence: strong. S14 (up to 6.3x human rate), S15 (named clue; "it's not about X, it's about Y"), S28.
- Instruction: keep the lint shape and the "not only" ban.

**T8. Significance and copula avoidance**
- Pattern: "serves as", "stands as", "is a testament to", "plays a pivotal/key role", "paving the way", "underscores the importance of", "boasts".
- Evidence: moderate. S28 (two sections), S15 (testament, paving the way), S4 (boasts).
- Instruction: add to the lint; prompt says use "is" and say what happened.

**T9. Scene-setting and didactic filler**
- Pattern: "In today's...", "in a world where", "when it comes to", "it's important to note".
- Evidence: moderate, older era for "it's important to note". S13 ("In today's fast-paced modern world"), S15, S28 (2023-24 for the disclaimer).
- Instruction: keep; add "in a world where" and "when it comes to".

**T10. Summary closers**
- Pattern: a last line that recaps ("In summary", "Overall", "I bring X, Y and Z").
- Evidence: moderate. S15 (neat optimistic recap endings, 13.1% of expert explanations), S28 (section summaries, less common after 2024).
- Instruction: keep RECAP_RE; add "In summary", "Overall," and "In conclusion" as phrases.

### Sentence and paragraph structure

**T11. Trailing present participle clause**
- Pattern: a sentence that ends ", highlighting...", ", ensuring...", ", reducing... and improving...".
- Evidence: strong. S8 (5.3x human rate in GPT-4o, 2 to 5x across instruct models), S28 ("superficial analyses" with trailing -ing).
- Instruction: prompt says end a sentence on its fact; lint flags a comma followed by an -ing verb that closes the sentence, more than once per letter.

**T12. Nominalizations**
- Pattern: "the implementation of", "drove the optimization of", "ensured the delivery of".
- Evidence: strong. S8 (2.1x), S9 (more nominalizations than students).
- Instruction: prompt says use the verb ("implemented", "optimized"). Not a lint rule: too many ordinary hits.

**T13. Lists of three and stacked coordination**
- Pattern: three adjectives, three verbs, three short phrases in a row.
- Evidence: moderate. S8 (phrasal coordination 1.9x), S15 (named clue), S28.
- Instruction: keep the three -ed verbs shape; add a prompt line that pairs and singles are fine.

**T14. Even sentence length**
- Pattern: every sentence 15 to 25 words; no short or long ones.
- Evidence: moderate. S10 (human sentence lengths vary more), S11 (21 to 50% less complexity variance), S23 (AI resumes have more uniform sentences), V1 (39% "perfect grammar with no variation", supporting only).
- Instruction: lint a letter whose sentence-length standard deviation is under about 4 words (tune on our human sample first); prompt already asks to vary length.

**T15. Templated syntax**
- Pattern: the same part-of-speech frame repeated ("I [verb]ed X, which [verb]ed Y").
- Evidence: moderate. S12.
- Instruction: no lint rule; the judge step can look for three sentences with the same frame.

**T16. Em dashes**
- Pattern: many em dashes, often spaced.
- Evidence: moderate and model-dependent. S19 (20.3% of 2025 preprints vs 4% before), S20 (0 to 9.1 per 1,000 words by model; bans do not always hold), S28 (sign through Sept 2026; some newer models now avoid them, and comma-only text is claimed as the new sign, uncited), V1 (32%, supporting only).
- Instruction: keep a cap of two in the lint; do not push to zero.

**T17. Things LLMs underuse: do not remove them**
- Pattern: agentless passive, contractions, downtoners and hedges in some models.
- Evidence: moderate. S8 (agentless passive about half the human rate), S23 (AI resumes use fewer contractions), S9 (fewer epistemic markers).
- Instruction: allow passive voice and an occasional contraction in letters; never lint them.

### Document shape

**T18. Markdown and display formatting in prose**
- Pattern: bold, inline-header lists, title-case headings, emoji.
- Evidence: moderate. S28, S20 (markdown habits leak into prose).
- Instruction: keep MARKDOWN_RE.

**T19. Polished but empty**
- Pattern: fluent text with low information density or off the task: lines any applicant could send.
- Evidence: moderate. S13 (relevance, density, tone predict slop judgments), S15 (originality 23.7%, over-explaining 19.5%), S2 (AI reviews converge on each other), V1 (generic language 44%, supporting only).
- Instruction: each paragraph carries a fact from this applicant's resume; the existing number and claim checks do this.

### Resume-specific

**T20. Uniform bullets**
- Pattern: every bullet the same length and frame, often "Verb + X, resulting in Y% Z"; no contractions; shorter sentences.
- Evidence: moderate. S23 (shorter, more uniform sentences, fewer contractions in AI resumes), S11 (style homogenized), V1 (39%, supporting only). No source measured the "resulting in Y%" frame itself.
- Instruction: vary bullet length; give a figure only where the resume has one; at most a third of bullets end on a ", resulting in" or ", leading to" clause.

**T21. Same keywords as every other applicant**
- Pattern: phrases lifted from the posting, identical across applicants.
- Evidence: moderate. S30 (recruiters report identical phrases), S25 and S26 (tailoring stopped carrying signal once AI made it cheap).
- Instruction: use the posting's terms only for skills the resume shows (already in resume-tailor); never mirror its sentences.

**T22. Vague or inflated claims**
- Pattern: "drove significant growth", "transformed operations".
- Evidence: weak to moderate. V1 (41%), S15 (vague, optimistic language). Our integrity rules already cover it.
- Instruction: keep the integrity rules; no new lint.

### Letter-specific

**T23. Echoing the posting back**
- Pattern: restating the employer's needs and then claiming them.
- Evidence: moderate. S25 (alignment-callback link fell 51%), S26 (tailoring premium gone). Our eval also flagged it (#206).
- Instruction: keep PIVOT_RE and the bridge check; the letter shows fit through what the applicant did.

**T24. Over-explaining**
- Pattern: a line after a fact that says what it means or what it taught.
- Evidence: moderate-weak. S15 (over-explaining), S28 (superficial analysis). Our eval (#206).
- Instruction: keep COMMENTARY_RE and LABEL_LINE_RE.

**T25. Generic salutation and boilerplate open**
- Pattern: "To Whom It May Concern", a reused letter.
- Evidence: weak to moderate. S31.
- Instruction: keep the salutation ban; other openers are house style (see audit).

## Audit of letter-lint.ts lists

Verdicts: keep (source) = A or B support; keep, our eval only = an eval issue but no outside source; unsourced = came in the first commit (46f809a1) with no issue and no outside source; drop = remove from the lint.

### AI_VOCAB

| Entry | Verdict | Source |
|---|---|---|
| delve, delves, delving | keep (source) | S1, S4, S28; faded in newer models (S6) but cheap to keep |
| realm | keep (source) | S1, S3, S4, S15 |
| tapestry | keep (source) | S8 (155x), S15, S28 |
| beacon | keep (source), weak | S15 (one annotator quote only); employer name already exempt |
| intricate, intricacies | keep (source) | S1, S2, S3, S4, S8 |
| showcase, showcasing, showcased | keep (source) | S1, S3, S4, S28; exempt event nouns |
| pivotal | keep (source) | S1, S3, S15, S28 |
| paramount | keep (source), weak | S15 only |
| holistic | drop | unsourced; standard term in nursing (S32), social work, admissions |
| multifaceted | keep (source) | S1, S15, S28 |
| synergy, synergistic | drop "synergistic"; "synergy" unsourced | no source; "synergistic effect" is a pharmacology term |
| testament | keep (source) | S15, S28; better as the phrase "a testament to" |
| underscore(s/d) | keep (source) | S1, S4, S8 |
| meticulous, meticulously | keep (source) | S1, S2 (34.7x) |
| transformative | keep (source) | S1, S15 |
| groundbreaking | keep (source) | S1, S4, S15 |
| revolutionize, revolutionized | keep (source) | S1, S15 |
| leverage, leveraged, leveraging | keep (source) with finance exception | S1, S28; S32 |
| utilize family (6 forms) | keep (source) | S1 (utilized, utilizes, utilizing) |
| robust | drop | only S15's annotator list; standard term in statistics and engineering (S32) |
| seamless, seamlessly | keep (source) with "seamless pipe/tube" exception | S1, S15 |
| honed | unsourced | not in S1 or any A/B list |
| fostered | keep (source), note foster care | S1, S15, S28 |
| garnered | keep (source) | S1, S4 |
| empower family | keep (source), weak | S1 (empowers), S15; common in social work |
| embark family | unsourced | no A/B source |
| unlock | keep (source), weak | S1 (unlocking) |
| unleash | unsourced | no A/B source |
| spearheaded | unsourced | no A/B source found; widely called an AI resume verb only by tier C |
| orchestrated | keep (source), weak, with DevOps and music exception | S1 (orchestrating) |
| cutting-edge | unsourced | no A/B source |
| state-of-the-art | drop | unsourced; ordinary in medicine and ML ("state-of-the-art imaging") |
| crucial | keep (source) | S1, S7, S17, S15, S28 |
| innovative | keep (source) | S1 |

### CLICHE_PHRASES

None of these is an AI tell in any A source. They are pre-LLM resume clichés. V1's "buzzword-heavy writing" (41%) supports the category only, not any entry.

| Entry | Verdict | Note |
|---|---|---|
| hard worker, hard-working, team player, detail-oriented, results-driven, results-oriented, go-getter, self-starter, think outside the box, proven track record, fast learner, strong communication skills, fast-paced environment, steep learning curve | unsourced | keep as house style if wanted; not AI evidence |
| i believe i would be a great fit, i am confident that my background | unsourced | house style |
| aligns perfectly | keep (source), moderate | S1 and S4 (aligns), S28 ("align with") |
| perfect fit | unsourced | |
| passionate | unsourced | keep as house style |
| dynamic | drop as a bare word | unsourced; "dynamic range", "dynamic pricing", "fluid dynamics" are field terms; match "dynamic professional/individual" instead |
| dedicated | drop as a bare word | unsourced; "dedicated unit", "dedicated server", "dedicated line" are field terms |
| motivated | drop as a bare word | unsourced; ordinary verb ("motivated the team"); match "highly motivated" instead |
| enthusiastic | unsourced | |

### FORBIDDEN_OPENERS

| Entry | Verdict | Note |
|---|---|---|
| to whom it may concern | keep (source) | S31 |
| i am writing to apply, i am writing to express, i am excited to apply, i am thrilled to apply, please accept this letter, please find enclosed, i have always been passionate, my name is | unsourced | genre advice, not AI evidence; keep as house style. The old "83% of recruiters stop reading" comment had no source and is already gone (d8e2afc7). |

### PASSIVE_CLOSES

| Entry | Verdict | Note |
|---|---|---|
| i hope to hear from you, feel free to contact me, i would be happy to discuss, i look forward to hearing from you, at your earliest convenience | unsourced | house style |
| thanks for your time | drop | unsourced, and S31 (Toledo) advises thanking the reader; it is not a tell |

### AI_PATTERN_PHRASES

| Entry | Verdict | Source |
|---|---|---|
| not only | keep (source) | S15, S28, S14 (related shape) |
| moreover, | keep (source) | S15, S28 |
| furthermore, | keep (source) | S17, S28 |
| additionally, | keep (source) | S1, S17, S15, S28 |
| in today's | keep (source), moderate | S13 |
| it is important to note / it's important to note | keep (source) | S15, S28 (2023-24 era) |
| at the end of the day | unsourced | cliché, not an AI tell |
| separately, | keep, our eval only | #206 |

### SENTENCE_SHAPES and other structure checks

| Check | Verdict | Source |
|---|---|---|
| "is simple:" / "my strongest qualification" | keep, our eval only | #198 |
| "that is X in practice" | keep, our eval only | #198, #206 |
| ", not a X." / "not just... but" | keep (source) | S14, S15, S28 |
| "Rather than" at sentence start | keep (source), moderate | S28 ("Y rather than X" negative parallelism; mid-2026 hedging) |
| three -ed verbs in a row | keep (source), moderate | S8, S15, S28 |
| "is a habit / second nature for me" | keep, our eval only | #206 |
| em dash cap of 2 | keep (source) | S19, S20, S28; V1 supporting |
| RECAP_RE (closing recap) | keep (source) | S15, S28; also #198 |
| general maxim opener | keep, our eval only; S13's "In today's" example is related | #198 |
| label line, reaction, commentary, stock line, close question, pivot, bridge, paragraph over 6 sentences, full company name repeated | keep, our eval only (commentary and pivot also fit S15, S25) | #206, #453 |

### Other files

- `letter.ts` WORDS (line ~198): "esteemed", "renowned", "dream job", "make a meaningful impact", "the opportunity to contribute" are unsourced house style. "robust" should go (as above). "align perfectly", "Moreover", "Furthermore", "not only... but also", "delve", "leverage", "utilize", "seamless", "pivotal", "crucial", "innovative" have sources.
- `answer.ts` lines 89-90: "holistic" and "robust" should go for the field reasons above. "resonate" (S15, S28) and "adept" (S1) have sources; "tech-savvy" and "excellent communicator" are unsourced house style.
- `resume-tailor.ts` line 482: "leveraged", "utilized", "seamlessly", "fostered", "garnered" have sources (S1). "spearheaded", "honed", "cutting-edge" are unsourced. "state-of-the-art" should go (field term). "various" and "numerous" are plain-English edits with no AI source. Line 436: "Dynamic" as a summary opener is fine to keep as house style since it matches a self-description, not the bare word.

## Missing from our lists

Highest value first.

1. Trailing participle clause (T11): ", highlighting...", ", ensuring...", ", resulting in...". The strongest measured grammar signal (S8, 5.3x) and nothing checks it.
2. Copula avoidance and significance phrases (T8): "serves as", "stands as", "a testament to", "plays a key/pivotal role", "paving the way", "underscores the importance". S28, S15.
3. Newer-era verbs (T3): enhance, highlight, emphasize, align with, streamline, elevate, harness, bolster, navigate, as a cluster flag (two or more), not single bans. S1, S17, S18, S28.
4. More measured words with low field risk: commendable, notably, noteworthy, invaluable, impactful, boasts, surpass, pinpoint, pioneering, vibrant, nuanced, endeavor(s), unveil, amidst, palpable, camaraderie. S1, S2, S4, S8, S15, S28.
5. Summary phrases: "In summary", "In conclusion", "Overall,". S15, S28.
6. Filler: "in a world where", "when it comes to". S15.
7. Sentence-length variance check (T14), tuned on our human sample. S10, S11, S23.
8. Nominalization guidance in the write prompt (T12). S8, S9.
9. Resume bullets: cap repeated "Verb X, resulting in Y" frames and vary bullet length (T20). S23.

## What not to do

- Don't chase detector scores. Detectors flagged 61% of non-native essays as AI (S21), OpenAI pulled its own at 26% recall and 9% false positives (S29), 14 tools were "neither accurate nor reliable" (S22), and commercial tools scored 25 to 56% on resumes (S23). Plain, simple writing scores as "AI" on them, which is the opposite of what a good letter needs.
- Don't ban ordinary words by field. Kobak's own list includes "comprehensive" and "facilitate" (S1), which is why measured excess in biomedical abstracts doesn't make a word wrong in a nursing or training resume. Check each new word against the fields our users apply in before banning it.
- Don't trust one word as proof. S28 says a cluster is the signal; S7 shows the change moves through whole synonym groups, so banning one word pushes the model to its neighbour.
- Don't grow the ban list without limit. S14 found plain token banning breaks output at about 2,000 patterns. Ours is small, but each entry costs retries and can block true statements (the d8e2afc7 lesson).
- Don't remove passive voice, hedges or contractions to sound less like AI. LLMs use agentless passive at half the human rate (S8) and fewer contractions (S23).
- Don't push em dashes to zero. Comma-only text is now itself described as a sign (S28, uncited), and bans don't hold in some models (S20). A cap is enough.
- Don't treat hiring-manager confidence as evidence. In a test, only 33.5% picked the AI resumes (V2). What they report noticing is generic, unnatural, vague text (V1), which content rules fix better than word bans.
- Don't tune style to please LLM judges. LLM screeners prefer LLM-written resumes 67 to 82% of the time (S24), and our lists came mostly from our own LLM judges. A judge finding is a lead to check against outside evidence or human readers, not proof.
- Don't add words from vendor "AI words to avoid" lists. None of them publish a method.
