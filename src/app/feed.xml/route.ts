import { Feed } from "feed";
import { Blog, getAllContents } from "../../libs/microcms"

// output: 'export' で静的に書き出すため（Next.js 15 から GET は既定で動的になった）
export const dynamic = 'force-static'

export async function GET() {

  const feed = new Feed({
    title: "ADNKDN feed",
    description: "This is ADNKDN feed.",
    id: "https://adnkdn.eedama.me",
    link: "https://adnkdn.eedama.me",
    language: "ja",
    copyright: "Hiroaki Tachibana",
    feedLinks: {
      json: "https://adnkdn.eedama.me/rss/feed.json",
      atom: "https://adnkdn.eedama.me/rss/atom.xml",
      rss2: `https://adnkdn.eedama.me/rss/feed.xml`,
    }
  });

  const contents = await getAllContents();

  contents.forEach((post: Blog) => {
    feed.addItem({
      title: post.title,
      id: post.id,
      link: `https://adnkdn.eedama.me/${post.id}`,
      date: new Date(post.publishedAt || ''),
      content: post.body,
    })
  });

  return new Response(feed.rss2(), {
    headers: {
      'Content-Type': 'application/atom+xml; charset=utf-8',
    },
  });
}