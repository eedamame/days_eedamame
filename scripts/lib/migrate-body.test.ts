import { test } from "node:test";
import assert from "node:assert/strict";
import { findUnsupported, summarizeHtml, diffSummaries } from "./migrate-body";

test("ふつうの本文は移行できない理由が無い", () => {
  assert.deepEqual(
    findUnsupported('<h2 id="h1234567890">見出し</h2><p>本文<br><a href="https://example.com" target="_blank">リンク</a></p>'),
    []
  );
});

test("iframe（埋め込み）は WRITE API で移せない", () => {
  assert.deepEqual(
    findUnsupported('<p>a</p><iframe src="https://cdn.embedly.com/x"></iframe><iframe src="https://cdn.embedly.com/y"></iframe>'),
    ["埋め込み(iframe) 2件"]
  );
});

test("script と microCMS 以外の画像も移せない", () => {
  assert.deepEqual(
    findUnsupported(
      '<script src="https://platform.twitter.com/widgets.js"></script><img src="https://example.com/a.png"><img src="https://images.microcms-assets.io/assets/x/a.png">'
    ),
    ["script 1件", "外部ドメインの画像 1件"]
  );
});

test("要約は本文テキストと主な要素の数を持つ", () => {
  assert.deepEqual(summarizeHtml('<h2 id="h0">見 出し</h2><p>a&amp;b<br>c</p><ul><li>x</li><li>y</li></ul>'), {
    text: "見出しa&bcxy",
    counts: { h2: 1, li: 2 },
  });
});

test("見出しのidや段落の分け方が変わっても、テキストと要素数が同じなら差分なし", () => {
  const before = summarizeHtml('<h2 id="h0">見出し</h2><p>一行目<br>二行目</p>');
  const after = summarizeHtml('<h2 id="h9999999999">見出し</h2><p>一行目</p><p>二行目</p>');
  assert.deepEqual(diffSummaries(before, after), []);
});

test("' と文字参照 &apos; の違いは差分にしない", () => {
  const before = summarizeHtml("<pre><code>{'a': 1}</code></pre>");
  const after = summarizeHtml("<pre><code>{&apos;a&apos;: 1}</code></pre>");
  assert.deepEqual(diffSummaries(before, after), []);
});

test("テキストや要素数が変わったら差分として報告する", () => {
  const before = summarizeHtml("<p>本文</p><blockquote>引用</blockquote>");
  const after = summarizeHtml("<p>本文</p><p>引用が消えた</p>");
  assert.deepEqual(diffSummaries(before, after), ["blockquote: 1 → 0", "テキストが一致しない"]);
});
