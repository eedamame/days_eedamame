import './globals.css'
import { Maven_Pro } from 'next/font/google'
import { Metadata } from 'next'
import Link from "next/link"
import Analytics from '@/libs/analytics'
import FooterAboutLink from '@/components/FooterAboutLink'
import { Suspense } from 'react'

const maven = Maven_Pro({ weight: '900', subsets: ['latin'], display: 'swap' })

export const metadata: Metadata = {
  title: process.env.NEXT_PUBLIC_SITE_TITLE,
  description: 'ああでもない、こうでもない',
  openGraph: {
    type: 'website',
    title: process.env.NEXT_PUBLIC_SITE_TITLE,
    description: 'ああでもない、こうでもない',
    siteName: process.env.NEXT_PUBLIC_SITE_TITLE,
    url: "https://adnkdn.eedama.me",
    images: [
      {
        url: "https://adnkdn.eedama.me/ogp/default.png",
        width: 1200,
        height: 630,
        type: 'image/png',
      }
    ],
    locale: 'ja_JP',
  },
  twitter: {
    card: 'summary_large_image',
    title: process.env.NEXT_PUBLIC_SITE_TITLE,
    description: 'ああでもない、こうでもない',
    images: ["https://adnkdn.eedama.me/ogp/default.png"],
  },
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
          <p className='em-layout-tagline'>ああでもない、こうでもない</p>
        </header>
        <main className=' mt-[5rem] mx-auto'>
          {children}
        </main>
        <footer className='mt-[5rem] mb-[1rem] text-center'>
          <FooterAboutLink />
          <small className='text-xs'>
            &copy; eedamame
          </small>
        </footer>
      </body>
    </html>
  )
}
