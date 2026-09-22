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
    // 見出しは #〜#### のいずれも対象にする（## だけだと # や ### のみの記事を見落とす）。
    headingCounts.push((body.match(/^#{1,4} /gm) ?? []).length);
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
