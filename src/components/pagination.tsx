import Link from 'next/link';

type Props = {
  totalCount: number
  currentPage: number
}

export const Pagination = ({ totalCount, currentPage }: Props) => {
  const PER_PAGE = 10

  const range = (start: number, end: number) => [...Array(end - start + 1)].map((_, i) => start + i)

  return (
    <nav role="navigation" aria-label="Pagination Navigation">
      <ol className='flex items-center justify-center gap-2 mt-8'>
        {range(1, Math.ceil(totalCount / PER_PAGE)).map((number, index) => (
          (currentPage == number) ? (
            <li key={index}>
              <a className='px-4 py-2 border border-gray-200 rounded-md text-sm text-gray-800 bg-slate-100' aria-current>{number}</a>
            </li>
          ) : (
            <li key={index}>
              <Link href={`/page/${number}`} className='px-4 py-2 border border-gray-200 rounded-md text-sm text-gray-600 hover:bg-slate-100'>{number}</Link>
            </li>
          )
        ))}
      </ol>
    </nav>
  )
}
