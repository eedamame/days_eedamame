// output: 'export' で静的に書き出すため（Next.js 15 から GET は既定で動的になった）
export const dynamic = 'force-static'

export async function GET(request: Request) {
  return new Response('Hello, Next.js!')
}
