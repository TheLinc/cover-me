const GREETINGS = ['Good to see you.', "Let's get applying.", 'Welcome back.', 'Hello again.', 'Hi there.']

export function greetingFor(date: Date, newAccount = false): string {
  const greeting = GREETINGS[Math.floor(date.getTime() / 86_400_000) % GREETINGS.length]
  return newAccount && /again|back/.test(greeting) ? 'Hi there.' : greeting
}
