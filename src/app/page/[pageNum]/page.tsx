// app/page/[pageNum]/page.tsx

import Link from "next/link";
import { getList } from "../../../libs/microcms";
import { Pagination } from "../../../components/pagination";
import dayjs from "dayjs";

type Props = {
    params: Promise<{
        pageNum: string
    }>
}

export async function generateStaticParams() {
  const PER_PAGE = 10
  const range = (start: number, end: number) => [...Array(end - start + 1)].map((_, i) => start + i)
  const { totalCount } = await getList();

  const paths = range(1, Math.ceil(totalCount / PER_PAGE)).map((number) => (
    { pageNum: number.toString() }
  ));

  return paths;
}

export default async function StaticPage( { params }: Props) {
  const PER_PAGE = 10
  const { pageNum: pageNumParam } = await params
  const pageNum = Number(pageNumParam)
  const offset = pageNum > 1 ?  (pageNum - 1) * PER_PAGE : 0;

 const { contents, totalCount } = await getList({ offset });

 if (!contents || contents.length === 0) {
  return <h1>No contents</h1>;
 }

 return (
  <div className="w-contentwidth max-w-full mx-auto">
   <ul className={`divide-y`}>
    {contents.map((post) => {
     return (
      <li key={post.id}>
       <Link href={`/${post.id}`} className={`p-5 block`}>
         <span className={`block text-xl font-bold`}>
            {post.title}
         </span>
         <span className={`text-sm text-gray-500 mb-10`}>
           {dayjs(post.publishedAt).format('YYYY-MM-DD')}
         </span>
       </Link>
      </li>
     );
    })}
   </ul>

   <Pagination totalCount={totalCount} currentPage={pageNum} />

  </div>
 );
}