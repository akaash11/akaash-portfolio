import { NextResponse, type NextRequest } from 'next/server';
import { buildReport, type SummaryLike } from '@/utils/weekly-report';

export const dynamic = 'force-dynamic';

const DASHBOARD_URL = 'https://admin.akaash.app/dashboard#traffic';

/**
 * Weekly traffic email, called by the Vercel cron in vercel.json (Sunday morning, New York).
 * Reads the same summary the Jarvis Traffic tab uses and sends it with the Resend setup the contact
 * form already has. Vercel sends `Authorization: Bearer $CRON_SECRET`; anything else is refused, and
 * nothing is sent unless every env var is present. `?preview=1` (same auth) returns the email
 * instead of sending it.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const { ANALYTICS_SUPABASE_URL: sbUrl, ANALYTICS_SUPABASE_KEY: sbKey, RESEND_API_KEY: resendKey, CONTACT_TO_EMAIL: to, CONTACT_FROM_EMAIL: from } = process.env;
  if (!sbUrl || !sbKey || !resendKey || !to || !from) {
    console.error('[weekly-traffic] missing configuration');
    return NextResponse.json({ ok: false, error: 'not configured' }, { status: 503 });
  }

  try {
    const summary = async (days: number): Promise<SummaryLike> => {
      const res = await fetch(`${sbUrl}/rest/v1/rpc/site_traffic_summary`, {
        method: 'POST',
        headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_since: new Date(Date.now() - days * 86400000).toISOString() }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(`summary ${days}d failed: ${res.status}`);
      return (await res.json()) as SummaryLike;
    };
    const [week, twoWeeks] = await Promise.all([summary(7), summary(14)]);
    const report = buildReport(week, twoWeeks, { dashboardUrl: DASHBOARD_URL });

    if (request.nextUrl.searchParams.get('preview') === '1') {
      return new NextResponse(report.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }

    const send = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, subject: report.subject, html: report.html, text: report.text }),
      signal: AbortSignal.timeout(15000),
    });
    if (!send.ok) throw new Error(`resend failed: ${send.status}`);
    return NextResponse.json({ ok: true, subject: report.subject });
  } catch (e) {
    console.error('[weekly-traffic]', e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false }, { status: 502 });
  }
}
