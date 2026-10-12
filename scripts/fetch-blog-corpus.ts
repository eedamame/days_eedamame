import { config } from "dotenv";
config({ path: ".env.local", override: false });

import fs from "fs";
import path from "path";
import type { Blog } from "../src/libs/microcms";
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
  const { getAllContents, getPostBody } = await import("../src/libs/microcms");
  const posts: Blog[] = await getAllContents();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const index: IndexEntry[] = posts.map((post) => {
    const body = htmlToMarkdown(getPostBody(post));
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
      headings: (body.match(/^#{1,4} /gm) ?? []).length,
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
