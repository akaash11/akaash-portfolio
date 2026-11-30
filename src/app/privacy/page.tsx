import type { Metadata } from 'next';
import Link from 'next/link';
import { Box, Container, Typography } from '@mui/material';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: `Privacy | ${siteConfig.author.name}`,
  description: 'What this site measures, what it stores on your device, and how to opt out.',
  alternates: { canonical: `${siteConfig.url}/privacy` },
};

const sections: { heading: string; body: string[] }[] = [
  {
    heading: 'What I measure, and why',
    body: [
      'I want to know which posts and pages get read, how far people scroll, and where readers come from. I also want to know when AI crawlers and assistants fetch the site. That is all this data is used for. I do not sell it, and I do not build ad profiles.',
    ],
  },
  {
    heading: 'Product analytics (PostHog)',
    body: [
      'If you click Accept, PostHog sets cookies and uses local storage on your device. That lets me recognise a returning visitor and group page views into sessions.',
      'If you click Reject, or have not chosen yet, nothing is stored on your device. The visit is still counted as an anonymous page view, using a privacy-preserving hash computed on PostHog\'s servers. Requests go through this site\'s own /ingest path.',
      'You can change your mind any time with "Cookie settings" in the footer.',
    ],
  },
  {
    heading: 'Page views (Vercel)',
    body: ['Vercel Web Analytics and Speed Insights count page views and page speed without cookies and without following you across sites.'],
  },
  {
    heading: 'Server request log',
    body: [
      'Each page request to this site, from people and from bots, is logged by the server: the page path, the visitor\'s user agent, the referring site, the country, and a one-way hash of the IP address that changes every day. The raw IP address is not stored, and the hash cannot be used to follow you from one day to the next. This is how I tell human readers from crawlers and AI agents. Rows are kept for 180 days.',
    ],
  },
  {
    heading: 'Contact form',
    body: ['If you write to me through the contact form, I get your name, email and message by email, and use them only to reply.'],
  },
  {
    heading: 'Questions',
    body: ['Use the contact page. I will answer, and delete anything that is mine to delete.'],
  },
];

export default function PrivacyPage() {
  return (
    <>
      <Navbar />
      <Box component="main" sx={{ pt: { xs: 12, md: 14 }, pb: 8 }}>
        <Container maxWidth={false} sx={{ maxWidth: 760 }}>
          <Typography component="p" variant="body2" sx={{ mb: 2 }}>
            <Link href="/" style={{ color: 'inherit' }}>
              &larr; Back to home
            </Link>
          </Typography>
          <Typography variant="h1" sx={{ fontWeight: 700, fontSize: { xs: '1.9rem', md: '2.6rem' }, mb: 1 }}>
            Privacy
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 4 }}>
            Last updated November 2026
          </Typography>
          {sections.map((s) => (
            <Box key={s.heading} sx={{ mb: 4 }}>
              <Typography variant="h5" component="h2" sx={{ fontWeight: 600, mb: 1.5 }}>
                {s.heading}
              </Typography>
              {s.body.map((p, i) => (
                <Typography key={i} component="p" sx={{ mb: 1.5, lineHeight: 1.75 }}>
                  {p}
                </Typography>
              ))}
            </Box>
          ))}
        </Container>
      </Box>
      <Footer />
    </>
  );
}
