# ブログ文体スキル `blog-style` 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** days_eedamame の全86記事から書き手のクセを抽出し、リライト・下書き生成・タイトル提案を「その人が書いたように」行う Claude Code スキルを作る。

**Architecture:** microCMS API から記事を取得して Markdown 化したコーパスを `.blog-corpus/`（git 管理外）に置き、定量集計と定性読解の двух段構えで文体を言語化する。成果物は `.claude/skills/blog-style/` 配下の SKILL.md と4つの参照ファイル。スキル実行時は API を叩かず、静的な参照ファイルだけを読む。

**Tech Stack:** TypeScript / tsx / Node v26（mise 管理）/ pnpm / microcms-js-sdk / node:test

**Spec:** `docs/superpowers/specs/2026-09-20-blog-style-skill-design.md`

## Global Constraints

- 分析対象は全86記事をフラットに扱う。時期による重み付けはしない。
- スキルの既定出力は Markdown。microCMS HTML への変換は明示的に要求されたときのみ。
- 本文の捏造は禁止。メモにない体験・感想・書籍の内容を書き足さない。不足は質問するか `[要確認]` を残す。
- コーパス（`.blog-corpus/`）は git 管理外。`.env.local` があれば再取得できる派生データとして扱う。
- コミットメッセージは日本語の平文（`feat:` などの接頭辞は付けない。既存履歴の流儀に合わせる）。末尾に `Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>` を入れる。
- Node はリポジトリの mise 設定（v26）を使う。シェルで mise が有効でない場合は `mise exec -- pnpm ...` の形で実行する。このワークツリーでは `mise trust` 実行済み。
- ワークツリーには `.env.local` が無い。Task 2 の最初に本体チェックアウトからコピーする（`.gitignore` 済みなのでコミットされない）。
- 既存の `scripts/generate-ogp.ts` の流儀に合わせる: `dotenv` の `config({ path: '.env.local', override: false })` をファイル先頭で呼び、`src/libs/microcms` の関数を再利用する。

---

### Task 1: HTML → Markdown 変換モジュール

microCMS のリッチエディタ HTML を Markdown に落とす純粋関数。`<br>` の使い方自体が分析対象なので、改行情報を失わないことが要件。

**Files:**
- Create: `scripts/lib/html-to-markdown.ts`
- Test: `scripts/lib/html-to-markdown.test.ts`
- Modify: `package.json`（`test:unit` スクリプトを追加）

**Interfaces:**
- Consumes: なし
- Produces: `export function htmlToMarkdown(html: string): string`

- [ ] **Step 1: `package.json` に単体テスト用スクリプトを追加**

`scripts` セクションに1行追加する（既存の `"test": "npx playwright test"` はそのまま残す）。

```json
"test:unit": "node --import tsx --test \"scripts/lib/*.test.ts\"",
```

- [ ] **Step 2: 失敗するテストを書く**

`scripts/lib/html-to-markdown.test.ts` を作る。

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { htmlToMarkdown } from "./html-to-markdown";

test("段落は空行で区切る", () => {
  assert.equal(htmlToMarkdown("<p>一文目。</p><p>二文目。</p>"), "一文目。\n\n二文目。");
});

test("br は改行として残す", () => {
  assert.equal(htmlToMarkdown("<p>一行目<br>二行目</p>"), "一行目\n二行目");
});

test("h2 は ## に変換し id は捨てる", () => {
  assert.equal(htmlToMarkdown('<h2 id="h547970fba5">見出し</h2>'), "## 見出し");
});

test("blockquote は各行に > を付ける", () => {
  assert.equal(
    htmlToMarkdown("<blockquote>「どうですか」<br>「大丈夫です」</blockquote>"),
    "> 「どうですか」\n> 「大丈夫です」"
  );
});

test("img は Markdown 画像記法にする", () => {
  assert.equal(
    htmlToMarkdown('<img src="https://example.com/a.png" alt="">'),
    "![](https://example.com/a.png)"
  );
});

test("段落内の img も変換する", () => {
  assert.equal(
    htmlToMarkdown('<p>前<br><img src="https://example.com/b.png" alt="図"><br>後</p>'),
    "前\n![図](https://example.com/b.png)\n後"
  );
});

test("実体参照を戻す", () => {
  assert.equal(htmlToMarkdown("<p>a&nbsp;b &amp; c &lt;d&gt;</p>"), "a b & c <d>");
});

