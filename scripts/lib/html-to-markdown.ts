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

function iframeToMarkdown(tag: string): string {
  const src = /src="([^"]*)"/i.exec(tag)?.[1] ?? "";
  return `[embed](${src})`;
}

function inline(html: string): string {
  const converted = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<img\b[^>]*>/gi, (tag) => imgToMarkdown(tag))
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, "[$2]($1)")
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, "**$2**")
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, "*$2*")
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, "`$1`")
    // 出典（カスタムclass em-cite）。CSS が付ける「— 」を Markdown 側でも付けて、ふつうの段落と区別する
    .replace(/<span\b[^>]*class="[^"]*\bem-cite\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi, "— $1")
    .replace(/<[^>]+>/g, "");

  return decodeEntities(converted)
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n");
}

// Find the body of a tag that may contain nested tags of the same name
function findTagBody(html: string, startPos: number, tagName: string): { body: string; endPos: number } | null {
  const openPattern = new RegExp(`<${tagName}\\b[^>]*>`, "gi");
  const closePattern = new RegExp(`</${tagName}>`, "gi");

  let depth = 1;
  let pos = startPos;

  while (pos < html.length && depth > 0) {
    openPattern.lastIndex = pos;
    closePattern.lastIndex = pos;

    const openMatch = openPattern.exec(html);
    const closeMatch = closePattern.exec(html);

    let nextEvent: { pos: number; isOpen: boolean } | null = null;

    if (openMatch && closeMatch) {
      if (openMatch.index < closeMatch.index) {
        nextEvent = { pos: openMatch.index, isOpen: true };
      } else {
        nextEvent = { pos: closeMatch.index, isOpen: false };
      }
    } else if (closeMatch) {
      nextEvent = { pos: closeMatch.index, isOpen: false };
    } else {
      break;
    }

    if (nextEvent.isOpen) {
      depth++;
      pos = nextEvent.pos + 1;
    } else {
      depth--;
      if (depth === 0) {
        const closeTag = html.substring(nextEvent.pos).match(/^<\/[^>]+>/)?.[0];
        return {
          body: html.substring(startPos, nextEvent.pos),
          endPos: nextEvent.pos + (closeTag?.length ?? 0),
        };
      }
      pos = nextEvent.pos + 1;
    }
  }

  return null;
}

function listToMarkdown(tag: string, body: string, depth: number = 0): string {
  const indent = "  ".repeat(depth);
  const items: string[] = [];

  let pos = 0;
  while (pos < body.length) {
    const liMatch = /<li\b[^>]*>/i.exec(body.substring(pos));
    if (!liMatch) break;

    const liStart = pos + liMatch.index + liMatch[0].length;
    const liBody = findTagBody(body, liStart, "li");
    if (!liBody) break;

    const content = liBody.body;

    // Check if this li contains a nested ul/ol
    const nestedMatch = /<(ul|ol)\b[^>]*>/i.exec(content);
    if (nestedMatch) {
      const nestedTag = nestedMatch[1].toLowerCase();
      const nestedBody = findTagBody(content, nestedMatch.index + nestedMatch[0].length, nestedTag);
      if (nestedBody) {
        const beforeNested = content.substring(0, nestedMatch.index).trim();
        const afterNested = content.substring(nestedBody.endPos).trim();

        let itemText = inline(beforeNested).trim();
        if (itemText && nestedBody.body) {
          itemText += "\n" + listToMarkdown(nestedTag, nestedBody.body, depth + 1);
        } else if (nestedBody.body) {
          itemText = listToMarkdown(nestedTag, nestedBody.body, depth + 1);
        }
        if (afterNested) {
          if (itemText) itemText += "\n";
          itemText += inline(afterNested).trim();
        }
        items.push(itemText);
      }
    } else {
      items.push(inline(content).trim());
    }

    pos = liBody.endPos;
  }

  return items
    .map((item, i) => {
      const prefix = tag === "ol" ? `${i + 1}. ` : `- `;
      return item
        .split("\n")
        .map((line, idx) => {
          if (idx === 0) {
            return `${indent}${prefix}${line}`;
          } else {
            return `${indent}${line}`;
          }
        })
        .join("\n");
    })
    .join("\n");
}

export function htmlToMarkdown(html: string): string {
  // Remove script and style tags entirely
  let cleaned = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");

  const blocks: string[] = [];
  let pos = 0;

  while (pos < cleaned.length) {
    // Try to find the next tag
    const tagMatch = /<(\/?)([a-z][a-z0-9]*)\b[^>]*>/i.exec(cleaned.substring(pos));

    if (!tagMatch) {
      // No more tags, get remaining text
      const remaining = cleaned.substring(pos).trim();
      if (remaining) {
        blocks.push(remaining);
      }
      break;
    }

    const tagStart = pos + tagMatch.index;
    const fullTag = tagMatch[0];
    const isClose = tagMatch[1] === "/";
    const tagName = tagMatch[2].toLowerCase();

    // If we have unmatched text before this tag, preserve it
    if (tagStart > pos) {
      const textBefore = cleaned.substring(pos, tagStart).trim();
      if (textBefore && !isClose) {
        blocks.push(textBefore);
      }
    }

    if (isClose) {
      pos = tagStart + fullTag.length;
      continue;
    }

    // Handle self-closing tags
    if (/\/>$/.test(fullTag) || /^(img|br|hr)$/i.test(tagName)) {
      if (tagName === "img") {
        blocks.push(imgToMarkdown(fullTag));
      }
      pos = tagStart + fullTag.length;
      continue;
    }

    // For block tags, find the matching close tag
    const bodyStart = tagStart + fullTag.length;
    const tagBody = findTagBody(cleaned, bodyStart, tagName);

    if (!tagBody) {
      pos = bodyStart;
      continue;
    }

    const body = tagBody.body;

    // Process based on tag type
    if (tagName === "h1") {
      blocks.push(`# ${inline(body).trim()}`);
    } else if (tagName === "h2") {
      blocks.push(`## ${inline(body).trim()}`);
    } else if (tagName === "h3") {
      blocks.push(`### ${inline(body).trim()}`);
    } else if (tagName === "h4") {
      blocks.push(`#### ${inline(body).trim()}`);
    } else if (tagName === "pre") {
      // For pre/code blocks, extract text without inline processing
      const codeContent = body
        .replace(/<code[^>]*>/gi, "")
        .replace(/<\/code>/gi, "")
        .replace(/<[^>]+>/g, "");
      const decoded = decodeEntities(codeContent);
      blocks.push(`\`\`\`\n${decoded}\n\`\`\``);
    } else if (tagName === "blockquote") {
      // 旧リッチエディタは <blockquote> 直下に <br> 区切りの文、新リッチエディタは中に <p> が入る
      const quoted = /<p\b/i.test(body) ? htmlToMarkdown(body) : inline(body);
      blocks.push(
        quoted
          .trim()
          .split("\n")
          .map((line) => (line ? `> ${line}` : ">"))
          .join("\n")
      );
    } else if (tagName === "ul" || tagName === "ol") {
      blocks.push(listToMarkdown(tagName, body));
    } else if (tagName === "p") {
      blocks.push(inline(body));
    } else if (tagName === "iframe") {
      blocks.push(iframeToMarkdown(fullTag));
    } else {
      // For unrecognized tags (div, figure, table, etc), strip tags but keep text
      const stripped = body
        .replace(/<[^>]+>/g, "")
        .trim();
      if (stripped) {
        blocks.push(stripped);
      }
    }

    pos = tagBody.endPos;
  }

  return blocks
    .map((block) => block.trim())
    .filter((block) => block.length > 0)
    .join("\n\n");
}
