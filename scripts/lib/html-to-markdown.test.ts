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

test("新リッチエディタの blockquote（中が p）は段落ごとに空の > 行で区切る", () => {
  assert.equal(
    htmlToMarkdown("<blockquote><p>一段落目。</p><p>二段落目。</p></blockquote>"),
    "> 一段落目。\n>\n> 二段落目。"
  );
});

test("カスタムclass em-cite（出典）は先頭に — を付けた段落にする", () => {
  assert.equal(
    htmlToMarkdown(
      '<blockquote><p>引用文。</p></blockquote><p><span class="em-cite">土門蘭『ほんとうのことを書く練習』p.87</span></p>'
    ),
    "> 引用文。\n\n— 土門蘭『ほんとうのことを書く練習』p.87"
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

test("ネストしたリストを失わない（インデントで入れ子を表現）", () => {
  assert.equal(
    htmlToMarkdown("<ul><li>親<ul><li>子</li></ul></li><li>次</li></ul>"),
    "- 親\n  - 子\n- 次"
  );
});

test("pre/code はフェンス付きコードブロックにする", () => {
  assert.equal(
    htmlToMarkdown("<pre><code>const a = 1;\nconst b = 2;</code></pre>"),
    "```\nconst a = 1;\nconst b = 2;\n```"
  );
});

test("h1 は # にする", () => {
  assert.equal(htmlToMarkdown("<h1>大見出し</h1>"), "# 大見出し");
});

test("iframe は埋め込みリンクとして残す", () => {
  assert.equal(
    htmlToMarkdown('<iframe src="https://open.spotify.com/embed/x" width="100%"></iframe>'),
    "[embed](https://open.spotify.com/embed/x)"
  );
});

test("ホワイトリスト外の要素の本文を落とさない", () => {
  assert.equal(
    htmlToMarkdown("<p>前</p><div>宙に浮いたテキスト</div><p>後</p>"),
    "前\n\n宙に浮いたテキスト\n\n後"
  );
});

test("script/style の中身は捨てる", () => {
  assert.equal(
    htmlToMarkdown("<p>本文</p><script>alert(1)</script>"),
    "本文"
  );
});
