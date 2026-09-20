// app/about/page.tsx
import { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "ADNKDNとは | " + process.env.NEXT_PUBLIC_SITE_TITLE,
    description: "本や展示などをきっかけに、そのとき思ったことを書いています。",
    openGraph: {
      type: 'website',
      title: "ADNKDNとは",
      description: "本や展示などをきっかけに、そのとき思ったことを書いています。",
      siteName: process.env.NEXT_PUBLIC_SITE_TITLE,
      url: "https://adnkdn.eedama.me/about",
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
      title: "ADNKDNとは",
      description: "本や展示などをきっかけに、そのとき思ったことを書いています。",
      images: ["https://adnkdn.eedama.me/ogp/default.png"],
    },
  }
}

export default async function AboutPage() {

 return (
  <div className="w-contentwidth max-w-full mx-auto">
    <h1 className="text-3xl font-bold mb-8">ADNKDNとは</h1>
    <p>
      <ruby>
        ああ<rp>（</rp><rt>A</rt><rp>）</rp>
        でも<rp>（</rp><rt>D</rt><rp>）</rp>
        ない<rp>（</rp><rt>N</rt><rp>）</rp>
      </ruby>
        、
      <ruby>
        こう<rp>（</rp><rt>K</rt><rp>）</rp>
        でも<rp>（</rp><rt>D</rt><rp>）</rp>
        ない<rp>（</rp><rt>N</rt><rp>）</rp>
      </ruby>
    </p>
    <p className="mb-4">
      本や展示などをきっかけに、そのとき思ったことを書いています。
      <br />
      たいてい結論は出ません。書いていると「思ってたのと違うな」に変わることが多くて、その地点をそのまま置いているからです。
    </p>

    <p className="mb-4">
      いちばん気になっているのは、人と人が「同じつもりでズレていく」ところ。
    </p>

    <p className="mb-4">
      答えの出ない話なので、読みながら「いや、それは違うんじゃ」と思ってもらえたらうれしいです。
      <br />
      よかったら、一緒にああでもないこうでもないしましょう。
    </p>

    <p className="mb-4">
      eedamame（えだまめ） <a href="https://twitter.com/eedamame" className="underline hover:no-underline" rel="noopener noreferrer" target="_blank">@eedamame (X)</a>
    </p>

    <p className="text-sm text-gray-500 dark:text-gray-400">
      当ブログはAmazonアソシエイト・プログラムの参加者です。記事中のAmazonへのリンク（PR表示のあるもの）から購入いただくと、適格販売に応じて紹介料を得ることがあります。
    </p>
  </div>
 );
}