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