test("リンクは Markdown リンクにする", () => {
  assert.equal(
    htmlToMarkdown('<p><a href="https://example.com">例</a></p>'),
    "[例](https://example.com)"
  );
});

test("リストは - に変換する", () => {
  assert.equal(htmlToMarkdown("<ul><li>一つ</li><li>二つ</li></ul>"), "- 一つ\n- 二つ");
});

test("強調は ** と * に変換する", () => {
  assert.equal(
    htmlToMarkdown("<p><strong>太字</strong>と<em>斜体</em></p>"),
    "**太字**と*斜体*"
  );
});

test("空白だけの段落は落とす", () => {
  assert.equal(htmlToMarkdown("<p>&nbsp;</p><p>本文</p>"), "本文");
});
```

- [ ] **Step 3: テストを実行して失敗を確認**

```bash
pnpm test:unit
```

Expected: FAIL（`Cannot find module './html-to-markdown'`）

- [ ] **Step 4: 実装を書く**

`scripts/lib/html-to-markdown.ts` を作る。

```ts
function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function imgToMarkdown(tag: string): string {
  const src = /src="([^"]*)"/i.exec(tag)?.[1] ?? "";
  const alt = /alt="([^"]*)"/i.exec(tag)?.[1] ?? "";
  return `![${alt}](${src})`;
}

function inline(html: string): string {
  const converted = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<img\b[^>]*>/gi, (tag) => imgToMarkdown(tag))
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, "[$2]($1)")
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, "**$2**")
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, "*$2*")
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, "`$1`")
    .replace(/<[^>]+>/g, "");

  return decodeEntities(converted)
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n");
}

function listToMarkdown(tag: string, body: string): string {
  const items = [...body.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((m) =>
    inline(m[1]).trim()
  );
  return items
    .map((item, i) => (tag === "ol" ? `${i + 1}. ${item}` : `- ${item}`))
    .join("\n");
}

export function htmlToMarkdown(html: string): string {
  const blocks: string[] = [];
  const pattern = /<(p|h2|h3|h4|blockquote|ul|ol)\b[^>]*>([\s\S]*?)<\/\1>|(<img\b[^>]*>)/gi;

  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    if (match[3]) {
      blocks.push(imgToMarkdown(match[3]));
      continue;
    }

    const tag = match[1].toLowerCase();
    const body = match[2];

    if (tag === "h2") blocks.push(`## ${inline(body).trim()}`);
    else if (tag === "h3") blocks.push(`### ${inline(body).trim()}`);
    else if (tag === "h4") blocks.push(`#### ${inline(body).trim()}`);
    else if (tag === "blockquote") {
      blocks.push(
        inline(body)
          .trim()
          .split("\n")
          .map((line) => `> ${line}`)
          .join("\n")
      );
    } else if (tag === "ul" || tag === "ol") blocks.push(listToMarkdown(tag, body));
    else blocks.push(inline(body));
  }

  return blocks
    .map((block) => block.trim())
    .filter((block) => block.length > 0)
    .join("\n\n");
}
```

- [ ] **Step 5: テストを実行して通過を確認**

```bash
pnpm test:unit
```

Expected: PASS（11テストすべて）

- [ ] **Step 6: コミット**

```bash
git add scripts/lib/html-to-markdown.ts scripts/lib/html-to-markdown.test.ts package.json
git commit -m "microCMSのHTMLをMarkdownに変換するモジュールを追加

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 2: コーパス取得スクリプト

全86記事を取得して `.blog-corpus/` に Markdown で保存し、あわせて `index.json` を出す。

**Files:**
- Create: `scripts/fetch-blog-corpus.ts`
- Modify: `.gitignore`、`package.json`
- Test: なし（ネットワーク I/O が主。検証は実行結果の確認で行う）

**Interfaces:**
- Consumes: `htmlToMarkdown(html: string): string`（Task 1）、`getAllContents()` と `type Blog`（`src/libs/microcms`）
- Produces: `.blog-corpus/YYYY-MM-DD-{id}.md` 86件と `.blog-corpus/index.json`。index.json の各要素は `{ id: string; title: string; publishedAt: string; file: string; chars: number; headings: number }`

- [ ] **Step 1: `.env.local` をワークツリーにコピー**

ワークツリーには `.env.local` が無いため、本体チェックアウトからコピーする。`.gitignore` 済みなのでコミットされない。

