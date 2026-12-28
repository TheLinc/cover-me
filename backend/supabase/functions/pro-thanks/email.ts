export type Limits = { free_weekly: number; pro_daily: number; answer_pro_daily: number }

// A personal note, not a branded card, so Gmail files it under Primary (#578).
export function proThanksEmail(limits: Limits, site: string) {
  const subject = 'Thanks for upgrading to Cover Me Pro'
  const settings = `${site}/dashboard/settings`
  const perks = [
    `Up to ${limits.pro_daily} letters or tailored resumes a day, instead of ${limits.free_weekly} a week`,
    `Up to ${limits.answer_pro_daily} answers a day to application questions`,
    'Every letter and resume saved in History on your dashboard, on any computer',
  ]
  const opening = "Thanks for upgrading. I'm Lincoln, and I build Cover Me."
  const question = 'One question, if you have a minute: what made you decide to upgrade? Just hit reply, it comes straight to me. And if anything breaks or looks wrong, tell me that too.'

  const text = `Hi,

${opening}

Here's what Pro gives you:

${perks.map((p) => `- ${p}`).join('\n')}

To change your plan, update your card or cancel, go to Settings: ${settings}

${question}

Good luck with the search.

Lincoln
`

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><title>${esc(subject)}</title></head>
<body>
<p>Hi,</p>
<p>${esc(opening)}</p>
<p>Here's what Pro gives you:</p>
<ul>
${perks.map((p) => `<li>${esc(p)}</li>`).join('\n')}
</ul>
<p>To change your plan, update your card or cancel, go to <a href="${esc(settings)}">Settings</a>.</p>
<p>${esc(question)}</p>
<p>Good luck with the search.</p>
<p>Lincoln</p>
</body>
</html>
`
  return { subject, text, html }
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
