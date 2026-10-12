import { config } from 'dotenv';
config({ path: '.env.local', override: false });

import fs from 'fs';
import path from 'path';
// microcms.tsは環境変数を読んで即座にthrowする副作用を持つため、
// staticなimportにすると（値として使う限り）ESMのホイスティングにより
// 上のconfig()より先に評価されてしまう。requireで明示的に順序を保証する。
import type { Blog } from '../src/libs/microcms';
const { getAllContents } = require('../src/libs/microcms');
import { analyzeAmazonUrl, extractAsinFromUrl } from '../src/libs/amazonLink';

// Amazon Product Advertising API 5 (PA-API 5) は廃止され、後継の
// Creators API (REST + OAuth2 client_credentials) に置き換わっている。
// 公式Node SDKは手動ダウンロード配布のため、この程度のリクエスト量なら
// 標準fetchで直接叩く（他のスクリプトと同じ「軽量な依存」の方針）。
const TOKEN_URL = 'https://api.amazon.co.jp/auth/o2/token';
const GET_ITEMS_URL = 'https://creatorsapi.amazon/catalog/v1/getItems';
const MARKETPLACE = 'www.amazon.co.jp';

const CACHE_PATH = path.join(process.cwd(), 'data/amazon-products.json');
const BATCH_SIZE = 10; // Creators APIのGetItemsは1リクエストにつきASIN最大10件
const BATCH_INTERVAL_MS = 1100; // レート制限は非公開のため旧PA-API相当で安全側に倒す

type CachedProduct = {
  asin: string;
  title: string;
  imageUrl: string;
  price: string | null;
  detailPageUrl: string;
  fetchedAt: string;
};

type Cache = {
  products: Record<string, CachedProduct>;
  resolvedShortLinks: Record<string, string>;
};

function loadCache(): Cache {
  if (!fs.existsSync(CACHE_PATH)) {
    return { products: {}, resolvedShortLinks: {} };
  }
  const raw = fs.readFileSync(CACHE_PATH, 'utf-8');
  const parsed = JSON.parse(raw);
  return {
    products: parsed.products ?? {},
    resolvedShortLinks: parsed.resolvedShortLinks ?? {},
  };
}

function saveCache(cache: Cache): void {
  fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2) + '\n');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// 記事本文HTMLから <a href="..."> を抜き出す。置換は行わないため、
// html-react-parserのような完全なDOMパースは不要。
function extractHrefs(html: string): string[] {
  const hrefs: string[] = [];
  const re = /<a\s+[^>]*href="([^"]+)"[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    hrefs.push(match[1]);
  }
  return hrefs;
}

// 短縮リンクのリダイレクトを1段ずつたどり、URLにASINが現れた時点で止める。
// link.amazon は HEAD に404を返すのでGETで聞く。また最後の商品ページは
// スクリプトからのアクセスに500を返すことがあるため、そこまでは取りに行かない。
const MAX_REDIRECTS = 5;

async function resolveShortLinkAsin(href: string): Promise<string | null> {
  let current = href;
  for (let i = 0; i < MAX_REDIRECTS; i++) {
    const response = await fetch(current, { method: 'GET', redirect: 'manual' });
    await response.body?.cancel();
    const location = response.headers.get('location');
    if (!location) return null;

    const next = new URL(location, current);
    const asin = extractAsinFromUrl(next);
    if (asin) return asin;
    current = next.toString();
  }
  return null;
}

async function resolveShortLinks(
  hrefs: string[],
  cache: Cache
): Promise<void> {
  for (const href of hrefs) {
    if (cache.resolvedShortLinks[href]) continue;

    try {
      const asin = await resolveShortLinkAsin(href);
      if (asin) {
        cache.resolvedShortLinks[href] = asin;
        console.log(`  ✓ resolved short link ${href} -> ${asin}`);
      } else {
        console.warn(`  ! could not extract ASIN from resolved short link: ${href}`);
      }
    } catch (err) {
      console.warn(`  ! failed to resolve short link ${href}:`, err);
    }
  }
}

