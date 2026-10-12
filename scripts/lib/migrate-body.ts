// 旧リッチエディタ(content)の本文HTMLを、WRITE APIで新リッチエディタ(body)へ移すときの判定と検証。
// I/O を持たない純粋関数だけを置く（実行は scripts/migrate-content-to-body.ts）。

const MICROCMS_IMAGE_HOST = "images.microcms-assets.io";

// 比べる要素。WRITE API がパースし直しても数が変わらないはずのもの
const COUNTED_TAGS = ["h1", "h2", "h3", "h4", "h5", "a", "img", "blockquote", "li", "pre", "strong", "em"];

export type HtmlSummary = {
  text: string;
  counts: Record<string, number>;
};

function count(html: string, pattern: RegExp): number {
  return (html.match(pattern) ?? []).length;
}

// WRITE API で移すと壊れる・落ちる要素。空配列なら移行してよい
export function findUnsupported(html: string): string[] {
  const reasons: string[] = [];

  // 埋め込みは WRITE API が未対応（段落のテキストにされる）
  const iframes = count(html, /<iframe\b/gi);
  if (iframes > 0) reasons.push(`埋め込み(iframe) ${iframes}件`);

  const scripts = count(html, /<script\b/gi);
  if (scripts > 0) reasons.push(`script ${scripts}件`);

  // 画像は microCMS のドメインのものしか取り込まれない
  const externalImages = Array.from(html.matchAll(/<img\b[^>]*src="([^"]*)"/gi)).filter(
    (m) => !m[1].includes(MICROCMS_IMAGE_HOST)
  ).length;
  if (externalImages > 0) reasons.push(`外部ドメインの画像 ${externalImages}件`);

  return reasons;
}

export function summarizeHtml(html: string): HtmlSummary {
  const counts: Record<string, number> = {};
  for (const tag of COUNTED_TAGS) {
    const n = count(html, new RegExp(`<${tag}\\b`, "gi"));
    if (n > 0) counts[tag] = n;
  }

  // 段落の分け方や改行は新エディタで変わりうるので、空白ごと捨てて文字だけ比べる
  const text = html
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    // 新リッチエディタはコードブロック中の ' を &apos; で返す
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s/g, "");

  return { text, counts };
}

export function diffSummaries(before: HtmlSummary, after: HtmlSummary): string[] {
  const diffs: string[] = [];
  const tags = Array.from(new Set(Object.keys(before.counts).concat(Object.keys(after.counts))));
  for (const tag of tags) {
    const b = before.counts[tag] ?? 0;
    const a = after.counts[tag] ?? 0;
    if (b !== a) diffs.push(`${tag}: ${b} → ${a}`);
  }
  if (before.text !== after.text) diffs.push("テキストが一致しない");
  return diffs;
}
