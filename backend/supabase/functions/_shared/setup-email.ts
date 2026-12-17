type Version = 'install' | 'resume' | 'no_resume'
type Links = { site: string; unsubscribe: string }

const OPEN_POSTING = 'Open a job posting on LinkedIn, Indeed, Greenhouse, Lever or Workday'
const FROM_THE_ICON = [
  'Click the Cover Me icon. Chrome keeps it under the puzzle piece at the top right.',
  'Sign in, and add your resume in the Resume tab.',
  `${OPEN_POSTING} and press Tailor.`,
]

const COPY: Record<Version, { subject: string; heading: string; opening: string; medium?: string; already?: string; stepsTitle: string; steps: string[] }> = {
  install: {
    subject: 'Your link to install Cover Me',
    heading: 'Open this on your computer',
    opening: "Cover Me works in Chrome on a computer. When you're there, add it to Chrome. It takes about two minutes.",
    medium: 'install',
    stepsTitle: 'Then, on your computer',
    steps: FROM_THE_ICON,
  },
  no_resume: {
    subject: 'Finish setting up Cover Me on your computer',
    heading: 'Finish setting up on your computer',
    opening: "You made a Cover Me account but haven't tailored a resume yet. On your computer, add Cover Me to Chrome. It takes about two minutes.",
    medium: 'reminder',
    already: 'Already added it? Skip to the steps below.',
    stepsTitle: 'Then, on your computer',
    steps: FROM_THE_ICON,
  },
  resume: {
    subject: 'Your resume is in. Try it on one job',
    heading: 'Try it on one job',
    opening: "You added your resume to Cover Me but haven't tailored it to a job yet. Here's what one job does to a single line.",
    stepsTitle: 'On your computer',
    steps: [`${OPEN_POSTING}.`, 'Click the Cover Me icon.', 'Press Tailor.'],
  },
}

const INK = '#1E1B4B'
const BODY = '#2A2A2A'
const MUTED = '#5A534D'
const QUIET = '#6B635D'
const INDIGO = '#4F46E5'
const INDIGO_TEXT = '#4338CA'
const PAPER = '#F5F3F2'
const MARK = `background-color:#EEEEFF;color:${INDIGO_TEXT};border-radius:3px;padding:0 1px;`

