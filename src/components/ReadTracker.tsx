'use client';

import * as React from 'react';
import { track } from '@/utils/analytics';

const MILESTONES = [25, 50, 75, 100];

/**
 * Invisible. On a post page it reports how far people read (25/50/75/100% of the article body)
 * and how long the tab was actually visible, so "viewed" can be told apart from "read".
 * Pass the id of the element that wraps the article text.
 */
export default function ReadTracker({ slug, tags, targetId }: { slug: string; tags: string[]; targetId: string }) {
  React.useEffect(() => {
    const el = document.getElementById(targetId);
    if (!el) return;

    const reached = new Set<number>();
    let visibleMs = 0;
    let visibleSince = document.visibilityState === 'visible' ? Date.now() : 0;
    let sent = false;

    const onScroll = () => {
      const rect = el.getBoundingClientRect();
      const total = rect.height - window.innerHeight * 0.5;
      if (total <= 0) return;
      const pct = Math.min(100, Math.max(0, ((window.innerHeight * 0.5 - rect.top) / total) * 100));
      for (const m of MILESTONES) {
        if (pct >= m && !reached.has(m)) {
          reached.add(m);
          track('post_read_progress', { slug, tags, percent: m });
        }
      }
    };

    const flushTime = () => {
      if (visibleSince) {
        visibleMs += Date.now() - visibleSince;
        visibleSince = 0;
      }
      if (!sent && visibleMs > 3000) {
        sent = true;
        track('post_read_time', { slug, tags, seconds: Math.round(visibleMs / 1000), max_percent: Math.max(0, ...reached) });
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushTime();
      else {
        visibleSince = Date.now();
        sent = false; // report again with the larger total if they come back
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushTime);
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushTime);
      flushTime();
    };
  }, [slug, tags, targetId]);

  return null;
}
