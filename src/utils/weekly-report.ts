/**
 * Builds the weekly traffic email from two summaries returned by Jarvis's site_traffic_summary():
 * one for the last 7 days and one for the last 14 (last week = 14d minus 7d). Pure, no I/O.
 */

export interface SummaryLike {
  by_category: { category: string; hits: number; visitors: number }[];
  by_bot: { bot: string; category: string; hits: number }[];
  by_post: { path: string; category: string; hits: number }[];
  agent_files: { path: string; bot: string | null; category: string; hits: number }[];
  ai_referrals: { source: string; hits: number }[];
  top_referrers: { source: string; hits: number }[];
}

export const CATEGORY_LABEL: Record<string, string> = {
  human: 'Humans',
  ai_user: 'AI agents (live, for a person)',
  ai_search: 'AI search crawlers',
  ai_training: 'AI training crawlers',
  search: 'Search engines',
  social: 'Link previews',
  other_bot: 'Other bots',
};
const ORDER = Object.keys(CATEGORY_LABEL);

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const hitsOf = (s: SummaryLike, c: string) => s.by_category.find((r) => r.category === c)?.hits ?? 0;
const totalOf = (s: SummaryLike) => s.by_category.reduce((n, r) => n + r.hits, 0);

/** "+12%", "-8%", "new" when last week was zero, "0%" when nothing changed. */
export function change(now: number, before: number): string {
  if (before === 0) return now === 0 ? '0%' : 'new';
  const pct = Math.round(((now - before) / before) * 100);
  return `${pct > 0 ? '+' : ''}${pct}%`;
}

export interface Report {
  subject: string;
  html: string;
  text: string;
}

