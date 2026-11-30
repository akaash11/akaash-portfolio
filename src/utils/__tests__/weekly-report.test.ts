import { describe, expect, it } from 'vitest';
import { buildReport, change, escapeHtml, type SummaryLike } from '../weekly-report';

const empty: SummaryLike = { by_category: [], by_bot: [], by_post: [], agent_files: [], ai_referrals: [], top_referrers: [] };
const week: SummaryLike = {
  by_category: [
    { category: 'human', hits: 60, visitors: 30 },
    { category: 'ai_user', hits: 5, visitors: 2 },
    { category: 'ai_training', hits: 35, visitors: 3 },
  ],
  by_bot: [{ bot: 'GPTBot', category: 'ai_training', hits: 35 }],
  by_post: [
    { path: '/writing/tripwire', category: 'human', hits: 40 },
    { path: '/writing/tripwire', category: 'ai_user', hits: 5 },
  ],
  agent_files: [{ path: '/llms.txt', bot: 'Claude-User', category: 'ai_user', hits: 5 }],
  ai_referrals: [{ source: 'chatgpt.com', hits: 4 }],
  top_referrers: [{ source: 'linkedin.com', hits: 20 }],
};
// 14-day totals: last week had 40 humans, 10 AI training
const twoWeeks: SummaryLike = {
  ...week,
  by_category: [
    { category: 'human', hits: 100, visitors: 50 },
    { category: 'ai_user', hits: 5, visitors: 2 },
    { category: 'ai_training', hits: 45, visitors: 3 },
  ],
};
const opts = { dashboardUrl: 'https://admin.example/dashboard#traffic', now: new Date('2026-11-29T13:00:00Z') };

describe('change', () => {
  it('formats week over week', () => {
    expect(change(60, 40)).toBe('+50%');
    expect(change(30, 40)).toBe('-25%');
    expect(change(5, 0)).toBe('new');
    expect(change(0, 0)).toBe('0%');
  });
});

describe('buildReport', () => {
  it('summarises humans, bot share and the week-over-week change in the subject', () => {
    const r = buildReport(week, twoWeeks, opts);
    expect(r.subject).toBe('akaash.app this week: 60 human visits (+50%), 40% bots, 5 live AI agent fetches');
  });

  it('derives last week as 14d minus 7d', () => {
    const r = buildReport(week, twoWeeks, opts);
    expect(r.text).toContain('AI training crawlers: 35, 10, +250%');
  });

  it('includes posts, bots, files, referrals and the dashboard link in both formats', () => {
    const r = buildReport(week, twoWeeks, opts);
    for (const part of ['/writing/tripwire', 'GPTBot', '/llms.txt', 'chatgpt.com', 'linkedin.com', 'https://admin.example/dashboard#traffic']) {
      expect(r.text).toContain(part);
      expect(r.html).toContain(part);
    }
  });

  it('handles a quiet week without errors or NaN', () => {
    const r = buildReport(empty, empty, opts);
    expect(r.subject).toBe('akaash.app this week: no visits recorded');
    expect(r.text).toContain('No visits were recorded');
    expect(r.html + r.text).not.toMatch(/NaN|undefined/);
  });

  it('escapes anything that came from a visitor (paths, bot names, referrers)', () => {
    const evil: SummaryLike = {
      ...week,
      by_bot: [{ bot: '<script>alert(1)</script>', category: 'other_bot', hits: 1 }],
      top_referrers: [{ source: '"><img src=x onerror=1>', hits: 1 }],
    };
    const r = buildReport(evil, evil, opts);
    expect(r.html).not.toContain('<script>');
    expect(r.html).not.toContain('<img');
    expect(escapeHtml(`<a href="x">&'`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&#39;');
  });
});
