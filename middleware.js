export const config = {
  matcher: ['/', '/pages/:path*'],
};

export default async function middleware(request) {
  const accept = request.headers.get('accept') || '';
  if (!/\btext\/markdown\b/i.test(accept)) {
    return new Response(null, {
      headers: { 'x-middleware-next': '1' },
    });
  }

  const url = new URL(request.url);
  const target = url.pathname === '/' ? '/assets/llms.txt' : '/assets/llms-full.txt';
  const mdRes = await fetch(new URL(target, request.url));
  if (!mdRes.ok) {
    return new Response(null, {
      headers: { 'x-middleware-next': '1' },
    });
  }

  const body = await mdRes.text();
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'text/markdown; charset=utf-8',
      'vary': 'Accept',
      'cache-control': 'public, max-age=3600, stale-while-revalidate=86400',
    },
  });
}
