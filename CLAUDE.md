# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 概要

microCMS をヘッドレス CMS とした個人ブログ「ADNKDN」(https://adnkdn.eedama.me)。
Next.js App Router + `output: 'export'` による**完全な静的サイト生成**で、ビルド成果物は `out/` に出力される。

## コマンド

パッケージマネージャは **pnpm**（`packageManager: pnpm@11.1.3`）。

```bash
pnpm dev            # 開発サーバー (http://localhost:3000)
pnpm build          # generate-ogp → next build（out/ に静的出力）
pnpm lint           # next lint
pnpm generate-ogp   # OGP画像生成（未生成分のみ）。--force で全再生成、--title "..." でプレビュー1枚
pnpm test           # Playwright を実行しスクリーンショットを撮る（VRT用の画像生成）
pnpm vrt            # reg-suit run（S3上の期待画像と比較）
```

VRT（`pnpm test` → `pnpm vrt`）は **開発サーバーが起動している状態**で実行する必要がある。`src/app/toppage.spec.ts` が `http://localhost:3000/` を直接叩き、`__screenshots__/` に保存 → reg-suit が `.reg/` で差分を取り S3 (`eedamame-reg-suit`) に publish する。単体のテストを走らせる場合は `npx playwright test src/app/toppage.spec.ts`。

## 必要な環境変数・アセット

`.env.local`（gitignore 済み）に以下が必要。これらが無いと `src/libs/microcms.ts` が起動時に throw する:

- `MICROCMS_SERVICE_DOMAIN`, `MICROCMS_API_KEY`
- `NEXT_PUBLIC_SITE_TITLE`, `NEXT_PUBLIC_GTM_ID`

OGP 生成には `public/logo.png` と `public/fonts/NotoSansJP-Bold.ttf` が必要（どちらも無ければスクリプトが明示的にエラーを出す）。reg-suit の S3 publish には `.envrc` の AWS 認証情報を使う。

Amazonアフィリエイトカード（`scripts/fetch-amazon-products.ts`）用に `AMAZON_CREATORS_API_CLIENT_ID` / `AMAZON_CREATORS_API_CLIENT_SECRET` / `AMAZON_CREATORS_API_PARTNER_TAG` は**任意**。未設定でもビルドは失敗せず、記事中のAmazonリンクはPRバッジ付きの簡易カードにフォールバックする（詳細は「Amazonアフィリエイトカード」節）。本番ビルドはCloudflare Pages側で行われる（デプロイ節参照）ため、これらの変数もそちらのプロジェクト設定に登録する必要がある（このリポジトリ内に設定箇所はない）。

## アーキテクチャ

### データ取得層 (`src/libs/microcms.ts`)

すべてのコンテンツ取得はここを経由する。3つの関数の使い分けが重要:

- `getList(queries)` — microCMS のデフォルト（10件）を取得。**意図的に 3 秒の `setTimeout` 遅延が入っている**ので、ビルドが遅く感じても正常。
- `getAllContents()` — limit/offset を再帰的に辿って全記事を取得。`generateStaticParams`、RSS、OGP 生成が使う。
- `getDetail(contentId)` — 記事詳細。

記事の型は `Blog`（`id` / `title` / `content`(HTML) / `eyecatch?`）+ microCMS の日付フィールド。

本文は旧リッチエディタ（`content`）から新リッチエディタ（`body`）へ移行中。本文を読むときは直接 `post.content` を触らず、`getPostBody(post)`（`body` 優先、空なら `content`）を使う。全記事の移行が済んだら `content` とこのフォールバックを削除する。 移行は `pnpm migrate-body`（既定は確認のみ、`--apply` で WRITE API 書き込み、`--id` で1記事に限定）。書き込みには blogs への PATCH 権限を持つ `MICROCMS_WRITE_API_KEY` が要る。埋め込み(iframe)等を含む記事は WRITE API で壊れるため書き込まず、手作業対象として一覧に出す。

### ルーティング (`src/app/`)

- `page.tsx` — 1ページ目の記事一覧
- `page/[pageNum]/page.tsx` — 2ページ目以降。**`PER_PAGE = 10` が `page/[pageNum]/page.tsx` と `components/pagination.tsx` の両方にハードコードされている**ので、変更時は両方直すこと。
- `[postId]/page.tsx` — 記事詳細。`generateStaticParams` で全記事分を静的生成し、本文 HTML は `html-react-parser` の `parse()` で描画する。`replace` オプションでAmazonリンクの `<a>` タグを `AmazonProductCard` に差し替えている（詳細は「Amazonアフィリエイトカード」節）。
- `feed.xml/route.ts` — RSS2。静的エクスポートされ `/feed.xml` として配信される。
- `about/page.tsx` — サイト紹介の静的ページ。

各ページが `generateMetadata` で OGP / Twitter カードを個別に定義しており、**URL とドメイン `https://adnkdn.eedama.me` がハードコードされている**。記事詳細の OGP 画像は `https://adnkdn.eedama.me/ogp/{postId}.png` を指すため、`generate-ogp` の出力ファイル名（記事 ID）と一致している必要がある。

### OGP 画像生成 (`scripts/generate-ogp.ts`)

satori で JSX ではなく**プレーンオブジェクトの要素ツリー**を組み立て → SVG → `@resvg/resvg-js` で PNG 化し `public/ogp/` に保存。既存ファイルはスキップするので、デザインを変えたら `--force` が必須。`default.png` はタイトル無しの汎用画像で、トップ／about が参照する。ビルド前に自動実行される（`pnpm build`）。

Next.js の外で動く単独スクリプトのため、自前で `dotenv` で `.env.local` を読み込んでいる（CI では既に env がセット済みなので `override: false`）。`@resvg/resvg-js` はネイティブビルドが必要で、`pnpm-workspace.yaml` の `allowBuilds` で明示的に許可されている。

### Amazonアフィリエイトカード (`scripts/fetch-amazon-products.ts`, `src/components/AmazonProductCard.tsx`)

記事本文中の通常の `<a href>` がAmazonドメイン（`amazon.co.jp` 等 / `amzn.to`）を指していれば、`[postId]/page.tsx` の `parse()` の `replace` オプションで自動的に `AmazonProductCard` に差し替わる。CMS側に専用フィールド・記法は不要。判定・ASIN抽出は `src/libs/amazonLink.ts`（純粋関数、I/Oなし）。

サイトは `output: 'export'` で実行時サーバーが無いため、商品の画像・価格はビルド前に `pnpm fetch-amazon-products`（`generate-ogp` と同様の単独スクリプト。`pnpm build` から自動実行）が **Creators API**（OAuth2 client_credentials + REST。旧 Product Advertising API 5 (PA-API) は廃止済みで呼び出すとHTTP 403になるため使用不可）で取得し、`data/amazon-products.json`（コミット対象）に書き込む。公式Node SDKは手動配布のため、依存を増やさず標準`fetch`で直接呼んでいる。ページ描画時はこのJSONを読むだけで外部通信は行わない。`AMAZON_CREATORS_API_*` が未設定、または個々のASINの取得に失敗した場合もビルドは止まらず、該当リンクは画像・価格なしの簡易カード（PRバッジのみ）にフォールバックする——**PRバッジは常に表示**され、リッチ/簡易どちらの状態かに関わらずステマ規制対応の明示は欠けない。

`globals.css` の `.em-layout-post-body a` / `img` の共通スタイルはカード内の `<a>`/`<img>` にも掛かってしまう（下線・幅制約など）ため、`em-amazon-card` / `em-amazon-card-image` クラスで明示的に上書きしている。カードのデザインを変える際はこの上書きルールとの整合に注意。

### スタイル

Tailwind + `src/app/globals.css`。CMS 由来の HTML には Tailwind のクラスを付けられないため、`.em-layout-post-body` 配下の要素セレクタに `@apply` を当てて記事本文を整形している。**記事本文の見た目を変える場合は globals.css を触ることになる。** ダークモードは `prefers-color-scheme` + CSS 変数 + Tailwind の `dark:` を併用。`w-contentwidth`（40rem）がコンテンツ幅の共通トークン。

### 計測

`src/libs/analytics.js`（`Analytics` コンポーネント）が GTM を注入し、`usePathname` の変化で `gtm.ts` の `pageview` を dataLayer に push する。`layout.tsx` で `<Suspense>` に包む必要がある（`useSearchParams` を使うため）。

## デプロイ

現在は Cloudflare 側でビルド・配信している。`.github/workflows/deploy.yml` は SSH/rsync 時代の名残でほぼ全てコメントアウトされており、**実質デプロイを行っていない**（有効なのは push / `repository_dispatch: update_post` トリガと ssh 接続確認のみ）。デプロイ周りを触る前に現状の配信元を確認すること。

## 注意点

- Node のバージョン指定が 3 箇所でずれている: `.node-version` = 24.16.0、`mise.toml` = v26、`deploy.yml` = 18.16。
- 記事コンテンツは microCMS 側にあるため、記事の追加・修正はこのリポジトリでは行えない。microCMS の webhook が `update_post` の `repository_dispatch` を投げる想定。
