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

test("Markdownリンクだけの行は除外する", () => {
  assert.deepEqual(
    splitSentences("本文1。\n[https://example.com](https://example.com)\n本文2。"),
    ["本文1。", "本文2。"]
  );
});

test("裸のURLだけの行は除外する", () => {
  assert.deepEqual(
    splitSentences("本文1。\nhttps://example.com/path?query=1\n本文2。"),
    ["本文1。", "本文2。"]
  );
});

test("コードブロックの中身はフェンスごと除外する", () => {
  assert.deepEqual(
    splitSentences("前口上。\n```js\nconst x = 1;\nconsole.log(x);\n```\n後書き。"),
    ["前口上。", "後書き。"]
  );
});

test("文中に埋め込まれたリンクは除外しない", () => {
  assert.deepEqual(
    splitSentences("これは[リンク](https://example.com)を含む文。"),
    ["これは[リンク](https://example.com)を含む文。"]
  );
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
