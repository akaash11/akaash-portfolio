import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { classifyUserAgent } from '@/utils/bot-classify';

/**
 * Server-side request log: one row per page request, written to Jarvis's Supabase (`site_requests`).
 *
 * Why here: crawlers and LLM agents (GPTBot, ClaudeBot, ChatGPT-User, PerplexityBot, ...) do not run
 * JavaScript, so client analytics never sees them. The proxy runs before the CDN cache, so
 * statically generated pages are counted too. Humans are logged as well, so the dashboard can show
 * the human / bot split from one source.
 *
 * Privacy: the raw IP is never stored, only a SHA-256 of IP + a daily-rotating salt, so a visitor can
 * be counted within a day but not tracked across days. This repo is public: only env var NAMES live here.
 *
 * Fail open: logging must never slow down or break a page, so it runs in waitUntil and swallows errors.
 */
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  if (shouldLog(request)) {
    event.waitUntil(logRequest(request).catch(() => {}));
  }
  return NextResponse.next();
}

// Skip static assets, Next internals, our own API and the PostHog reverse proxy.
// llms.txt, llms-full.txt, feed.xml, robots.txt and sitemap.xml are kept: agents read exactly those.
export const config = {
  matcher: ['/((?!api/|ingest/|_next/|favicon\\.ico|.*\\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|css|js|map|woff2?|ttf|otf|mp4|webm|pdf)$).*)'],
};

function shouldLog(request: NextRequest): boolean {
  if (!process.env.ANALYTICS_SUPABASE_URL || !process.env.ANALYTICS_SUPABASE_KEY) return false;
  if (request.method !== 'GET') return false;
  // Next.js link prefetches and RSC payload fetches are not page views.
  // Next normalises the request before the proxy runs (the rsc header and ?_rsc= param can be gone), so
  // the most reliable signal is the browser's own: navigations send Sec-Fetch-Dest: document, while
  // router fetches send "empty". Bots send no Sec-Fetch-* headers at all, so they are unaffected.
  const h = request.headers;
  const fetchDest = h.get('sec-fetch-dest');
  if (fetchDest && fetchDest !== 'document' && fetchDest !== 'iframe') return false;
  if (new URL(request.url).searchParams.has('_rsc')) return false;
  if (h.get('next-router-prefetch') || h.get('rsc') || h.get('purpose') === 'prefetch' || h.get('sec-purpose')?.includes('prefetch')) {
    return false;
  }
  return true;
}

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function hostOf(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

async function logRequest(request: NextRequest): Promise<void> {
  const ua = request.headers.get('user-agent');
  const { category, name } = classifyUserAgent(ua);

  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0].trim();
  const ip = forwarded || request.headers.get('x-real-ip') || '';
  const day = new Date().toISOString().slice(0, 10);
  const ipHash = ip ? (await sha256Hex(`${process.env.ANALYTICS_IP_SALT ?? ''}:${day}:${ip}`)).slice(0, 24) : null;

  const row = {
    path: request.nextUrl.pathname,
    category,
    bot_name: name,
    ua: ua ? ua.slice(0, 300) : null,
    referer_host: hostOf(request.headers.get('referer')),
    utm_source: request.nextUrl.searchParams.get('utm_source')?.slice(0, 60) ?? null,
    country: request.headers.get('x-vercel-ip-country'),
    ip_hash: ipHash,
  };

  await fetch(`${process.env.ANALYTICS_SUPABASE_URL}/rest/v1/site_requests`, {
    method: 'POST',
    headers: {
      apikey: process.env.ANALYTICS_SUPABASE_KEY!,
      Authorization: `Bearer ${process.env.ANALYTICS_SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(row),
    signal: AbortSignal.timeout(3000),
  });
}
