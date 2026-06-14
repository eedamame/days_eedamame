// app/about/page.tsx
import { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "ADNKDNとは | " + process.env.NEXT_PUBLIC_SITE_TITLE,
    openGraph: {
      title: "ADNKDNとは",
      siteName: process.env.NEXT_PUBLIC_SITE_TITLE,
      url: "https://adnkdn.eedama.me/about",
      images: ["https://adnkdn.eedama.me/ogp/default.png"],
    }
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
  </div>
 );
}