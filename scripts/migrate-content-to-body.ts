import { config } from 'dotenv';
config({ path: '.env.local', override: false });

import { createClient } from 'microcms-js-sdk';
// microcms.tsは環境変数を読んで即座にthrowする副作用を持つため、
// staticなimportにすると（値として使う限り）ESMのホイスティングにより
// 上のconfig()より先に評価されてしまう。requireで明示的に順序を保証する。
import type { Blog } from '../src/libs/microcms';
const { getAllContents, getDetail } = require('../src/libs/microcms');
import { findUnsupported, summarizeHtml, diffSummaries } from './lib/migrate-body';

// 旧リッチエディタ(content)の本文を、WRITE API で新リッチエディタ(body)へ写す。
//
//   pnpm migrate-body                  # 確認だけ（何も書き込まない）
//   pnpm migrate-body --apply --id xxx # 1記事だけ書き込んで試す
//   pnpm migrate-body --apply          # 移行できる記事を全部書き込む
//
// 書き込みには、blogs への PATCH 権限を持つ API キーを MICROCMS_WRITE_API_KEY に入れる
// （読み取り用の MICROCMS_API_KEY とは分ける）。
// 埋め込み(iframe)などを含む記事は WRITE API で移すと壊れるので書き込まず、
// 管理画面で手作業で移すよう一覧に出す。

const ENDPOINT = 'blogs';
// WRITE API のレート制限に当たらないよう、1件ごとに空ける
const WRITE_INTERVAL_MS = 1000;

type Plan = {
  migrate: Blog[];
  manual: { post: Blog; reasons: string[] }[];
  done: Blog[];
  empty: Blog[];
};

function parseArgs() {
  const args = process.argv.slice(2);
  const idIndex = args.indexOf('--id');
  return {
    apply: args.includes('--apply'),
    id: idIndex >= 0 ? args[idIndex + 1] : undefined,
  };
}

function makePlan(posts: Blog[]): Plan {
  const plan: Plan = { migrate: [], manual: [], done: [], empty: [] };
  for (const post of posts) {
    if (post.body) {
      plan.done.push(post);
    } else if (!post.content) {
      plan.empty.push(post);
    } else {
      const reasons = findUnsupported(post.content);
      if (reasons.length > 0) {
        plan.manual.push({ post, reasons });
      } else {
        plan.migrate.push(post);
      }
    }
  }
  return plan;
}

function printPlan(plan: Plan): void {
  console.log(`移行済み（body あり）: ${plan.done.length}件`);
  console.log(`本文が空: ${plan.empty.length}件`);
  console.log(`WRITE API で移行する: ${plan.migrate.length}件`);
  for (const post of plan.migrate) console.log(`  - ${post.id}  ${post.title}`);
  console.log(`管理画面で手作業が必要: ${plan.manual.length}件`);
  for (const { post, reasons } of plan.manual) {
    console.log(`  - ${post.id}  ${post.title}（${reasons.join('、')}）`);
  }
}

async function main(): Promise<void> {
  const { apply, id } = parseArgs();

  console.log('Fetching posts from microCMS...');
  const allPosts: Blog[] = await getAllContents();
  const posts = id ? allPosts.filter((post) => post.id === id) : allPosts;
  if (id && posts.length === 0) {
    throw new Error(`記事が見つからない: ${id}`);
  }

  const plan = makePlan(posts);
  printPlan(plan);

  if (!apply) {
    console.log('\n確認のみ。書き込むには --apply を付ける。');
    return;
  }

  const writeApiKey = process.env.MICROCMS_WRITE_API_KEY;
  if (!writeApiKey) {
    throw new Error('MICROCMS_WRITE_API_KEY is required for --apply');
  }
  const writeClient = createClient({
    serviceDomain: process.env.MICROCMS_SERVICE_DOMAIN!,
    apiKey: writeApiKey,
  });

  console.log(`\n${plan.migrate.length}件を書き込みます...`);
  const failed: { id: string; reason: string }[] = [];
  const mismatched: { id: string; diffs: string[] }[] = [];

  for (const post of plan.migrate) {
    try {
      await writeClient.update({
        endpoint: ENDPOINT,
        contentId: post.id,
        content: { body: post.content },
      });
    } catch (error) {
      failed.push({ id: post.id, reason: error instanceof Error ? error.message : String(error) });
      console.log(`  ✗ ${post.id} 書き込み失敗`);
      continue;
    }

    // 新エディタがパースし直した結果を読み戻して、テキストと要素数が元と同じか確かめる
    const written: Blog = await getDetail(post.id);
    if (!written.body) {
      mismatched.push({ id: post.id, diffs: ['body が読み取れない（下書き扱いになった可能性）'] });
      console.log(`  ? ${post.id}`);
    } else {
      const diffs = diffSummaries(summarizeHtml(post.content), summarizeHtml(written.body));
      if (diffs.length > 0) {
        mismatched.push({ id: post.id, diffs });
        console.log(`  ? ${post.id}`);
      } else {
        console.log(`  ✓ ${post.id}`);
      }
    }

    await new Promise((resolve) => setTimeout(resolve, WRITE_INTERVAL_MS));
  }

  console.log(`\n完了: ${plan.migrate.length - failed.length - mismatched.length}件は元と一致`);
  if (mismatched.length > 0) {
    console.log(`書き込んだが元と差がある（管理画面で確認する）: ${mismatched.length}件`);
    for (const { id, diffs } of mismatched) console.log(`  - ${id}: ${diffs.join('、')}`);
  }
  if (failed.length > 0) {
    console.log(`書き込み失敗: ${failed.length}件`);
    for (const { id, reason } of failed) console.log(`  - ${id}: ${reason}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
