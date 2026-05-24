'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'

export default function FooterAboutLink() {
  const pathname = usePathname()
  if (pathname === '/about') return null

  return (
    <p className='mt-0 mb-4 text-xs'>
      <Link href="/about" className='underline'>ADNKDNとは</Link>
    </p>
  )
}
