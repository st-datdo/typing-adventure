import type { Metadata } from 'next'
import { Baloo_2, Lexend } from 'next/font/google'
import '@/styles/globals.css'
import { SessionProvider } from '@/components/providers/SessionProvider'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { ThemeApplier } from '@/components/ui/ThemeApplier'
import { BOOT_SCRIPT } from '@/lib/boot-script'

const kidFont = Baloo_2({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-kid',
  display: 'swap',
})

const readableFont = Lexend({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-readable',
  display: 'swap',
  preload: false,
})

export const metadata: Metadata = {
  title: 'Typing Adventure - Luyện Gõ Phím',
  description: 'Website luyện gõ phím dành cho trẻ em',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="vi"
      data-theme="light"
      className={`${kidFont.variable} ${readableFont.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body>
        <ErrorBoundary>
          <SessionProvider>
            <ThemeApplier />
            {children}
          </SessionProvider>
        </ErrorBoundary>
      </body>
    </html>
  )
}
