import { config } from 'dotenv';
config({ path: '.env.local', override: false });

import fs from 'fs';
import path from 'path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
// microcms.tsは環境変数を読んで即座にthrowする副作用を持つため、
// staticなimportにすると（値として使う限り）ESMのホイスティングにより
// 上のconfig()より先に評価されてしまう。requireで明示的に順序を保証する。
import type { Blog } from '../src/libs/microcms';
const { getAllContents } = require('../src/libs/microcms');

const WIDTH = 1200;
const HEIGHT = 630;
const PADDING = 60;
const LOGO_HEIGHT = 80;

function loadFont(): Buffer {
  const fontPath = path.join(process.cwd(), 'public/fonts/NotoSansJP-Bold.ttf');
  if (!fs.existsSync(fontPath)) {
    throw new Error(`Font file not found: ${fontPath}\nPlease download NotoSansJP-Bold.ttf from Google Fonts and place it at public/fonts/NotoSansJP-Bold.ttf`);
  }
  return fs.readFileSync(fontPath);
}

function loadLogoAsDataUrl(): string {
  const logoPath = path.join(process.cwd(), 'public/logo.png');
  if (!fs.existsSync(logoPath)) {
    throw new Error(`Logo file not found: ${logoPath}\nPlease place your logo image at public/logo.png`);
  }
  const data = fs.readFileSync(logoPath);
  return `data:image/png;base64,${data.toString('base64')}`;
}

function titleFontSize(title: string): number {
  if (title.length <= 20) return 72;
  if (title.length <= 40) return 60;
  return 48;
}

function buildElement(title: string | null, logoDataUrl: string): object {
  const titleArea = title
    ? {
        type: 'div',
        props: {
          style: {
            display: 'flex',
            flex: 1,
            alignItems: 'center',
          },
          children: [
            {
              type: 'div',
              props: {
                style: {
                  fontSize: titleFontSize(title),
                  fontWeight: 700,
                  color: '#111111',
                  lineHeight: 1.6,
                  wordBreak: 'break-word',
                  overflowWrap: 'anywhere',
                },
                children: title,
              },
            },
          ],
        },
      }
    : {
        type: 'div',
        props: {
          style: { display: 'flex', flex: 1 },
          children: [],
        },
      };

  const BORDER_GAP = 10;
  const BORDER_WIDTH = 1;

  return {
    type: 'div',
    props: {
      style: {
        width: WIDTH,
        height: HEIGHT,
        backgroundColor: '#ffffff',
        display: 'flex',
        padding: BORDER_GAP,
        boxSizing: 'border-box',
      },
      children: [
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              padding: PADDING - BORDER_GAP - BORDER_WIDTH,
              borderWidth: BORDER_WIDTH,
              borderStyle: 'solid',
              borderColor: '#111111',
              boxSizing: 'border-box',
            },
            children: [
              titleArea,
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    justifyContent: 'flex-end',
                  },
                  children: [
                    {
                      type: 'img',
                      props: {
                        src: logoDataUrl,
                        width: 240,
                        height: LOGO_HEIGHT,
                        style: {
                          objectFit: 'contain',
                          objectPosition: 'right center',
                        },
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      ],
    },
  };
}

async function generatePng(element: object, fontData: Buffer): Promise<Uint8Array> {
  const svg = await satori(element as Parameters<typeof satori>[0], {
    width: WIDTH,
    height: HEIGHT,
    fonts: [
      {
        name: 'NotoSansJP',
        data: fontData,
        weight: 700,
        style: 'normal',
      },
    ],
  });

  const resvg = new Resvg(svg);
  return resvg.render().asPng();
}

async function main(): Promise<void> {
  const force = process.argv.includes('--force');
  const titleArgIndex = process.argv.indexOf('--title');
  const previewTitle = titleArgIndex !== -1 ? process.argv[titleArgIndex + 1] : null;

  if (previewTitle !== null) {
    const fontData = loadFont();
    const logoDataUrl = loadLogoAsDataUrl();
    const outDir = path.join(process.cwd(), 'public/ogp');
    fs.mkdirSync(outDir, { recursive: true });
    const png = await generatePng(buildElement(previewTitle, logoDataUrl), fontData);
    fs.writeFileSync(path.join(outDir, 'preview.png'), png);
    console.log('✓ public/ogp/preview.png');
    return;
  }
  const outDir = path.join(process.cwd(), 'public/ogp');
  fs.mkdirSync(outDir, { recursive: true });

  const fontData = loadFont();
  const logoDataUrl = loadLogoAsDataUrl();

  const defaultPath = path.join(outDir, 'default.png');
  if (!fs.existsSync(defaultPath) || force) {
    console.log('Generating default OGP image...');
    const defaultPng = await generatePng(buildElement(null, logoDataUrl), fontData);
    fs.writeFileSync(defaultPath, defaultPng);
    console.log('  ✓ public/ogp/default.png');
  } else {
    console.log('  - public/ogp/default.png (skipped, already exists)');
  }

  console.log('Fetching posts from microCMS...');
  const posts: Blog[] = await getAllContents();
  console.log(`  Found ${posts.length} posts. Generating missing OGP images...`);

  for (const post of posts) {
    const outPath = path.join(outDir, `${post.id}.png`);
    if (fs.existsSync(outPath) && !force) {
      console.log(`  - public/ogp/${post.id}.png (skipped, already exists)`);
      continue;
    }
    const png = await generatePng(buildElement(post.title, logoDataUrl), fontData);
    fs.writeFileSync(outPath, png);
    console.log(`  ✓ public/ogp/${post.id}.png`);
  }

  console.log('Done!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
