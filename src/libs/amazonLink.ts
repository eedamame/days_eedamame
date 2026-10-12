// Amazon商品リンク（アフィリエイトリンク）の判定・ASIN抽出。
// 記事本文中の通常の <a href> を対象にするため、レンダー側・
// ビルド時フェッチスクリプト側の両方から呼べる純粋関数のみで構成する
// （ネットワークI/Oはここでは行わない）。

export type AmazonLinkInfo = {
  asin: string | null;
  isAmazon: boolean;
  needsRedirectResolution: boolean;
};

const AMAZON_HOST_RE =
  /(^|\.)amazon\.(co\.jp|com|co\.uk|de|fr|ca|it|es|in|com\.au|com\.br|com\.mx)$/i;
// link.amazon はアソシエイトの新しい短縮リンク（amzlinks.in を経由して amazon.co.jp に飛ぶ）
const SHORT_HOST_RE = /(^|\.)(amzn\.(to|asia)|link\.amazon)$/i;
const ASIN_RE = /^[A-Z0-9]{10}$/i;

const ASIN_PATH_PATTERNS = [
  /\/dp\/([A-Z0-9]{10})/i,
  /\/gp\/product\/([A-Z0-9]{10})/i,
  /\/gp\/aw\/d\/([A-Z0-9]{10})/i,
  /\/product\/([A-Z0-9]{10})/i,
];

export function extractAsinFromUrl(url: URL): string | null {
  for (const pattern of ASIN_PATH_PATTERNS) {
    const match = url.pathname.match(pattern);
    if (match) return match[1].toUpperCase();
  }

  const qpAsin = url.searchParams.get("asin") ?? url.searchParams.get("ASIN");
  if (qpAsin && ASIN_RE.test(qpAsin)) return qpAsin.toUpperCase();

  return null;
}

export function analyzeAmazonUrl(href: string): AmazonLinkInfo {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return { asin: null, isAmazon: false, needsRedirectResolution: false };
  }

  const host = url.hostname.toLowerCase();

  if (SHORT_HOST_RE.test(host)) {
    return { asin: null, isAmazon: true, needsRedirectResolution: true };
  }

  if (!AMAZON_HOST_RE.test(host)) {
    return { asin: null, isAmazon: false, needsRedirectResolution: false };
  }

  return {
    asin: extractAsinFromUrl(url),
    isAmazon: true,
    needsRedirectResolution: false,
  };
}
