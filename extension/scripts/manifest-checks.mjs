const broad = (p) => /<all_urls>|^\*:\/\/\*\/|^https?:\/\/\*\/\*$/.test(p)

// Embedded ATS iframes need host access because activeTab only covers the main frame (https://github.com/TheLinc/cover-me/commit/50badfd9695dd1cb0ee857c829fa9b186245fa12).
const ATS = ['greenhouse.io', 'lever.co', 'myworkdayjobs.com', 'ashbyhq.com', 'bamboohr.com', 'workable.com']

// Every site is never asked for: at install Chrome warns and an update disables
// the extension, and later its prompt says "all your data on all websites". An
// icon click reads any page (#522).
export function permissionProblems(manifest) {
  const problems = []
  for (const p of manifest.host_permissions ?? []) {
    if (broad(p)) problems.push(`broad host permission: ${p}`)
  }
  for (const p of manifest.optional_host_permissions ?? []) {
    if (broad(p)) problems.push(`broad optional host permission: ${p}`)
  }
  for (const war of manifest.web_accessible_resources ?? []) {
    if ((war.matches ?? []).some(broad)) problems.push(`web_accessible_resources exposed to all sites: ${war.resources.join(', ')}`)
  }
  // chrome.sidePanel.open, which the icon click calls, arrived in Chrome 116 (https://developer.chrome.com/docs/extensions/reference/api/sidePanel).
  if (manifest.side_panel && !(Number.parseInt(manifest.minimum_chrome_version) >= 116)) problems.push('side_panel needs minimum_chrome_version 116 or later')
  for (const host of ATS) {
    if (!manifest.host_permissions?.includes(`https://*.${host}/*`)) problems.push(`missing host permission https://*.${host}/*`)
  }
  return problems
}
