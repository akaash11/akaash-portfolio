/**
 * User-agent classification for server-side request logging (src/proxy.ts).
 *
 * Crawlers and LLM agents do not run JavaScript, so client analytics never sees them. This list is
 * the single source for both the classifier and robots.txt, so the two cannot drift.
 *
 * Caveat: a user agent is a claim, not proof. Rows are labelled by what the request said it was.
 */

export type TrafficCategory =
  | 'ai_training' // collects pages to train models
  | 'ai_search' // builds an AI search index
  | 'ai_user' // fetches a page live because a person asked an assistant
  | 'search' // classic search engines
  | 'social' // link-preview fetchers (the post was shared somewhere)
  | 'other_bot' // anything else that looks automated
  | 'human';

interface BotRule {
  /** Matched case-insensitively against the user agent. */
  match: string;
  name: string;
  category: Exclude<TrafficCategory, 'other_bot' | 'human'>;
}

// Order matters: the first match wins, so specific names come before generic ones
// (Applebot-Extended before Applebot, Claude-User before ClaudeBot is not needed, they differ).
export const BOT_RULES: BotRule[] = [
  // AI training
  { match: 'gptbot', name: 'GPTBot', category: 'ai_training' },
  { match: 'claudebot', name: 'ClaudeBot', category: 'ai_training' },
  { match: 'anthropic-ai', name: 'anthropic-ai', category: 'ai_training' },
  { match: 'ccbot', name: 'CCBot', category: 'ai_training' },
  { match: 'google-extended', name: 'Google-Extended', category: 'ai_training' },
  { match: 'applebot-extended', name: 'Applebot-Extended', category: 'ai_training' },
  { match: 'bytespider', name: 'Bytespider', category: 'ai_training' },
  { match: 'meta-externalagent', name: 'Meta-ExternalAgent', category: 'ai_training' },
  { match: 'amazonbot', name: 'Amazonbot', category: 'ai_training' },
  { match: 'cohere-ai', name: 'cohere-ai', category: 'ai_training' },
  { match: 'diffbot', name: 'Diffbot', category: 'ai_training' },
  // AI search indexes
  { match: 'oai-searchbot', name: 'OAI-SearchBot', category: 'ai_search' },
  { match: 'claude-searchbot', name: 'Claude-SearchBot', category: 'ai_search' },
  { match: 'perplexitybot', name: 'PerplexityBot', category: 'ai_search' },
  { match: 'youbot', name: 'YouBot', category: 'ai_search' },
  { match: 'duckassistbot', name: 'DuckAssistBot', category: 'ai_search' },
  // Live agents acting for a person
  { match: 'chatgpt-user', name: 'ChatGPT-User', category: 'ai_user' },
  { match: 'claude-user', name: 'Claude-User', category: 'ai_user' },
  { match: 'perplexity-user', name: 'Perplexity-User', category: 'ai_user' },
  { match: 'mistralai-user', name: 'MistralAI-User', category: 'ai_user' },
  { match: 'google-agent', name: 'Google-Agent', category: 'ai_user' },
  // Classic search
  { match: 'googlebot', name: 'Googlebot', category: 'search' },
  { match: 'bingbot', name: 'Bingbot', category: 'search' },
  { match: 'applebot', name: 'Applebot', category: 'search' },
  { match: 'duckduckbot', name: 'DuckDuckBot', category: 'search' },
  { match: 'yandexbot', name: 'YandexBot', category: 'search' },
  { match: 'baiduspider', name: 'Baiduspider', category: 'search' },
  // Link previews
  { match: 'linkedinbot', name: 'LinkedInBot', category: 'social' },
  { match: 'twitterbot', name: 'Twitterbot', category: 'social' },
  { match: 'facebookexternalhit', name: 'facebookexternalhit', category: 'social' },
  { match: 'slackbot', name: 'Slackbot', category: 'social' },
  { match: 'discordbot', name: 'Discordbot', category: 'social' },
  { match: 'whatsapp', name: 'WhatsApp', category: 'social' },
  { match: 'telegrambot', name: 'TelegramBot', category: 'social' },
];

const GENERIC_BOT = /bot\b|crawl|spider|scrape|curl\/|wget|python-requests|python-urllib|httpx|axios|node-fetch|go-http-client|okhttp|headless|puppeteer|playwright|lighthouse|monitor|uptime/i;

export interface Classification {
  category: TrafficCategory;
  /** Canonical bot name, or null for humans and unnamed bots. */
  name: string | null;
}

export function classifyUserAgent(userAgent: string | null | undefined): Classification {
  const ua = (userAgent ?? '').trim();
  // No user agent at all is not a browser.
  if (!ua) return { category: 'other_bot', name: null };

  const lower = ua.toLowerCase();
  for (const rule of BOT_RULES) {
    if (lower.includes(rule.match)) return { category: rule.category, name: rule.name };
  }
  if (GENERIC_BOT.test(ua)) return { category: 'other_bot', name: null };
  return { category: 'human', name: null };
}

/** AI crawler names for robots.txt: every AI category plus the search engines we want indexing us. */
export const AI_AND_SEARCH_CRAWLERS: string[] = BOT_RULES.filter((r) =>
  ['ai_training', 'ai_search', 'ai_user', 'search'].includes(r.category),
).map((r) => r.name);

/** Hostnames that mean "a person clicked through from an AI assistant". */
const AI_REFERRER_HOSTS = [
  'chatgpt.com',
  'chat.openai.com',
  'perplexity.ai',
  'claude.ai',
  'gemini.google.com',
  'copilot.microsoft.com',
  'you.com',
  'phind.com',
  'kagi.com',
];

export function isAiReferrer(referrerHost: string | null | undefined, utmSource?: string | null): boolean {
  const host = (referrerHost ?? '').toLowerCase();
  if (host && AI_REFERRER_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return true;
  const utm = (utmSource ?? '').toLowerCase();
  return !!utm && AI_REFERRER_HOSTS.some((h) => utm === h || utm === h.split('.')[0]);
}