```bash
cp /Users/hiroaki/src/github.com/eedamame/days_eedamame/.env.local .env.local
```

- [ ] **Step 2: `.gitignore` にコーパスの保管先を追加**

`# local env files` ブロックの下あたりに追記する。

```
# blog corpus (再取得可能な派生データ)
/.blog-corpus
```

- [ ] **Step 3: 取得スクリプトを書く**

`scripts/fetch-blog-corpus.ts` を作る。

```ts
import { config } from "dotenv";
config({ path: ".env.local", override: false });

import fs from "fs";
import path from "path";
import { getAllContents, type Blog } from "../src/libs/microcms";
import { htmlToMarkdown } from "./lib/html-to-markdown";

const OUT_DIR = path.join(process.cwd(), ".blog-corpus");

type IndexEntry = {
  id: string;
  title: string;
  publishedAt: string;
  file: string;
  chars: number;
  headings: number;
};

async function main(): Promise<void> {
  const posts: Blog[] = await getAllContents();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const index: IndexEntry[] = posts.map((post) => {
    const body = htmlToMarkdown(post.content);
    const publishedAt = post.publishedAt ?? post.createdAt;
    const file = `${publishedAt.slice(0, 10)}-${post.id}.md`;
    const frontmatter = [
      "---",
      `id: ${post.id}`,
      `title: ${JSON.stringify(post.title)}`,
      `publishedAt: ${publishedAt}`,
      "---",
    ].join("\n");

    fs.writeFileSync(path.join(OUT_DIR, file), `${frontmatter}\n\n${body}\n`, "utf8");

    return {
      id: post.id,
      title: post.title,
      publishedAt,
      file,
      chars: body.replace(/\s/g, "").length,
      headings: (body.match(/^## /gm) ?? []).length,
    };
  });

  index.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  fs.writeFileSync(
    path.join(OUT_DIR, "index.json"),
    `${JSON.stringify(index, null, 2)}\n`,
    "utf8"
  );

  console.log(`saved ${index.length} posts to ${OUT_DIR}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
