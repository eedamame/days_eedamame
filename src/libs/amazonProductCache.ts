import cache from "../../data/amazon-products.json";

export type CachedProduct = {
  asin: string;
  title: string;
  imageUrl: string;
  price: string | null;
  detailPageUrl: string;
  fetchedAt: string;
};

type AmazonProductCache = {
  products: Record<string, CachedProduct>;
  resolvedShortLinks: Record<string, string>;
};

const typedCache = cache as AmazonProductCache;

// PA-APIで商品情報が取れているASINならリッチカード用データを返す。
// 未取得（APIキー未設定・取得失敗・短縮URL未解決など）ならnullを返し、
// 呼び出し側はPRバッジのみの簡易カードにフォールバックする。
export function getCachedProduct(
  href: string,
  asin: string | null
): CachedProduct | null {
  if (asin) {
    return typedCache.products[asin] ?? null;
  }

  const resolvedAsin = typedCache.resolvedShortLinks[href];
  if (resolvedAsin) {
    return typedCache.products[resolvedAsin] ?? null;
  }

  return null;
}
