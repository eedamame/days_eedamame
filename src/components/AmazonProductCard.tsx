import type { ReactNode } from "react";
import type { CachedProduct } from "../libs/amazonProductCache";

type Props = {
  href: string;
  anchorText: ReactNode;
  product: CachedProduct | null;
};

// 記事本文中のAmazonリンクを置き換えるカード。
// productがnull（APIキー未設定・取得失敗・短縮URL未解決）でも、
// PRバッジ付きの簡易カードとして表示する — ステマ規制対応として
// 取得成否にかかわらずPR表示を欠かさないため。
// ルート要素はaのみ、中身はimg/spanのみに限定している。CMS側で
// リンクが<p>で囲われることがあり、その中に置けるのはフレージング
// コンテンツ（div不可）に限られるため。
export function AmazonProductCard({ href, anchorText, product }: Props) {
  const linkHref = product?.detailPageUrl ?? href;
  const title = product?.title ?? anchorText;

  return (
    <a
      href={linkHref}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className="em-amazon-card relative flex items-center gap-4 my-8 p-4 border border-gray-300 dark:border-gray-600 rounded-lg w-contentwidth max-w-full mx-auto hover:bg-gray-50 dark:hover:bg-gray-800"
    >
      <span className="absolute top-2 right-2 bg-amber-500 text-white text-xs font-bold px-2 py-0.5 rounded">
        PR
      </span>

      {product?.imageUrl ? (
        <img
          src={product.imageUrl}
          alt=""
          className="em-amazon-card-image w-20 h-20 object-contain shrink-0"
        />
      ) : (
        <span className="w-20 h-20 shrink-0 flex items-center justify-center bg-gray-100 dark:bg-gray-700 text-2xl">
          🛒
        </span>
      )}

      <span className="flex flex-col min-w-0">
        <span className="font-medium line-clamp-2 text-gray-900 dark:text-gray-100">
          {title}
        </span>
        {product?.price && (
          <span className="mt-1 text-red-600 dark:text-red-400 font-bold">
            {product.price}
          </span>
        )}
        <span className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          Amazon
        </span>
      </span>
    </a>
  );
}
