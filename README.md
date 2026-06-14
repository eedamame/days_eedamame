# days_eedamame
This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

[http://localhost:3000/api/hello](http://localhost:3000/api/hello) is an endpoint that uses [Route Handlers](https://beta.nextjs.org/docs/routing/route-handlers). This endpoint can be edited in `app/api/hello/route.ts`.

This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

## OGP画像の生成

記事ごとのOGP画像をビルド前に自動生成します（`satori` + `@resvg/resvg-js` を使用）。

### 初回セットアップ

以下のファイルを用意してください。

| ファイルパス | 内容 |
|---|---|
| `public/logo.png` | ロゴ画像（PNG） |
| `public/fonts/NotoSansJP-Bold.ttf` | [Google Fonts](https://fonts.google.com/ndownload/family/Noto+Sans+JP) から Noto Sans JP の Bold をダウンロード |

### コマンド

```bash
# 未生成のOGP画像だけ生成（新規記事のみ）
pnpm generate-ogp

# デザイン変更後などに全件再生成
pnpm generate-ogp --force

# 任意のタイトルでプレビュー画像を1枚だけ生成（public/ogp/preview.png）
pnpm generate-ogp --title "タイトルのテスト"
```

`pnpm build` 実行時は `generate-ogp` が自動的に先に走ります（既存画像はスキップされるためビルド時間は最小限です）。

生成された画像は `public/ogp/` に保存されます。

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.
