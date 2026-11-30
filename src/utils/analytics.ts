import posthog from 'posthog-js';

/**
 * Analytics tracking utility. Sends custom events to PostHog (initialised in
 * src/instrumentation-client.ts, consent handled by CookieConsent). A no-op when PostHog is not
 * configured or on the server, and logs to the console in development.
 */

interface AnalyticsEvent {
  eventName: string;
  payload?: Record<string, unknown>;
  timestamp?: string;
}

export function track(eventName: string, payload?: Record<string, unknown>): void {
  const event: AnalyticsEvent = {
    eventName,
    payload,
    timestamp: new Date().toISOString(),
  };

  // Development: Log to console
  if (process.env.NODE_ENV === 'development') {
    console.log('[Analytics]', event);
  }

  if (typeof window !== 'undefined' && posthog.__loaded) {
    posthog.capture(eventName, payload);
  }

  // Other providers, if ever needed:
  
  // Plausible:
  // if (window.plausible) {
  //   window.plausible(eventName, { props: payload });
  // }

  // Umami:
  // if (window.umami) {
  //   window.umami.track(eventName, payload);
  // }

  // GA4:
  // if (window.gtag) {
  //   window.gtag('event', eventName, payload);
  // }

  // Custom API endpoint:
  // fetch('/api/analytics', {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/json' },
  //   body: JSON.stringify(event),
  // });
}

// Common events helper functions
export const analytics = {
  trackProjectClick: (projectName: string, linkType: 'live' | 'github' | 'devpost') => {
    track('project_link_click', { projectName, linkType });
  },

  trackResumeClick: (location: string) => {
    track('resume_click', { location });
  },

  trackContactSubmit: (success: boolean) => {
    track('contact_submit', { success });
  },

  trackSectionView: (sectionName: string) => {
    track('section_view', { sectionName });
  },
};