export function buildReport(week: SummaryLike, twoWeeks: SummaryLike, opts: { dashboardUrl: string; now?: Date }): Report {
  const now = opts.now ?? new Date();
  const total = totalOf(week);
  const prevTotal = Math.max(0, totalOf(twoWeeks) - total);
  const human = hitsOf(week, 'human');
  const prevHuman = Math.max(0, hitsOf(twoWeeks, 'human') - human);
  const botPct = total ? Math.round(((total - human) / total) * 100) : 0;
  const live = hitsOf(week, 'ai_user');

  const rows = ORDER.map((c) => {
    const n = hitsOf(week, c);
    const prev = Math.max(0, hitsOf(twoWeeks, c) - n);
    return { label: CATEGORY_LABEL[c], n, prev, delta: change(n, prev) };
  });

  // Posts: total hits per path, with the human share.
  const posts = new Map<string, { total: number; human: number }>();
  for (const r of week.by_post) {
    const p = posts.get(r.path) ?? { total: 0, human: 0 };
    p.total += r.hits;
    if (r.category === 'human') p.human += r.hits;
    posts.set(r.path, p);
  }
  const topPosts = [...posts.entries()].sort((a, b) => b[1].total - a[1].total).slice(0, 5);
  const topBots = week.by_bot.slice(0, 8);
  const files = week.agent_files.slice(0, 5);
  const aiRef = week.ai_referrals.slice(0, 5);
  const refs = week.top_referrers.slice(0, 5);

  const subject = total
    ? `akaash.app this week: ${human} human visits (${change(human, prevHuman)}), ${botPct}% bots, ${live} live AI agent fetches`
    : 'akaash.app this week: no visits recorded';

  // ---- plain text
  const t: string[] = [subject, ''];
  if (!total) {
    t.push('No visits were recorded in the last 7 days.');
  } else {
    t.push(`Requests: ${total} (${change(total, prevTotal)} vs last week). Humans: ${human}. Not human: ${botPct}%.`, '', 'BY VISITOR TYPE (this week, last week, change)');
    for (const r of rows) t.push(`  ${r.label}: ${r.n}, ${r.prev}, ${r.delta}`);
    if (topPosts.length) t.push('', 'POSTS', ...topPosts.map(([p, v]) => `  ${p}: ${v.total} (${v.human} human)`));
    if (topBots.length) t.push('', 'BOTS AND AI AGENTS', ...topBots.map((b) => `  ${b.bot} (${CATEGORY_LABEL[b.category] ?? b.category}): ${b.hits}`));
    if (files.length) t.push('', 'WHAT AGENTS READ', ...files.map((f) => `  ${f.path} by ${f.bot ?? CATEGORY_LABEL[f.category] ?? f.category}: ${f.hits}`));
    if (aiRef.length) t.push('', 'HUMANS FROM AI ASSISTANTS', ...aiRef.map((r) => `  ${r.source}: ${r.hits}`));
    if (refs.length) t.push('', 'TOP REFERRERS', ...refs.map((r) => `  ${r.source}: ${r.hits}`));
  }
  t.push('', `Dashboard: ${opts.dashboardUrl}`, `Generated ${now.toISOString().slice(0, 10)}. Labels come from user agents, which bots can fake.`);

  // ---- html (inline styles, table layout, readable cards)
  const card = (title: string, inner: string) =>
    `<div style="background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:16px 18px;margin:0 0 14px"><div style="font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#6b7280;margin:0 0 10px">${escapeHtml(title)}</div>${inner}</div>`;
  const list = (items: string[][]) =>
    `<table style="width:100%;border-collapse:collapse;font-size:14px">${items
      .map((r) => `<tr>${r.map((c, i) => `<td style="padding:4px 0;${i ? 'text-align:right;color:#374151;white-space:nowrap;padding-left:12px' : 'color:#111827'}">${escapeHtml(c)}</td>`).join('')}</tr>`)
      .join('')}</table>`;

  let body = '';
  if (!total) {
    body = card('This week', '<div style="font-size:14px;color:#374151">No visits were recorded in the last 7 days.</div>');
  } else {
    body += card(
      'This week',
      `<div style="font-size:15px;color:#111827;line-height:1.6"><b>${human}</b> human visits (${escapeHtml(change(human, prevHuman))} vs last week)<br><b>${botPct}%</b> of requests were not human<br><b>${live}</b> live AI agent fetches for a person<br><b>${total}</b> requests in all (${escapeHtml(change(total, prevTotal))})</div>`,
    );
    body += card('By visitor type: this week, last week, change', list(rows.map((r) => [r.label, `${r.n}  ·  ${r.prev}  ·  ${r.delta}`])));
    if (topPosts.length) body += card('Posts', list(topPosts.map(([p, v]) => [p, `${v.total} (${v.human} human)`])));
    if (topBots.length) body += card('Bots and AI agents', list(topBots.map((b) => [`${b.bot} (${CATEGORY_LABEL[b.category] ?? b.category})`, String(b.hits)])));
    if (files.length) body += card('What agents read', list(files.map((f) => [`${f.path} by ${f.bot ?? CATEGORY_LABEL[f.category] ?? f.category}`, String(f.hits)])));
    if (aiRef.length) body += card('Humans from AI assistants', list(aiRef.map((r) => [r.source, String(r.hits)])));
    if (refs.length) body += card('Top referrers', list(refs.map((r) => [r.source, String(r.hits)])));
  }

  const html = `<div style="background:#f3f4f6;padding:24px 12px;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif"><div style="max-width:560px;margin:0 auto"><div style="font-size:20px;font-weight:700;color:#111827;margin:0 0 4px">akaash.app weekly traffic</div><div style="font-size:13px;color:#6b7280;margin:0 0 16px">Last 7 days, ending ${escapeHtml(now.toISOString().slice(0, 10))}</div>${body}<div style="font-size:13px;margin:6px 0 10px"><a href="${escapeHtml(opts.dashboardUrl)}" style="color:#2563eb">Open the dashboard</a></div><div style="font-size:11px;color:#9ca3af">Labels come from user agents, which bots can fake.</div></div></div>`;

  return { subject, html, text: t.join('\n') };
}
