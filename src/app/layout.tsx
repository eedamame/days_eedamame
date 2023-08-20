import './globals.css'
import { Maven_Pro } from 'next/font/google'
import { Metadata } from 'next'        
import Link from "next/link"
import Analytics from '@/libs/analytics'
import { Suspense } from 'react'

const maven = Maven_Pro({ weight: '900', subsets: ['latin'], display: 'swap' })

export const metadata: Metadata = {
  title: 'days of eedamame',
  description: 'days of eedamame',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ja">
      <body>
        <Suspense>
          <Analytics />
        </Suspense>
        <header className='em-layout-header'>
          <Link href="/" className={`${maven.className} em-layout-sitename`}>ADNKDN</Link>
        </header>
        <main className='w-contentwidth max-w-full mt-[5rem] mx-auto'>
          {children}
        </main>
        <footer className='mt-[5rem] mb-[1rem] text-xs text-center'>
          &copy; eedamame
        </footer>
      </body>
    </html>
  )
}
