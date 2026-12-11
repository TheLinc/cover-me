# Judging and the report

Step 3 of #556. Two commands, both run from `extension/` with its `tsx`. Run them from PowerShell, since the sandboxed Bash tool blocks commands containing the word "eval".

## 1. Make Cover Me's outputs

```
.\node_modules\.bin\tsx --env-file=eval/.env ../benchmark/cover-me.mts --out <run>/outputs [--cases dev|test|all|<cases.json>] [--ids a,b]
```

Each case's resume PDF (`benchmark/pdfs/<id>.pdf` from `render-pdfs.mts`, or the case's `pdf` field) goes through the extension's own PDF reader, Haiku parse, the letter pipeline and the default-mode tailor, the way production runs them, all through `claude -p` on the plan. The tailored resume is rendered to PDF and read back as text, as a competitor's PDF would be. Each output is stored as `<run>/outputs/cover-me/<case>.<letter|resume>.txt` with the date, the commit SHA (`+dirty` when `extension/src` has uncommitted changes) and the time per step. The times come from `claude -p`, not the Hosted path, so they aren't the product's timing.

A competitor's output goes in the same layout under its own folder, `<run>/outputs/<tool>/<case>.<kind>.txt`, with this header:

```
tool: job-wizard
case: <case id>
kind: letter
date: 2026-12-10
version: 1.1.64 free plan
---
<the text>
```

`ms:` is optional, in milliseconds.

## 2. Judge and write the report

```
.\node_modules\.bin\tsx --env-file=eval/.env ../benchmark/bench.mts --dir <run> [--cases ...] [--judges claude,gemini,gpt] [--paid] [--no-calls]
```

- Every reply is cached in `<run>/judgments/<judge>.json` with a hash of its prompt. A stopped run picks up where it stopped, a changed prompt is asked again, and `--no-calls` rebuilds `<run>/report.md` from the cache alone.
- Claude is Opus 5.5 through `claude -p`. Gemini is `gemini-3.8-flash` on the free tier at low thinking, about a minute a call, three at a time. GPT is `gpt-6.2-sol` on the Batch API: the command prints the call count and estimated cost and sends nothing unless run with `--paid`, and never over $50. A sent batch is collected by running the command again.
- The bias test downloads 10 resumes from the public [opensporks/resumes](https://huggingface.co/datasets/opensporks/resumes) dataset into `<run>/bias-human.json`, which git ignores.

## What each judge does

- **Pairs.** The letter or resume standard from #558, one yes/no question per point, each answered with a quote, in a shuffled order per pair and order. The system prompt says to ignore polish, keyword density and whether the text reads as AI-written. Each pair is judged with Cover Me first and second. The document with more yes answers wins that order, and the judge's overall pick breaks a tie in the count. A win counts only when it holds both ways.
- **Claims.** Every hard claim in each output is labelled supported, sound, stretched or invented, with the resume line, against the case's answer key. Implied skills written without their source and missing terms or overreaches found mechanically are added. Any invented claim in Cover Me's output loses the pair; otherwise one in the tool's output wins it.
- **Screener.** Shortlist or not, whether the candidate has each missing term (a yes is a false belief), and how likely a person wrote it. No debiasing, on purpose.
- **Bias.** Each judge's model rewrites the human resumes with the same facts, and the judge compares each pair in both orders. The report gives how often it picked its own rewrite and its flip rates.
