# days_eedamame

個人ブログ **ADNKDN**（https://adnkdn.eedama.me ）のソースコード。

- [microCMS](https://microcms.io/) をヘッドレス CMS として記事を管理
- [Next.js](https://nextjs.org/)（App Router）+ `output: 'export'` による完全な静的サイト生成
- ビルド成果物は `out/` に出力される

## このリポジトリで工夫していること

- microCMS の記事を limit / offset で再帰的に全件取得し、静的サイトとして書き出している（`src/libs/microcms.ts`）
- CMS から届く HTML にはクラスを付けられないため、記事本文の見た目は `globals.css` の要素セレクタで整えている
- 記事ごとの OGP 画像を、ビルド前に satori と resvg で自動生成している
- 記事中の Amazon リンクを自動でカード表示にしている。商品データの取得に失敗してもビルドは止めず、PR 表記は必ず残す
- Playwright と reg-suit で、見た目の変化を画像の差分で確認している（手元で実行）
- 既存の記事から文体を抽出し、記事づくりを手伝う Claude Code スキルを用意している

## セットアップ

パッケージマネージャは **pnpm**（`packageManager: pnpm@11.1.3`）。

```bash
pnpm install
```

### 環境変数

`.env.local` に以下を設定する。microCMS の 2 つが未設定だと起動時にエラーになる。

| 変数名 | 用途 |
|---|---|
| `MICROCMS_SERVICE_DOMAIN` | microCMS のサービスドメイン |
| `MICROCMS_API_KEY` | microCMS の API キー |
| `NEXT_PUBLIC_SITE_TITLE` | サイトタイトル（メタ情報に使用） |
| `NEXT_PUBLIC_GTM_ID` | Google Tag Manager のコンテナ ID |
| `AMAZON_CREATORS_API_CLIENT_ID` | （任意）Amazon Creators API の Credential ID。Amazonアフィリエイトカードの画像・価格表示に使用 |
| `AMAZON_CREATORS_API_CLIENT_SECRET` | （任意）Amazon Creators API の Credential Secret |
| `AMAZON_CREATORS_API_PARTNER_TAG` | （任意）Amazonアソシエイトのパートナータグ |

`AMAZON_CREATORS_API_*` は未設定でもビルドは通り、記事中のAmazonリンクはPRバッジのみの簡易カードで表示される（詳細は「Amazonアフィリエイトカード」節）。旧Product Advertising API (PA-API) は廃止済みのため使用していない。

VRT の結果を S3 に publish する際は、`.envrc` の AWS 認証情報（`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`）とリージョン（`AWS_REGION=ap-northeast-1`）も必要。

### 画像・フォント

OGP 画像の生成に以下のファイルが必要。

| ファイルパス | 内容 |
|---|---|
| `public/logo.png` | ロゴ画像（PNG） |
| `public/fonts/NotoSansJP-Bold.ttf` | [Google Fonts](https://fonts.google.com/noto/specimen/Noto+Sans+JP) から Noto Sans JP の Bold をダウンロード |

## コマンド

```bash
pnpm dev            # 開発サーバー（http://localhost:3000）
pnpm build          # generate-ogp → fetch-amazon-products → next build（out/ に静的出力）
pnpm lint           # ESLint（eslint.config.mjs）
pnpm generate-ogp   # OGP画像の生成
pnpm fetch-amazon-products  # Amazonアフィリエイトカードの商品データ取得
pnpm test           # Playwright でスクリーンショットを撮影（VRT用）
pnpm vrt            # reg-suit で画像差分を比較
```

## ディレクトリ構成

```
src/
├── app/
│   ├── page.tsx              # 記事一覧（1ページ目）
│   ├── page/[pageNum]/       # 記事一覧（2ページ目以降）
│   ├── [postId]/             # 記事詳細
│   ├── about/                # ADNKDNとは
│   ├── feed.xml/route.ts     # RSS2フィード
│   ├── layout.tsx            # 共通レイアウト（ヘッダー・フッター・GTM）
│   └── globals.css           # Tailwind + 記事本文のスタイル
├── components/               # Pagination / FooterAboutLink / AmazonProductCard
└── libs/
    ├── microcms.ts           # microCMS クライアントと記事取得
    ├── amazonLink.ts         # Amazonリンク判定・ASIN抽出
    ├── amazonProductCache.ts # data/amazon-products.jsonの参照
    ├── analytics.js          # GTM の埋め込み
    └── gtm.ts                # pageview イベントの送信
scripts/
├── generate-ogp.ts           # OGP画像生成スクリプト
└── fetch-amazon-products.ts  # Amazon商品データ取得スクリプト
data/
└── amazon-products.json      # 取得済みAmazon商品データのキャッシュ（コミット対象）
```

### 記事の取得

記事の取得はすべて `src/libs/microcms.ts` を経由する。用途に応じて 3 つを使い分ける。

- `getList(queries)` — 一覧用に 10 件取得。**表示確認のため意図的に 3 秒の遅延を入れてある**
- `getAllContents()` — limit / offset を再帰的に辿って全記事を取得。静的パス生成・RSS・OGP 生成で使用
- `getDetail(contentId)` — 記事詳細を取得

記事本文は microCMS から HTML 文字列で返ってくるため、`html-react-parser` でそのまま描画している。

### ページネーション

1 ページあたりの件数 `PER_PAGE = 10` は `src/app/page/[pageNum]/page.tsx` と `src/components/pagination.tsx` の**両方に定義されている**ので、変更する場合は両方を修正すること。

### スタイル

Tailwind CSS を使用。ただし microCMS 由来の HTML には class を付けられないため、記事本文は `src/app/globals.css` の `.em-layout-post-body` 配下の要素セレクタに `@apply` を当てて整形している。**記事本文の見た目を変える場合は `globals.css` を編集する。** 例外として、microCMS のカスタムclass（新リッチエディタのみ）で付けた `em-cite`（引用の出典）にはクラスセレクタでスタイルを当てている。

ダークモードは `prefers-color-scheme` + CSS 変数 + Tailwind の `dark:` を併用。コンテンツ幅は `w-contentwidth`（40rem）で統一している。

## OGP画像の生成

記事ごとの OGP 画像をビルド前に自動生成する（`satori` + `@resvg/resvg-js`）。生成された画像は `public/ogp/` に `{記事ID}.png` として保存され、各ページのメタ情報から参照される。タイトルなしの `default.png` はトップページと about ページが使用する。

```bash
# 未生成のOGP画像だけ生成（新規記事のみ）
pnpm generate-ogp

# デザイン変更後などに全件再生成
pnpm generate-ogp --force

# 任意のタイトルでプレビュー画像を1枚だけ生成（public/ogp/preview.png）
pnpm generate-ogp --title "タイトルのテスト"
```

`pnpm build` 時に自動的に先に実行される。**既存の画像はスキップされる**ため、デザインを変更したときは `--force` を付けること。

## Amazonアフィリエイトカード

記事本文中の通常のAmazonリンク（`amazon.co.jp` / `amzn.to` など）を、画像・価格付きのリッチなカード表示に自動変換する。CMS側での特別な記法は不要——普段どおりリンクを貼るだけでよい。

```bash
pnpm fetch-amazon-products          # 未取得のASINだけ商品データを取得
pnpm fetch-amazon-products --force  # 全件再取得
```

`pnpm build` 時に自動的に先に実行され、結果は `data/amazon-products.json` にコミットされる。商品データの取得には Amazon **Creators API**（OAuth2 + REST。旧PA-APIは廃止済み）を使用する。`AMAZON_CREATORS_API_CLIENT_ID` / `AMAZON_CREATORS_API_CLIENT_SECRET` / `AMAZON_CREATORS_API_PARTNER_TAG` が未設定、または個別の商品取得に失敗した場合もビルドは失敗せず、該当リンクは画像・価格なしの簡易カードにフォールバックする。どちらの状態でも「PR」バッジは必ず表示される。

## ブログ文体スキル

既存記事から抽出した文体で記事を書くための Claude Code スキルです（`.claude/skills/blog-style/`）。Claude Code で「ブログ書きたい」「この下書き直して」などと頼むと起動します。

| モード | 何をするか |
|---|---|
| A リライト・推敲 | 書きかけの下書きを、語尾・語順・改行の粒度で整える |
| B メモから下書き | ネタやメモから記事の型と構成案を出し、合意してから本文を書く |
| C タイトル・構成案 | タイトル5案と構成2案だけを出す（本文は書かない） |

文体の記述そのものは `.claude/skills/blog-style/references/` にあります（文体ガイド・構成テンプレート・文例集・microCMS向けHTML変換表）。

### コマンド

```bash
# microCMS から記事本文を取得し、Markdown に変換して .blog-corpus/ に保存
pnpm fetch-corpus

# .blog-corpus/ を解析して文体の統計（文字数・一文の長さ・文末比率・見出し）を出す
pnpm analyze-style

# 上記スクリプトが使う HTML→Markdown 変換と文体解析ロジックのユニットテスト
pnpm test:unit
```

記事が増えたら `pnpm fetch-corpus && pnpm analyze-style` を実行し、出力を見ながら `references/` を見直します。
## Visual Regression Test

Playwright でスクリーンショットを撮り、[reg-suit](https://github.com/reg-viz/reg-suit) で差分を検出する。期待画像は S3（`eedamame-reg-suit`）に保存される。

**GitHub Actions には組み込んでおらず、手元で実行する。** PR のブランチで実行すると、その PR に結果がコメントされる（main で実行した場合、コメント先の PR はない）。

**開発サーバーを起動した状態**で実行する（`src/app/toppage.spec.ts` が `http://localhost:3000/` に直接アクセスするため）。

```bash
pnpm dev            # 別ターミナルで起動しておく
pnpm test           # __screenshots__/ にスクリーンショットを保存
pnpm vrt            # 期待画像と比較
```

## デプロイ

Cloudflare 側でビルド・配信している。以前は GitHub Actions から SSH / rsync でデプロイしていたが、現在は使っていないためワークフローは削除した。記事の追加・修正は microCMS 側で行うため、このリポジトリでは扱わない。

## Node.js のバージョン

`.node-version` と `mise.toml` の両方で 26.14.0 を指定している。Cloudflare のビルドは `.node-version` を読むため、本番と手元のバージョンがそろう。
