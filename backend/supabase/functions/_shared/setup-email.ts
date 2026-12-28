type Version = 'install' | 'resume' | 'no_resume'
type Links = { site: string; unsubscribe: string }
type Step = { label: string; detail: string }

const SITES = 'On LinkedIn, Indeed, Greenhouse, Lever or Workday.'
const TIMING = 'Tailoring takes about 30 seconds.'
const FROM_THE_ICON: Step[] = [
  { label: 'Click the Cover Me icon', detail: 'Chrome keeps it under the puzzle piece at the top right.' },
  { label: 'Sign in and add your resume', detail: 'Use the Resume tab.' },
  { label: 'Open a job posting and press Tailor', detail: `${SITES} ${TIMING}` },
]

const SCENE_ALT = 'A phone sending the Cover Me link to a laptop, where Cover Me is added to Chrome'
const EXAMPLE = "Alex Rivera's resume, tailored for a Marketing Manager job at Harbor & Pine"
const EXAMPLE_LINES = [
  'Owned campaign strategy for email and social, growing qualified leads 38%',
  'Owned a $1.2M paid media budget across four channels',
  'Grew organic traffic 64% with an SEO content program',
]
const RESUME_ALT = `${EXAMPLE}: ${EXAMPLE_LINES.join('. ')}.`

const COPY: Record<Version, { subject: string; heading: string; opening: string; medium?: string; already?: string; hero: 'scene' | 'resume'; stepsTitle: string; steps: Step[] }> = {
  install: {
    subject: 'Your link to install Cover Me',
    heading: 'Open this on your computer',
    opening: 'Cover Me works in Chrome on a computer. Adding it takes about two minutes.',
    medium: 'install',
    hero: 'scene',
    stepsTitle: 'Then, on your computer',
    steps: FROM_THE_ICON,
  },
  no_resume: {
    subject: 'Finish setting up Cover Me on your computer',
    heading: 'Finish setting up on your computer',
    opening: "You made a Cover Me account but haven't tailored a resume yet. Adding Cover Me to Chrome takes about two minutes.",
    medium: 'reminder',
    already: 'Already added it? Skip to the steps below.',
    hero: 'scene',
    stepsTitle: 'Then, on your computer',
    steps: FROM_THE_ICON,
  },
  resume: {
    subject: 'Your resume is in. Try it on one job',
    heading: 'Try it on one job',
    opening: "You added your resume to Cover Me but haven't tailored it to a job yet.",
    hero: 'resume',
    stepsTitle: 'On your computer',
    steps: [
      { label: 'Open a job posting', detail: SITES },
      { label: 'Click the Cover Me icon', detail: 'Chrome keeps it under the puzzle piece at the top right.' },
      { label: 'Press Tailor', detail: TIMING },
    ],
  },
}

const INK = '#1E1B4B'
const BODY = '#2A2A2A'
const MUTED = '#5A534D'
const INDIGO = '#4F46E5'
const INDIGO_TEXT = '#4338CA'
const TINT = '#EEEEFF'
const PAPER = '#F5F3F2'