export function setupEmail(version: Version, { site, unsubscribe }: Links) {
  const { subject, heading, opening, medium, already, stepsTitle, steps } = COPY[version]
  const install = medium && `${site}/install?utm_source=email&utm_medium=${medium}`
  const timing = 'Tailoring takes about 30 seconds.'
  const help = "Stuck? Reply to this email and we'll help."
  const about = 'Cover Me tailors your resume and cover letter to each job.'

  const text = `${opening}
${install ? `
Open this link and add Cover Me to Chrome:
${install}
${already ? `${already}\n` : ''}` : ''}
Example: one resume line, tailored to an Office Manager job at Harbor & Pine
Before: Handled scheduling, supplies and calls with vendors.
After: Managed office scheduling, supply ordering and vendor relationships.
Same work, in the job posting's words. Cover Me never invents experience.

${stepsTitle}:
${steps.map((step, i) => `${i + 1}. ${step}`).join('\n')}

${timing}

${help}

--\u0020
${about}
Don't want emails like this? Unsubscribe: ${unsubscribe}
`

  const button = install
    ? `
              <table cellpadding="0" cellspacing="0" border="0" role="presentation" width="100%"><tr><td align="center" bgcolor="${INDIGO}" style="border-radius:999px;background-color:${INDIGO};mso-padding-alt:15px 24px;">
                <a href="${esc(install)}" style="display:block;padding:15px 24px;color:#FFFFFF;font-size:16px;font-weight:600;line-height:20px;text-decoration:none;border-radius:999px;"><img src="${esc(site)}/email/chrome-white.png" width="20" height="20" alt="" style="display:inline-block;vertical-align:-4px;margin-right:8px;border:0;" />Add Cover Me to Chrome</a>
              </td></tr></table>
              <p style="margin:12px 0 0;text-align:center;color:${MUTED};font-size:14px;line-height:1.5;">Or type <strong style="color:${INK};">cover-me.dev/install</strong> into Chrome.</p>${already ? `
              <p style="margin:4px 0 0;text-align:center;color:${MUTED};font-size:14px;line-height:1.5;">${esc(already)}</p>` : ''}`
    : ''

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${esc(subject)}</title>
  <style>
    @media (max-width: 480px) {
      .cm-outer { padding: 20px 8px !important; }
      .cm-card { padding: 26px 18px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${PAPER};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;opacity:0;">${esc(opening)}${'&zwnj;&nbsp;'.repeat(40)}</div>
  <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="background-color:${PAPER};">
    <tr>
      <td align="center" class="cm-outer" style="padding:32px 16px;">
        <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="max-width:520px;">
          <tr>
            <td style="padding:0 4px 18px;">
              <table cellpadding="0" cellspacing="0" border="0" role="presentation"><tr>
                <td style="vertical-align:middle;"><img src="${esc(site)}/logo.png" width="28" height="28" alt="" style="display:block;border-radius:7px;" /></td>
                <td style="padding-left:9px;vertical-align:middle;color:${INK};font-size:16px;font-weight:700;letter-spacing:-0.2px;">Cover Me</td>
              </tr></table>
            </td>
          </tr>
          <tr>
            <td class="cm-card" style="background-color:#FFFFFF;border:1px solid #E2DFDB;border-radius:16px;padding:32px 28px;">
              <h1 style="margin:0 0 12px;color:${INK};font-size:26px;font-weight:700;letter-spacing:-0.5px;line-height:1.2;">${esc(heading)}</h1>
              <p style="margin:0 0 24px;color:${BODY};font-size:16px;line-height:1.6;">${esc(opening)}</p>${button}
              <table cellpadding="0" cellspacing="0" border="0" role="presentation" width="100%" style="margin-top:${install ? 30 : 4}px;background-color:${PAPER};border-radius:12px;"><tr><td style="padding:18px 18px 20px;">
                <p style="margin:0 0 12px;color:${QUIET};font-size:13px;line-height:1.45;">Example: one resume line, tailored to an Office Manager job at Harbor&nbsp;&amp;&nbsp;Pine</p>
                <p style="margin:0 0 4px;color:${QUIET};font-size:12px;font-weight:600;letter-spacing:0.4px;text-transform:uppercase;">Before</p>
                <p style="margin:0 0 14px;color:${MUTED};font-size:15px;line-height:1.55;text-decoration:line-through;text-decoration-color:#B7B2C9;">Handled scheduling, supplies and calls with vendors.</p>
                <p style="margin:0 0 4px;color:${INDIGO_TEXT};font-size:12px;font-weight:600;letter-spacing:0.4px;text-transform:uppercase;">After</p>
                <p style="margin:0;color:${INK};font-size:15px;line-height:1.55;">Managed <span style="${MARK}">office scheduling</span>, <span style="${MARK}">supply ordering</span> and <span style="${MARK}">vendor relationships</span>.</p>
                <p style="margin:12px 0 0;color:${QUIET};font-size:13px;line-height:1.45;">Same work, in the job posting&rsquo;s words. Cover Me never invents experience.</p>
              </td></tr></table>
              <p style="margin:28px 0 10px;color:${INK};font-size:15px;font-weight:600;">${esc(stepsTitle)}</p>
              <table cellpadding="0" cellspacing="0" border="0" role="presentation" width="100%">
${steps.map((step, i) => `                <tr><td width="28" valign="top" style="color:${INDIGO};font-size:15px;font-weight:700;line-height:1.6;">${i + 1}</td><td style="color:${BODY};font-size:15px;line-height:1.6;padding-bottom:6px;">${esc(step)}</td></tr>`).join('\n')}
              </table>
              <p style="margin:18px 0 0;color:${MUTED};font-size:15px;line-height:1.6;">${esc(timing)} ${esc(help)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 8px 0;text-align:center;color:${MUTED};font-size:13px;line-height:1.7;">
              ${esc(about)}<br />
              <a href="${esc(site)}" style="color:${INDIGO_TEXT};text-decoration:none;">cover-me.dev</a>
              &nbsp;&middot;&nbsp;
              <a href="${esc(site)}/privacy" style="color:${MUTED};text-decoration:underline;">Privacy</a>
              &nbsp;&middot;&nbsp;
              <a href="${esc(unsubscribe)}" style="color:${MUTED};text-decoration:underline;">Unsubscribe</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`
  return { from: 'Cover Me <support@cover-me.dev>', reply_to: 'support@cover-me.dev', subject, text, html }
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}
