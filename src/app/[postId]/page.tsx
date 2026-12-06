import { notFound } from "next/navigation";
import parse, { domToReact, Element, type DOMNode, type HTMLReactParserOptions } from "html-react-parser";
import { getDetail, getList, getAllContents } from "../../libs/microcms";
import { analyzeAmazonUrl } from "../../libs/amazonLink";
import { getCachedProduct } from "../../libs/amazonProductCache";
import { AmazonProductCard } from "../../components/AmazonProductCard";
import Link from "next/link";
import dayjs from "dayjs";
import { Metadata } from "next";

type Props = {
  params: Promise<{ postId: string }>
}

function hasIframe(node: Element): boolean {
  return node.children.some(
    (child) => child instanceof Element && (child.name === "iframe" || hasIframe(child))
  );
}

// 埋め込み(YouTube等)はmicroCMSが <div style="padding-bottom: 56.25%"> で包んでくる。
// パーセントのpaddingは親の幅が基準なので、幅を絞っても縦横比が保たれるよう外側にもう一枚divを挟む
const wrappedEmbeds = new WeakSet<Element>();

const parseOptions: HTMLReactParserOptions = {
  replace: (domNode) => {
    if (!(domNode instanceof Element)) return;

    if (domNode.name === "div" && !domNode.parent && hasIframe(domNode) && !wrappedEmbeds.has(domNode)) {
      wrappedEmbeds.add(domNode);
      return <div className="em-embed">{domToReact([domNode], parseOptions)}</div>;
    }

    if (domNode.name !== "a") return;

    const href = domNode.attribs?.href;
    if (!href) return;

    const info = analyzeAmazonUrl(href);
    if (!info.isAmazon) return;

    const product = getCachedProduct(href, info.asin);
    const anchorText = domToReact(domNode.children as DOMNode[], parseOptions);

    return <AmazonProductCard href={href} anchorText={anchorText} product={product} />;
  },
};

function extractPlainText(html: string): string {
  return html.replace(/<[^>]*>/g, '').trim();
}

function getDescription(content: string, maxLength: number = 150): string {
  const plainText = extractPlainText(content);
  if (plainText.length > maxLength) {
    return plainText.substring(0, maxLength) + '...';
  }
  return plainText;
}

export async function generateStaticParams() {
 const contents = await getAllContents();
 const paths = contents.map((post: { id: number }) => {
   return {
     postId: post.id
   };
 });

 return [...paths];
}

export async function generateMetadata(
  { params }: Props,
): Promise<Metadata> {
  // read route params
  const { postId: id } = await params

  // fetch data
  const post = await getDetail(id);
  const description = getDescription(post.body);

  return {
    title: post.title + " | " + process.env.NEXT_PUBLIC_SITE_TITLE,
    description,
    openGraph: {
      type: 'article',
      title: post.title,
      description,
      siteName: process.env.NEXT_PUBLIC_SITE_TITLE,
      url: "https://adnkdn.eedama.me/" + id,
      images: [
        {
          url: `https://adnkdn.eedama.me/ogp/${id}.png`,
          width: 1200,
          height: 630,
          type: 'image/png',
        }
      ],
      locale: 'ja_JP',
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description,
      images: [`https://adnkdn.eedama.me/ogp/${id}.png`],
    },
  }
}

export default async function StaticDetailPage({ params }: Props) {
 const { postId } = await params;
 const post = await getDetail(postId);

 if (!post) {
  notFound();
 }

 return (
  <>
   <h1 className={`text-3xl font-bold mb-3`}>{post.title}</h1>
   <p className={`text-sm text-gray-500 mb-10`}>{dayjs(post.publishedAt).format('YYYY-MM-DD')}</p>
   {post.eyecatch && (
    <p className="mb-10"><img src={post.eyecatch.url} alt="" /></p>
   )}
   <div className="em-layout-post-body">{parse(post.body, parseOptions)}</div>
   <p className="mt-10 text-sm text-center">
     <Link href="/" className={`justify-center text-gray-500 flex align-middle dark:text-white`}>
        <svg className="mr-1 stroke-black dark:stroke-white" width="18px" height="18px" stroke-width="1.5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" color="#000000"><path d="M15 6l-6 6 6 6" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path></svg>
        記事一覧
    </Link>
   </p>
  </>
 );
}