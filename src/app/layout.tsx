import './globals.css'
import { Maven_Pro } from 'next/font/google'
import Head from 'next/head';
import Link from "next/link";

const maven = Maven_Pro({ weight: '900', subsets: ['latin'], display: 'swap' })

export const metadata = {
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
      <Head>
        <title>ADNKDN</title>
        { /* <!-- Google Tag Manager --> */ }
        <script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
        new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
        j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
        'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
        })(window,document,'script','dataLayer','GTM-PPSWRQ2T');</script>
        { /* <!-- End Google Tag Manager --> */ }
      </Head>
      <body>
        { /* <!-- Google Tag Manager (noscript) --> */ }
        <noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-PPSWRQ2T"
        height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
        { /* <!-- End Google Tag Manager (noscript) --> */ }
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
