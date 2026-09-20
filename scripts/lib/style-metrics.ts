export type Ending = "hedge" | "thought" | "polite" | "noun" | "assertive" | "other";

export function splitSentences(text: string): string[] {
  const proseLines: string[] = [];
  let inFence = false;

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();

    // フェンス行自体とその中身は地の文として扱わない（開始・終了の両方でトグル）。
    if (/^```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    if (line.length === 0) continue;
    if (/^(#{1,4} |> |- |\d+\. |!\[)/.test(line)) continue;

    // 行全体が Markdown リンクだけで構成されている行（連結されたリンクの羅列も含む）を除外する。
    // 文中に埋め込まれたリンクはリンク部分を取り除いても地の文が残るため、ここでは落ちない。
    const withoutLinks = line.replace(/\[[^\]]*\]\([^)]*\)/g, "").trim();
    if (withoutLinks.length === 0) continue;

    // Markdown リンク記法を使わない裸の URL 行も除外する。
    if (/^https?:\/\/\S+$/.test(line)) continue;

    proseLines.push(line);
  }

  return proseLines
    .flatMap((line) => line.split(/(?<=[。！？])/))
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

export function classifyEnding(sentence: string): Ending {
  // ねよ止めの終助詞だけを剥がす。「な」は剥がすと「かな」（推量）の語尾と衝突するため対象外。
  const body = sentence.replace(/[。！？]+$/, "").replace(/[ねよ]$/, "");

  if (/(かな|かなあ|かも|かもしれない|だろう|でしょう|気がする|気がした|気がしている|気がしていた|ような気がする)$/.test(body)) {
    return "hedge";
  }
  // 「と思う」限定だと「〜だとは思う」のように直前が「と」以外の思考表現を取りこぼすため、「思う」自体の語尾で判定する。
  if (/(思う|思った|思っている|感じる|感じた)$/.test(body)) {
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
