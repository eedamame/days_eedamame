import { notFound } from "next/navigation";
import parse from "html-react-parser";
import { getDetail, getList } from "../../libs/microcms";
import Link from "next/link";
import dayjs from "dayjs";
import { Metadata, ResolvingMetadata } from "next";
 
type Props = {
  params: { postId: string }
}

export async function generateStaticParams() {
 const { contents } = await getList();

 const paths = contents.map((post) => {
  return {
   postId: post.id,
  };
 });

 return [...paths];
}
 
export async function generateMetadata(
  { params }: Props,
  parent?: ResolvingMetadata
): Promise<Metadata> {
  // read route params
  const id = params.postId
 
  // fetch data
  const post = await getDetail(params.postId);
 
  return {
    title: post.title + " | " + process.env.NEXT_PUBLIC_SITE_TITLE,
  }
}

export default async function StaticDetailPage({
 params: { postId },
}: {
 params: { postId: string };
}) {
 const post = await getDetail(postId);

 if (!post) {
  notFound();
 }

 return (
  <>
   <h1 className={`text-3xl font-bold mb-3`}>{post.title}</h1>
   <p className={`text-sm text-gray-500 mb-10`}>{dayjs(post.publishedAt).format('YYYY-MM-DD')}</p>
   <div className="em-layout-post-body">{parse(post.content)}</div>
   <p className="mt-10 text-sm text-center">
     <Link href="/" className={`justify-center text-gray-500 flex align-middle`}>
        <svg className="mr-1" width="18px" height="18px" stroke-width="1.5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" color="#000000"><path d="M15 6l-6 6 6 6" stroke="#000000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path></svg>
        記事一覧
    </Link>
   </p>
  </>
 );
}