async function getAccessToken(clientId: string, clientSecret: string): Promise<string> {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
      scope: 'creatorsapi::default',
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to obtain access token: ${response.status} ${await response.text()}`);
  }

  const data: any = await response.json();
  if (!data.access_token) {
    throw new Error(`Access token response missing access_token: ${JSON.stringify(data)}`);
  }
  return data.access_token;
}

function readPrice(item: any): string | null {
  // offersV2.listings.price のレスポンス構造は未公開ドキュメントに
  // 明記されていないため、旧PA-API(OffersV2)相当のパスを候補として
  // 順に試す。どれにも一致しなければ価格なし(null)として扱う。
  const listing = item?.offersV2?.listings?.[0];
  return (
    listing?.price?.money?.displayAmount ??
    listing?.price?.displayAmount ??
    listing?.price?.display ??
    null
  );
}

function mapItemToProduct(item: any): CachedProduct | null {
  const asin: string | undefined = item?.asin ?? item?.ASIN;
  const title: string | undefined = item?.itemInfo?.title?.displayValue;
  const imageUrl: string | undefined = item?.images?.primary?.large?.url;
  if (!asin || !title || !imageUrl) return null;

  return {
    asin,
    title,
    imageUrl,
    price: readPrice(item),
    detailPageUrl: item?.detailPageURL ?? `https://www.amazon.co.jp/dp/${asin}`,
    fetchedAt: new Date().toISOString(),
  };
}

async function fetchProducts(asins: string[], cache: Cache): Promise<void> {
  const clientId = process.env.AMAZON_CREATORS_API_CLIENT_ID;
  const clientSecret = process.env.AMAZON_CREATORS_API_CLIENT_SECRET;
  const partnerTag = process.env.AMAZON_CREATORS_API_PARTNER_TAG;

  if (!clientId || !clientSecret || !partnerTag) {
    console.log(
      `  Creators API credentials not configured — skipping product data fetch. ${asins.length} ASIN(s) will render as fallback cards.`
    );
    return;
  }

  let accessToken: string;
  try {
    accessToken = await getAccessToken(clientId, clientSecret);
  } catch (err) {
    console.warn('  ! failed to obtain Creators API access token — skipping product data fetch:', err);
    return;
  }

  for (let i = 0; i < asins.length; i += BATCH_SIZE) {
    const batch = asins.slice(i, i + BATCH_SIZE);
    try {
      const response = await fetch(GET_ITEMS_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'x-marketplace': MARKETPLACE,
        },
        body: JSON.stringify({
          itemIds: batch,
          itemIdType: 'ASIN',
          marketplace: MARKETPLACE,
          partnerTag,
          resources: ['itemInfo.title', 'images.primary.large', 'offersV2.listings.price'],
        }),
      });

      if (!response.ok) {
        console.warn(`  ! Creators API request failed for batch [${batch.join(', ')}]: ${response.status} ${await response.text()}`);
        continue;
      }

      const result: any = await response.json();
      const items: any[] = result?.itemsResult?.items ?? [];
      for (const item of items) {
        const product = mapItemToProduct(item);
        if (product) {
          cache.products[product.asin] = product;
          console.log(`  ✓ ${product.asin} ${product.title}`);
        } else {
          console.warn(`  ! incomplete product data for item, skipping: ${item?.asin ?? item?.ASIN}`);
        }
      }
      if (Array.isArray(result?.errors) && result.errors.length > 0) {
        console.warn('  ! Creators API returned errors for this batch:', result.errors);
      }
    } catch (err) {
      console.warn(`  ! Creators API request failed for batch [${batch.join(', ')}]:`, err);
    }

    if (i + BATCH_SIZE < asins.length) {
      await sleep(BATCH_INTERVAL_MS);
    }
  }
}

async function main(): Promise<void> {
  const force = process.argv.includes('--force');
  const cache = force ? { products: {}, resolvedShortLinks: {} } : loadCache();

  console.log('Fetching posts from microCMS...');
  const posts: Blog[] = await getAllContents();
  console.log(`  Found ${posts.length} posts. Scanning for Amazon links...`);

  const asins = new Set<string>();
  const shortLinks = new Set<string>();

  for (const post of posts) {
    for (const href of extractHrefs(post.body)) {
      const info = analyzeAmazonUrl(href);
      if (!info.isAmazon) continue;
      if (info.needsRedirectResolution) {
        shortLinks.add(href);
      } else if (info.asin) {
        asins.add(info.asin);
      }
    }
  }

  console.log(`  Found ${asins.size} direct ASIN(s), ${shortLinks.size} short link(s).`);

  if (shortLinks.size > 0) {
    console.log('Resolving short links...');
    await resolveShortLinks(Array.from(shortLinks), cache);
    for (const asin of Object.values(cache.resolvedShortLinks)) {
      asins.add(asin);
    }
  }

  const newAsins = Array.from(asins).filter((asin) => !cache.products[asin]);
  console.log(`  ${newAsins.length} ASIN(s) need product data (${asins.size - newAsins.length} already cached).`);

  if (newAsins.length > 0) {
    console.log('Fetching product data from Creators API...');
    await fetchProducts(newAsins, cache);
  }

  saveCache(cache);
  console.log(`Done! Cache written to ${path.relative(process.cwd(), CACHE_PATH)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
