import posthog from 'posthog-js';

/**
 * PostHog for human visitors. Runs once in the browser, before hydration.
 *
 * Consent model (PostHog's native one, so there is no custom consent cookie):
 *  - Before a choice, and after "Reject": nothing is stored on the device. Pageviews are still counted
 *    via cookieless mode (`on_reject`), which needs "Cookieless server hash mode" enabled in the
 *    PostHog project settings, otherwise those events are dropped.
 *  - After "Accept": cookies + localStorage, so returning visitors and sessions work.
 * Everything goes through /ingest (rewritten to PostHog in next.config.ts) so it is first-party.
 *
 * NEXT_PUBLIC_POSTHOG_KEY is a public project key by design. If it is unset, analytics stays off.
 */
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

if (key && typeof window !== 'undefined') {
  posthog.init(key, {
    api_host: '/ingest',
    ui_host: 'https://us.posthog.com',
    defaults: '2025-05-24',
    capture_pageview: 'history_change',
    person_profiles: 'identified_only',
    // /privacy does not mention recordings, and the PostHog project has them enabled, so keep them off here.
    disable_session_recording: true,
    opt_out_capturing_by_default: true,
    cookieless_mode: 'on_reject',
  });
}
