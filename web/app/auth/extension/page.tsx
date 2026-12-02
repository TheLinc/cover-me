import type { Metadata } from 'next'
import ExtensionSignIn from './ExtensionSignIn'

export const metadata: Metadata = {
  title: 'Opening your dashboard',
  robots: { index: false, follow: false },
}

export default function ExtensionSignInPage() {
  return <ExtensionSignIn />
}