```

- [ ] **Step 4: `package.json` に実行スクリプトを追加**

```json
"fetch-corpus": "tsx scripts/fetch-blog-corpus.ts",
```

- [ ] **Step 5: 実行して86件取得できることを確認**

```bash
pnpm fetch-corpus && ls .blog-corpus/*.md | wc -l
```

Expected: `saved 86 posts to ...` と出力され、ファイル数が `86`

- [ ] **Step 6: 変換結果を目視確認**

```bash
sed -n '1,40p' .blog-corpus/2026-08-11-how-i-decided-about-progress.md
```

Expected: frontmatter の後に本文。`## 聞いても出てこなかった` のような見出し、`> 「どうですか」` の引用、`![](https://images.microcms-assets.io/...)` の画像が正しく出ている。HTML タグが残っていたら Task 1 のテストケースを追加して直す。

- [ ] **Step 7: コミット**

```bash
git add scripts/fetch-blog-corpus.ts package.json .gitignore
git commit -m "ブログ記事コーパスの取得スクリプトを追加

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 3: 文体の定量集計

印象論を避けるため、先に数字を取る。文末表現の分類と文分割は純粋関数にしてテストする。

**Files:**
- Create: `scripts/lib/style-metrics.ts`
- Test: `scripts/lib/style-metrics.test.ts`
- Create: `scripts/analyze-blog-style.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: `.blog-corpus/*.md` と `.blog-corpus/index.json`（Task 2）
- Produces:
  - `export type Ending = "hedge" | "thought" | "polite" | "noun" | "assertive" | "other"`
  - `export function splitSentences(text: string): string[]`
  - `export function classifyEnding(sentence: string): Ending`
  - `.blog-corpus/metrics.json`

- [ ] **Step 1: 失敗するテストを書く**

`scripts/lib/style-metrics.test.ts` を作る。

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { splitSentences, classifyEnding } from "./style-metrics";

test("句点で文を分割する", () => {
  assert.deepEqual(splitSentences("一文目。二文目。"), ["一文目。", "二文目。"]);
});

test("改行でも文を分割する", () => {
  assert.deepEqual(splitSentences("改行で\n区切る"), ["改行で", "区切る"]);
});

test("空行は落とす", () => {
  assert.deepEqual(splitSentences("本文。\n\n\n次。"), ["本文。", "次。"]);
});

test("見出し行と引用行は除外する", () => {
  assert.deepEqual(splitSentences("## 見出し\n本文。\n> 引用"), ["本文。"]);
});

test("かな・気がする は推量に分類する", () => {
  assert.equal(classifyEnding("手札をひとつ手に入れられたかな。"), "hedge");
  assert.equal(classifyEnding("他に適用できるやり方ではない気がしている。"), "hedge");
  assert.equal(classifyEnding("大きいかも。"), "hedge");
});

test("と思う は思考に分類する", () => {
  assert.equal(classifyEnding("ひとつの手だとは思う。"), "thought");
  assert.equal(classifyEnding("流れになっていたように感じた。"), "thought");
});

test("です・ます は丁寧に分類する", () => {
  assert.equal(classifyEnding("面白いですね。"), "polite");
  assert.equal(classifyEnding("やってる人は多そうです。"), "polite");
});

test("漢字・カタカナ止まりは体言止めに分類する", () => {
  assert.equal(classifyEnding("高そうだと感じたときの候補策。"), "noun");
  assert.equal(classifyEnding("半分メモ・半分質問みたいな感じのメモ。"), "noun");
});

test("その他の常体は断定に分類する", () => {
  assert.equal(classifyEnding("やり方を変えてみた。"), "assertive");
  assert.equal(classifyEnding("こちらが先にやってしまう。"), "assertive");
});
```

- [ ] **Step 2: テストを実行して失敗を確認**

```bash
pnpm test:unit
```

Expected: FAIL（`Cannot find module './style-metrics'`）

- [ ] **Step 3: 実装を書く**

`scripts/lib/style-metrics.ts` を作る。判定は上から順に当てる。順序に意味があるので入れ替えないこと。

```ts
export type Ending = "hedge" | "thought" | "polite" | "noun" | "assertive" | "other";

export function splitSentences(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .filter((line) => !/^(#{1,4} |> |- |\d+\. |!\[)/.test(line))
    .flatMap((line) => line.split(/(?<=[。！？])/))
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

export function classifyEnding(sentence: string): Ending {
  const body = sentence.replace(/[。！？]+$/, "").replace(/[ねよな]$/, "");

  if (/(かな|かなあ|かも|かもしれない|だろう|でしょう|気がする|気がした|気がしている|気がしていた|ような気がする)$/.test(body)) {
    return "hedge";
  }
  if (/(と思う|と思った|と思っている|感じる|感じた)$/.test(body)) {
    return "thought";
  }
  if (/(です|ます|ました|でした|ません|ましょう)$/.test(body)) {
    return "polite";
  }
  if (/[一-龠ァ-ヴーA-Za-z0-9]$/.test(body)) {
    return "noun";
  }
  if (/[ぁ-ん]$/.test(body)) {
    return "assertive";
  }
  return "other";
}
```

- [ ] **Step 4: テストを実行して通過を確認**

```bash
pnpm test:unit
```

Expected: PASS（Task 1 の11件と合わせて20件）

- [ ] **Step 5: 集計スクリプトを書く**

`scripts/analyze-blog-style.ts` を作る。

```ts
import fs from "fs";
import path from "path";
import { splitSentences, classifyEnding, type Ending } from "./lib/style-metrics";

const CORPUS_DIR = path.join(process.cwd(), ".blog-corpus");

type IndexEntry = { id: string; title: string; publishedAt: string; file: string };

function stripFrontmatter(raw: string): string {
  return raw.replace(/^---\n[\s\S]*?\n---\n/, "");
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
}

function main(): void {
  const index: IndexEntry[] = JSON.parse(
    fs.readFileSync(path.join(CORPUS_DIR, "index.json"), "utf8")
  );

  const endings: Record<Ending, number> = {
    hedge: 0,
    thought: 0,
    polite: 0,
    noun: 0,
    assertive: 0,
    other: 0,
  };
  const charsPerPost: number[] = [];
  const sentenceLengths: number[] = [];
  const headingCounts: number[] = [];
  let blockquotePosts = 0;
  let imagePosts = 0;
  let listPosts = 0;

  for (const entry of index) {
    const body = stripFrontmatter(
      fs.readFileSync(path.join(CORPUS_DIR, entry.file), "utf8")
    );
    charsPerPost.push(body.replace(/\s/g, "").length);
    headingCounts.push((body.match(/^## /gm) ?? []).length);
    if (/^> /m.test(body)) blockquotePosts += 1;
    if (/!\[/.test(body)) imagePosts += 1;
    if (/^- /m.test(body)) listPosts += 1;

    for (const sentence of splitSentences(body)) {
      sentenceLengths.push(sentence.length);
      endings[classifyEnding(sentence)] += 1;
    }
  }

  const totalSentences = sentenceLengths.length;
  const metrics = {
    postCount: index.length,
    charsPerPost: {
      min: Math.min(...charsPerPost),
      median: percentile(charsPerPost, 0.5),
      p90: percentile(charsPerPost, 0.9),
      max: Math.max(...charsPerPost),
    },
    sentenceLength: {
      median: percentile(sentenceLengths, 0.5),
      p90: percentile(sentenceLengths, 0.9),
      max: Math.max(...sentenceLengths),
    },
    sentencesPerPost: Math.round(totalSentences / index.length),
    endingRatio: Object.fromEntries(
      (Object.keys(endings) as Ending[]).map((key) => [
        key,
        Number(((endings[key] / totalSentences) * 100).toFixed(1)),
      ])
    ),
    headings: {
      median: percentile(headingCounts, 0.5),
      max: Math.max(...headingCounts),
      headlessRate: Number(
        ((headingCounts.filter((n) => n === 0).length / index.length) * 100).toFixed(1)
      ),
    },
    elementRate: {
      blockquote: Number(((blockquotePosts / index.length) * 100).toFixed(1)),
      image: Number(((imagePosts / index.length) * 100).toFixed(1)),
      list: Number(((listPosts / index.length) * 100).toFixed(1)),
    },
    titles: index.map((entry) => entry.title),
  };

  fs.writeFileSync(
    path.join(CORPUS_DIR, "metrics.json"),
    `${JSON.stringify(metrics, null, 2)}\n`,
    "utf8"
  );
  console.log(JSON.stringify({ ...metrics, titles: undefined }, null, 2));
}

main();
```

- [ ] **Step 6: `package.json` に実行スクリプトを追加**

```json
"analyze-style": "tsx scripts/analyze-blog-style.ts",
```

- [ ] **Step 7: 実行して数字を確認**

```bash
pnpm analyze-style
```

Expected: `postCount: 86`、文末比率の合計がほぼ100、`sentenceLength.median` が妥当な値（数十文字）。`other` が20%を超えるようなら `classifyEnding` の分類が粗すぎるので、実際の文例をいくつか出して判定条件とテストを追加する。

- [ ] **Step 8: コミット**

```bash
git add scripts/lib/style-metrics.ts scripts/lib/style-metrics.test.ts scripts/analyze-blog-style.ts package.json
git commit -m "文体の定量集計スクリプトを追加

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 4: 定性読解と観察メモ

数字に出ない特徴を拾う。全86件を読み切ることがこのタスクの本体。

**Files:**
- Create: `docs/superpowers/notes/2026-09-20-style-observations.md`
- Read: `.blog-corpus/*.md` 全件、`.blog-corpus/metrics.json`

**Interfaces:**
- Consumes: Task 2 のコーパス、Task 3 の `metrics.json`
- Produces: 観察メモ。Task 5・6 はこのメモだけを材料にガイドを書けること（つまりメモに実例の引用が入っていること）

- [ ] **Step 1: 数字を頭に入れる**

```bash
cat .blog-corpus/metrics.json | head -60
```

- [ ] **Step 2: 10件ずつ読む（9バッチ）**

`.blog-corpus/index.json` の並び順で10件ずつ読む。各バッチで以下の軸について、**必ず記事からの短い引用を添えて**メモを書きためる。

1. 導入の入り方（何行目から本題に入るか、前置きの型）
2. 話の展開（体験 → 気づき の順序、脱線の扱い方）
3. 締め方（言い切るか、余韻を残すか、次につなげるか）
4. 自分の意見の置き方（断定を避ける手つき、自分を疑う一段が入る位置）
5. 固有名詞・引用・画像の使い方
6. 読者との距離感（呼びかけの有無、常体と敬体の混ざり方）
7. 記号の使い方（`〜`、`...`、`？`、全角空白、絵文字の有無）

- [ ] **Step 3: 記事タイプを分類する**

全86件を4〜6個の型に分類し、各型の件数と代表記事 id を記録する。仮説として「読書感想」「仕事の気づき」「日記・雑記」「イベント・展示・映画」があるが、実際の分布で決めること。

- [ ] **Step 4: 観察メモを書く**

`docs/superpowers/notes/2026-09-20-style-observations.md` に統合する。構成は次の通り。

```markdown
# 文体観察メモ（全86記事）

## 定量サマリ
（metrics.json の主要な数字と、そこから言えること）

## 記事タイプの分布
（型ごとの件数・代表記事）

## 観察（軸ごと）
### 導入の入り方
- 観察: ...
  - 例: 「...」（2026-08-11-how-i-decided-about-progress）
（以下、7軸すべてについて同じ形式）

## 迷ったところ・判断がつかなかったところ
（サンプルが少なく一般化できなかった点を正直に書く）
```

- [ ] **Step 5: 網羅を確認**

```bash
grep -o -E '[0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z0-9_-]+' docs/superpowers/notes/2026-09-20-style-observations.md | sort -u | wc -l
```

Expected: 引用元として20件以上の異なる記事が挙がっていること（全件読んだうえで代表例を引いている証拠）。少なければ観察が一部の記事に偏っているので読み直す。

- [ ] **Step 6: コミット**

```bash
git add docs/superpowers/notes/2026-09-20-style-observations.md
git commit -m "全86記事の文体観察メモを追加

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 5: スタイルガイドと見本集

観察メモを、スキルが実行時に読む参照ファイルに落とす。

**Files:**
- Create: `.claude/skills/blog-style/references/style-guide.md`
- Create: `.claude/skills/blog-style/references/examples.md`

**Interfaces:**
- Consumes: Task 4 の観察メモ、Task 3 の metrics.json
- Produces: SKILL.md（Task 8）が読む参照ファイル2本

- [ ] **Step 1: `style-guide.md` を書く**

各ルールを必ず「規則 → 実記事からの実例 → やりすぎた場合の例」の3点セットで書く。抽象的な指示だけでは再現できないため、実例のない規則は書かない。

含めるセクション:
- 文の長さとリズム（中央値・p90 の数字を明記）
- 改行の入れ方（一文一行か段落でまとめるか。microCMS の `<br>` 運用に直結する）
- 文末表現の配分（Task 3 の比率を明記。「推量 N%・断定 N%」のように数字で示し、断定ばかりにも推量ばかりにもしない指針を書く）
- 常体と敬体の混ざり方
- 自分を疑う一段の置き方
- 固有名詞・引用・画像の使い方
- 記号と表記のクセ（`〜`、`...`、全角空白、漢字をひらく/とじる語の一覧）
- 避けるべき書き方（この書き手が使わない語彙・言い回し。一般的な AI 文体の特徴で本人が使わないものを明示する）

各ルールの見出しは命令形にせず、観察の記述として書くこと（「〜している」「〜が多い」）。スキルはこれを参照して真似る。

- [ ] **Step 2: `examples.md` を書く**

パターン別に実記事からの抜粋を並べる。1抜粋あたり3〜10行、出典の記事 id を必ず添える。

含めるパターン:
- 導入（型ごとに2例ずつ）
- 体験の描写（会話の引用を含むもの）
- 気づきの言語化
- 自分を疑う一段
- 締め（言い切り／余韻／次につなげる、各2例）

- [ ] **Step 3: 実例の出典を検証**

```bash
grep -o -E '[0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z0-9_-]+' .claude/skills/blog-style/references/examples.md | sort -u | while read -r f; do test -f ".blog-corpus/$f.md" || echo "MISSING: $f"; done
```

Expected: 出力なし（すべての出典が実在する記事）。`MISSING` が出たら引用を捏造しているので、該当箇所を実在の記事から取り直す。

- [ ] **Step 4: コミット**

```bash
git add .claude/skills/blog-style/references/style-guide.md .claude/skills/blog-style/references/examples.md
git commit -m "スタイルガイドと文例集を追加

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 6: 記事タイプ別の構成テンプレート

**Files:**
- Create: `.claude/skills/blog-style/references/structure-patterns.md`

**Interfaces:**
- Consumes: Task 4 の記事タイプ分類
- Produces: SKILL.md のモードB・モードCが読む参照ファイル

- [ ] **Step 1: 型ごとのテンプレートを書く**

Task 4 で確定した型ごとに、次を書く。

- その型の見分け方（どんなネタが来たらこの型か）
- 典型的な流れ（導入 → ... → 締め）を、実記事2本の実際の構成をなぞる形で
- 見出しを付けるか付けないか（Task 3 の `headlessRate` を根拠に）
- 分量の目安（その型の記事の文字数中央値）

- [ ] **Step 2: タイトルの型を書く**

`.blog-corpus/index.json` の86件のタイトルを分類し、型ごとに件数と実例5つを挙げる。

```bash
cat .blog-corpus/index.json | grep '"title"' | sed 's/.*"title": //'
```

含める観点: 「〜を読んだ」のような行為の報告型、問いかけ型、気づきの言い切り型、日付のみ型、その他。モードCで案を出すとき、この分布に沿って型を散らすための材料になる。

- [ ] **Step 3: コミット**

```bash
git add .claude/skills/blog-style/references/structure-patterns.md
git commit -m "記事タイプ別の構成テンプレートを追加

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 7: microCMS HTML 変換ルール

**Files:**
- Create: `.claude/skills/blog-style/references/microcms-html.md`

**Interfaces:**
- Consumes: `.blog-corpus/` の元 HTML 構造の知識（Task 2 で確認済み）
- Produces: SKILL.md の HTML 化ステップが読む参照ファイル

- [ ] **Step 1: 変換ルールを書く**

Markdown → microCMS HTML の対応表を書く。

| Markdown | microCMS HTML |
|---|---|
| 段落 | `<p>...</p>` |
| 段落内の改行 | `<br>` |
| `## 見出し` | `<h2>見出し</h2>`（id は付けない） |
| `> 引用` | `<blockquote>...</blockquote>`（複数行は `<br>` でつなぐ） |
| `![alt](url)` | `<img src="url" alt="alt">` |
| `[text](url)` | `<a href="url">text</a>` |
| `**強調**` | `<strong>強調</strong>` |
| `- 項目` | `<ul><li>項目</li></ul>` |

あわせて次を明記する。

- `<h2>` の `id`（既存記事の `h547970fba5` 形式）は microCMS 側が生成するものとみなし、出力には付けない
- 空行相当の間合いが必要なときに既存記事が `&nbsp;` を使っていること（実際の使用頻度を `.blog-corpus` の元記事から確認して書く）
- 貼り付け先は microCMS 管理画面のリッチエディタの HTML 入力

- [ ] **Step 2: id 自動付与の挙動を確認する手順を書く**

ドキュメント末尾に「初回のみ確認すること」として次を書く。実際に一度貼り付けて `<h2>` に id が振られるか確認し、振られなければこのファイルに「id は手で付ける必要がある／不要」を追記する。この確認は書き手本人が管理画面で行う。

- [ ] **Step 3: コミット**

```bash
git add .claude/skills/blog-style/references/microcms-html.md
git commit -m "microCMS向けHTML変換ルールを追加

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 8: SKILL.md

スキル本体。モード判定と、参照ファイルの出し分けを担う。

**Files:**
- Create: `.claude/skills/blog-style/SKILL.md`
- Modify: `README.md`（使い方を1セクション追加）

**Interfaces:**
- Consumes: Task 5・6・7 の参照ファイル4本
- Produces: `/blog-style` として呼べるスキル

- [ ] **Step 1: frontmatter を書く**

```markdown
---
name: blog-style
description: days_eedamame のブログ記事を書くとき使う。下書きのリライト・推敲、メモからの下書き生成、タイトルと構成案の提案を、既存86記事から抽出した書き手の文体で行う。「ブログを書きたい」「この下書きを自分っぽく直して」「タイトル案を出して」「記事にして」などで発火する。Use when writing, rewriting, or polishing a blog post for days_eedamame.
---
```

- [ ] **Step 2: 本体を書く**

次の構成で書く。参照ファイルの読み込みは「必要なときだけ」にすること（毎回4本すべて読ませない）。

```markdown
## 最初にやること

1. どのモードか判定する。曖昧なら書き手に聞く。
   - 下書きがある → モードA（リライト・推敲）
   - ネタ・メモだけ → モードB（下書き生成）
   - タイトルや構成だけ欲しい → モードC
2. `references/style-guide.md` を読む（全モード共通）

## 守ること（全モード共通）

- 主張と事実を変えない。書かれていないことを足さない。
- 体験・感想・書籍や作品の内容を創作しない。足りない情報は質問するか `[要確認]` を残す。
- 文字数を水増ししない。短い記事は短いままでよい。
- 既に書き手らしい部分には手を入れない。

## モードA: リライト・推敲
（触ってよい範囲: 語尾・語順・段落分け・改行位置・冗長表現。出力: 整えた全文 Markdown + 主な変更点の箇条書き）

## モードB: メモから下書き
（`references/structure-patterns.md` も読む。構成案を先に出して合意を取ってから本文を書く）

## モードC: タイトル・構成案
（`references/structure-patterns.md` のタイトル型に沿って5案。構成は2案、それぞれ狙いを一行）

## 最後に: 気づき
本文は直さず、別枠で3〜5点だけ指摘する。同じ言い回しの重複、冗長な一文、締めが弱い箇所など。採否は書き手が決める。

## HTML 化
「HTML にして」と言われたときだけ `references/microcms-html.md` を読んで変換する。それ以外では HTML を出さない。

## スタイルガイドの更新
記事が増えたら次を実行してから、スタイルガイドを見直す。

    pnpm fetch-corpus && pnpm analyze-style
```

- [ ] **Step 3: 参照ファイルの相対パスが正しいか確認**

```bash
grep -o -E 'references/[a-z-]+\.md' .claude/skills/blog-style/SKILL.md | sort -u | while read -r f; do test -f ".claude/skills/blog-style/$f" || echo "MISSING: $f"; done
```

Expected: 出力なし

- [ ] **Step 4: README に使い方を追記**

`## OGP画像の生成` の後に `## ブログ文体スキル` セクションを足し、スキルの3モードと `pnpm fetch-corpus` / `pnpm analyze-style` / `pnpm test:unit` の役割を数行で書く。

- [ ] **Step 5: コミット**

```bash
git add .claude/skills/blog-style/SKILL.md README.md
git commit -m "ブログ文体スキル本体を追加

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 9: ホールドアウト検証

「それっぽいガイドができた」で終わらせないための検証。これを通過して初めて完成とする。

**Files:**
- Create: `docs/superpowers/notes/2026-09-20-holdout-validation.md`
- Modify: `.claude/skills/blog-style/references/style-guide.md`（必要なら）

**Interfaces:**
- Consumes: Task 8 までの成果物すべて
- Produces: 検証結果の記録

- [ ] **Step 1: 検証対象を3本選ぶ**

Task 4 で分類した型のうち、異なる3型から1本ずつ選ぶ。選んだ id を記録する。

- [ ] **Step 2: 各記事のメモを作る**

元記事から、タイトルと「何があったか」の事実だけを3〜5行の箇条書きに落とす。**感想・表現・言い回しは含めない**。含めると検証にならない。

- [ ] **Step 3: 本文を見ない状態で書かせる**

メモとスキルだけを渡して下書きを書かせる。実行者自身が元記事を読んでしまっている場合は、記憶で寄せてしまうため、この手順は新しいセッション（またはサブエージェント）で行う。

- [ ] **Step 4: 本物と読み比べる**

次の観点で比較し、`docs/superpowers/notes/2026-09-20-holdout-validation.md` に記録する。

- 文末表現の配分は近いか（`pnpm analyze-style` の数字と見比べる）
- 一文の長さと改行の入れ方は近いか
- 導入と締めの型は合っているか
- 生成側にだけ出ている「らしくない」表現は何か
- 本物にあって生成側に出なかった特徴は何か

- [ ] **Step 5: ガイドを直す**

「らしくない表現」が出ていたら、`style-guide.md` の「避けるべき書き方」に具体例として追記する。出なかった特徴があれば、その規則の書き方が弱いので実例を足す。

- [ ] **Step 6: 再検証**

直したガイドで Step 3 をもう一度行い、改善したかを記録する。2周して改善が頭打ちなら、残った差分を「現状の限界」として検証メモに書いて終える。

- [ ] **Step 7: コミット**

```bash
git add docs/superpowers/notes/2026-09-20-holdout-validation.md .claude/skills/blog-style/references/style-guide.md
git commit -m "ホールドアウト検証の結果を記録しスタイルガイドを調整

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

## 完成条件（spec より）

- [ ] `.claude/skills/blog-style/SKILL.md` と4つの参照ファイルが存在する
- [ ] `scripts/fetch-blog-corpus.ts` が全86件を取得・Markdown 化できる
- [ ] `scripts/analyze-blog-style.ts` が定量集計を出力する
- [ ] `.gitignore` に `.blog-corpus/` が追加されている
- [ ] ホールドアウト検証を実施し、結果を書き手が確認している
