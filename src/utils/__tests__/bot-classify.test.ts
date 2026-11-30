import { describe, expect, it } from 'vitest';
import { classifyUserAgent, isAiReferrer, AI_AND_SEARCH_CRAWLERS } from '../bot-classify';

const CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

describe('classifyUserAgent', () => {
  it.each([
    ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)', 'ai_training', 'GPTBot'],
    ['Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)', 'ai_training', 'ClaudeBot'],
    ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot', 'ai_search', 'OAI-SearchBot'],
    ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ChatGPT-User/1.0; +https://openai.com/bot)', 'ai_user', 'ChatGPT-User'],
    ['Mozilla/5.0 (compatible; Claude-User/1.0; +Claude-User@anthropic.com)', 'ai_user', 'Claude-User'],
    ['Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)', 'ai_search', 'PerplexityBot'],
    ['Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'search', 'Googlebot'],
    ['LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)', 'social', 'LinkedInBot'],
  ])('%s', (ua, category, name) => {
    expect(classifyUserAgent(ua)).toEqual({ category, name });
  });

  it('prefers the Applebot-Extended rule over plain Applebot', () => {
    expect(classifyUserAgent('Mozilla/5.0 (Macintosh) Applebot-Extended/0.1').name).toBe('Applebot-Extended');
    expect(classifyUserAgent('Mozilla/5.0 (Macintosh) Applebot/0.1').category).toBe('search');
  });

  it('flags generic automation as other_bot', () => {
    expect(classifyUserAgent('curl/8.4.0').category).toBe('other_bot');
    expect(classifyUserAgent('python-requests/2.31.0').category).toBe('other_bot');
    expect(classifyUserAgent('').category).toBe('other_bot');
    expect(classifyUserAgent(null).category).toBe('other_bot');
  });

  it('treats a normal browser as human', () => {
    expect(classifyUserAgent(CHROME)).toEqual({ category: 'human', name: null });
  });
});

describe('isAiReferrer', () => {
  it('matches AI assistant hosts and subdomains', () => {
    expect(isAiReferrer('chatgpt.com')).toBe(true);
    expect(isAiReferrer('www.perplexity.ai')).toBe(true);
    expect(isAiReferrer('claude.ai')).toBe(true);
  });
  it('matches utm_source=chatgpt.com', () => {
    expect(isAiReferrer(null, 'chatgpt.com')).toBe(true);
  });
  it('ignores ordinary referrers', () => {
    expect(isAiReferrer('www.linkedin.com')).toBe(false);
    expect(isAiReferrer(null, null)).toBe(false);
  });
});

describe('AI_AND_SEARCH_CRAWLERS', () => {
  it('feeds robots.txt without social preview bots', () => {
    expect(AI_AND_SEARCH_CRAWLERS).toContain('GPTBot');
    expect(AI_AND_SEARCH_CRAWLERS).toContain('Googlebot');
    expect(AI_AND_SEARCH_CRAWLERS).not.toContain('LinkedInBot');
  });
});
