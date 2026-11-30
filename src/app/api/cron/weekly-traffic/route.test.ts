import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from './route';

const req = (auth?: string, qs = '') =>
  new NextRequest(`http://localhost/api/cron/weekly-traffic${qs}`, { headers: auth ? { authorization: auth } : {} });

const ENV = {
  CRON_SECRET: 's3cret',
  ANALYTICS_SUPABASE_URL: 'https://sb.example',
  ANALYTICS_SUPABASE_KEY: 'k',
  RESEND_API_KEY: 'r',
  CONTACT_TO_EMAIL: 'me@example.com',
  CONTACT_FROM_EMAIL: 'from@example.com',
};
const summary = { by_category: [{ category: 'human', hits: 3, visitors: 2 }], by_bot: [], by_post: [], agent_files: [], ai_referrals: [], top_referrers: [] };

beforeEach(() => {
  Object.assign(process.env, ENV);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  for (const k of Object.keys(ENV)) delete process.env[k];
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('GET /api/cron/weekly-traffic', () => {
  it('refuses callers without the cron secret and never touches the network', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    expect((await GET(req())).status).toBe(401);
    expect((await GET(req('Bearer wrong'))).status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });

  it('refuses everyone when CRON_SECRET is not configured', async () => {
    delete process.env.CRON_SECRET;
    expect((await GET(req('Bearer undefined'))).status).toBe(401);
  });

  it('sends nothing and returns 503 when mail or database config is missing', async () => {
    delete process.env.RESEND_API_KEY;
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    expect((await GET(req('Bearer s3cret'))).status).toBe(503);
    expect(f).not.toHaveBeenCalled();
  });

  it('sends one email to the configured address', async () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const f = vi.fn(async (url: string, _init?: RequestInit) =>
      url.includes('resend') ? { ok: true, json: async () => ({}) } : { ok: true, json: async () => summary },
    );
    vi.stubGlobal('fetch', f);
    const res = await GET(req('Bearer s3cret'));
    expect(res.status).toBe(200);
    const sends = f.mock.calls.filter(([u]) => String(u).includes('resend'));
    expect(sends).toHaveLength(1);
    const body = JSON.parse((sends[0][1] as RequestInit).body as string);
    expect(body.to).toBe('me@example.com');
    expect(body.subject).toContain('akaash.app this week');
  });

  it('preview returns the HTML and does not send', async () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const f = vi.fn(async (_url: string) => ({ ok: true, json: async () => summary }));
    vi.stubGlobal('fetch', f);
    const res = await GET(req('Bearer s3cret', '?preview=1'));
    expect(res.headers.get('content-type')).toContain('text/html');
    expect(f.mock.calls.some(([u]) => String(u).includes('resend'))).toBe(false);
  });

  it('returns 502 without leaking details when the database call fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) })));
    const res = await GET(req('Bearer s3cret'));
    expect(res.status).toBe(502);
    expect(await res.text()).not.toMatch(/500|summary/);
  });
});
