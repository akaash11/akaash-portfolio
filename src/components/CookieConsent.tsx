'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import posthog from 'posthog-js';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';

/** Footer "Cookie settings" link fires this to reopen the banner. */
export const OPEN_COOKIE_SETTINGS = 'open-cookie-settings';

/**
 * Consent banner for PostHog. The choice is stored by PostHog itself (get_explicit_consent_status),
 * so there is no separate consent cookie. Reject still counts the visit, but cookielessly.
 * Renders nothing when analytics is not configured (no NEXT_PUBLIC_POSTHOG_KEY).
 */
export default function CookieConsent() {
  const [open, setOpen] = React.useState(false);

  const pathname = usePathname();

  // Ask while no choice is made, except on /privacy: that page is where "Details" leads, and the
  // dialog would cover the very text the visitor came to read.
  React.useEffect(() => {
    if (!posthog.__loaded) return;
    setOpen(posthog.get_explicit_consent_status() === 'pending' && pathname !== '/privacy');
  }, [pathname]);

  // The footer's "Cookie settings" link reopens the dialog on any page, including /privacy.
  React.useEffect(() => {
    const reopen = () => posthog.__loaded && setOpen(true);
    window.addEventListener(OPEN_COOKIE_SETTINGS, reopen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS, reopen);
  }, []);

  const choose = (accept: boolean) => {
    if (accept) posthog.opt_in_capturing();
    else posthog.opt_out_capturing();
    setOpen(false);
  };

  // Centered dialog. Closing by backdrop click or Escape is ignored on purpose: the choice is only
  // recorded through Accept or Reject, otherwise the question would silently go unanswered.
  return (
    <Dialog
      open={open}
      onClose={(_e, reason) => {
        if (reason !== 'backdropClick' && reason !== 'escapeKeyDown') setOpen(false);
      }}
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-body"
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id="cookie-consent-title" sx={{ fontWeight: 700 }}>
        Cookies
      </DialogTitle>
      <DialogContent>
        <Typography id="cookie-consent-body" variant="body2" sx={{ lineHeight: 1.7 }}>
          I use cookies to see which posts get read and where readers come from. Reject and the visit is still
          counted, with nothing stored on your device.{' '}
          <Link href="/privacy" style={{ color: 'inherit', textDecoration: 'underline' }}>
            Details
          </Link>
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button variant="outlined" onClick={() => choose(false)}>
          Reject
        </Button>
        <Button variant="contained" onClick={() => choose(true)} autoFocus>
          Accept
        </Button>
      </DialogActions>
    </Dialog>
  );
}
