import type { Metadata } from 'next'
import { ClerkProvider } from '@clerk/nextjs'
import './globals.css'
import { TranslationProvider } from '@/contexts/TranslationContext'

export const metadata: Metadata = {
  title: 'GO Quality - Quality Inspection Agent',
  description: 'Quality control inspection management system',
  icons: {
    icon: '/favicon.png',
    apple: '/logo-icon@2x.png',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>
          <TranslationProvider>
            {children}
          </TranslationProvider>
        </body>
      </html>
    </ClerkProvider>
  )
}

