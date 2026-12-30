// Previews run with NODE_ENV=production too, so NODE_ENV would mix them with real users. Next only inlines
// literal process.env reads into the browser bundle: https://github.com/TheLinc/cover-me/commit/73dbc894
export type SentryEnvironment = 'production' | 'preview' | 'development'

export function sentryEnvironment(
  vercelEnv: string | undefined = process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.VERCEL_ENV,
): SentryEnvironment {
  return vercelEnv === 'production' || vercelEnv === 'preview' ? vercelEnv : 'development'
}

// The uninstall survey's address carries the account id as u= (app/uninstalled),
// and Sentry copies the page address into several fields of an event (request,
// span attributes). Blank it everywhere. Only two things carry the account id:
// an answer, sent to PostHog, and the extension-removed call (#126).
const ACCOUNT_ID_PARAM = /([?&]u=)[^&#"\\\s]+/g

// Sentry drops an event when its hook throws, which JSON does on a cycle or a BigInt (#106).
export function dropSurveyAccountId<T>(event: T): T {
  try {
    const json = JSON.stringify(event)
    if (json.search(ACCOUNT_ID_PARAM) < 0) return event
    return JSON.parse(json.replace(ACCOUNT_ID_PARAM, '$1'))
  } catch {
    return event
  }
}

type ServerEvent = {
  request?: { data?: unknown; cookies?: unknown; headers?: unknown }
  user?: { id?: string | number; email?: string; username?: string; ip_address?: string | null } | null
}

// Sentry adds the request body to errors and performance events, and ours hold resume text and saved skills (#680).
export function scrubServerEvent<T extends ServerEvent>(event: T): T {
  if (event.request) {
    delete event.request.data
    delete event.request.cookies
    delete event.request.headers
  }
  if (event.user) event.user = { id: event.user.id }
  return dropSurveyAccountId(event)
}
