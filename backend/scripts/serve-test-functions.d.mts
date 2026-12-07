export function freePort(): Promise<string>
export function serveTestFunctions(mockPort: string): Promise<{
  status: Record<string, string>
  serviceKey: string
  publishableKey: string
  secrets: Record<string, string>
  stop: () => void
  log: () => string
}>
