// app/static/page.tsx

import Link from "next/link";
import { getList } from "../libs/microcms";
import { Pagination } from "../components/pagination";
import dayjs from "dayjs";

export default async function StaticPage() {
 const { contents, totalCount } = await getList();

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

   <Pagination totalCount={ totalCount } currentPage={1} />

  </div>
 );
}