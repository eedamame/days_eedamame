import { Feed } from "feed";
import { Blog, getAllContents } from "../../libs/microcms"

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
    console.log('post', post);
    feed.addItem({
      title: post.title,
      id: post.id,
      link: `https://adnkdn.eedama.me/${post.id}`,
      date: new Date(post.publishedAt || ''),
      content: post.content,
    })
  });

  return new Response(feed.rss2(), {
    headers: {
      'Content-Type': 'application/atom+xml; charset=utf-8',
    },
  });
}