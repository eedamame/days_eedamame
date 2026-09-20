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