export function setupEmail(version: Version, { site, unsubscribe }: Links) {
  const { subject, heading, opening, medium, already, hero, stepsTitle, steps } = COPY[version]
  const install = medium && `${site}/install?utm_source=email&utm_medium=${medium}`
  const help = "Stuck? Reply to this email and we'll help."
  const about = 'Cover Me tailors your resume and cover letter to each job.'
  const words = "Your own experience, in each job's words. Cover Me never invents experience."
  const img = (file: string, alt: string, width: number, height: number, radius: string) =>
    `<img src="${esc(site)}/email/${file}" width="${width}" height="${height}" alt="${esc(alt)}" style="display:block;width:100%;max-width:${width}px;height:auto;margin:0 auto;border:0;border-radius:${radius};" />`
  const resume = `<table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation"><tr><td align="center">${img('tailored-resume.png', RESUME_ALT, 360, 358, '12px')}</td></tr></table>`

  const text = `${opening}
${install ? `
Open this link and add Cover Me to Chrome:
${install}
${already ? `${already}\n` : ''}` : ''}
Example: ${EXAMPLE}
${EXAMPLE_LINES.map((line) => `- ${line}`).join('\n')}
${words}

${stepsTitle}:
${steps.map(({ label, detail }, i) => `${i + 1}. ${label}. ${detail}`).join('\n')}

${help}

--\u0020
${about}
Don't want emails like this? Unsubscribe: ${unsubscribe}
`

  const button = install
    ? `
              <table cellpadding="0" cellspacing="0" border="0" role="presentation" width="100%" style="margin-top:22px;"><tr><td align="center" bgcolor="${INDIGO}" style="border-radius:999px;background-color:${INDIGO};mso-padding-alt:15px 24px;">
                <a href="${esc(install)}" style="display:block;padding:15px 24px;color:#FFFFFF;font-size:16px;font-weight:600;line-height:20px;text-decoration:none;border-radius:999px;"><img src="${esc(site)}/email/chrome-white.png" width="20" height="20" alt="" style="display:inline-block;vertical-align:-4px;margin-right:8px;border:0;" />Add Cover Me to Chrome</a>
              </td></tr></table>
              <p style="margin:12px 0 0;text-align:center;color:${MUTED};font-size:14px;line-height:1.5;">Or type <strong style="color:${INK};">cover-me.dev/install</strong> into Chrome.</p>${already ? `
              <p style="margin:4px 0 0;text-align:center;color:${MUTED};font-size:14px;line-height:1.5;">${esc(already)}</p>` : ''}`
    : ''

  const result = hero === 'scene'
    ? `
              <p style="margin:32px 0 12px;color:${INDIGO_TEXT};font-size:12px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;">What you get</p>
              ${resume}
              <p style="margin:10px 0 0;color:${MUTED};font-size:14px;line-height:1.5;">${esc(words)}</p>`
    : `
              <div style="margin-top:24px;">${resume}</div>
              <p style="margin:10px 0 0;color:${MUTED};font-size:14px;line-height:1.5;">${esc(words)}</p>`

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
      .cm-card { padding: 24px 18px 28px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${PAPER};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;opacity:0;">${esc(opening)}${'&zwnj;&nbsp;'.repeat(40)}</div>
  <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation" style="background-color:${PAPER};">
    <tr>
      <td align="center" class="cm-outer" style="padding:32px 16px;">
        <!--[if mso]><table width="520" align="center" cellpadding="0" cellspacing="0" border="0" role="presentation"><tr><td><![endif]-->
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
            <td style="background-color:#FFFFFF;border:1px solid #E2DFDB;border-radius:16px;">
              <table width="100%" cellpadding="0" cellspacing="0" border="0" role="presentation">
${hero === 'scene' ? `                <tr><td style="padding:0;">${img('computer-scene.png', SCENE_ALT, 520, 280, '15px 15px 0 0')}</td></tr>
` : ''}                <tr>
                  <td class="cm-card" style="padding:28px 28px 32px;">
              <h1 style="margin:0 0 10px;color:${INK};font-size:26px;font-weight:700;letter-spacing:-0.5px;line-height:1.2;">${esc(heading)}</h1>
              <p style="margin:0;color:${BODY};font-size:16px;line-height:1.55;">${esc(opening)}</p>${button}${result}
              <p style="margin:32px 0 14px;color:${INDIGO_TEXT};font-size:12px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;">${esc(stepsTitle)}</p>
              <table cellpadding="0" cellspacing="0" border="0" role="presentation" width="100%">
${steps.map(({ label, detail }, i) => `                <tr>
                  <td width="40" valign="top" style="padding:0 0 16px;"><div style="width:28px;height:28px;border-radius:14px;background-color:${TINT};color:${INDIGO_TEXT};font-size:14px;font-weight:700;line-height:28px;text-align:center;">${i + 1}</div></td>
                  <td valign="top" style="padding:3px 0 16px;"><strong style="color:${INK};font-size:16px;line-height:1.35;">${esc(label)}</strong><br /><span style="display:block;margin-top:2px;color:${MUTED};font-size:14px;line-height:1.5;">${esc(detail)}</span></td>
                </tr>`).join('\n')}
              </table>
              <p style="margin:6px 0 0;color:${MUTED};font-size:15px;line-height:1.6;">${esc(help)}</p>
                  </td>
                </tr>
              </table>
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
        <!--[if mso]></td></tr></table><![endif]-->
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
