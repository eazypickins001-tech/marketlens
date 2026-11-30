import type { Metadata, Viewport } from 'next';
import { Raleway } from 'next/font/google';

import './globals.css';
import { FloatingActions } from './floating-actions';
import { ServiceWorkerRegister } from './service-worker-register';

const raleway = Raleway({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-raleway',
});

export const metadata: Metadata = {
  title: 'MarketLens',
  description:
    'Competitive intelligence for e-commerce: what your market ranks for, what it charges, and what changed this week.',
  applicationName: 'MarketLens',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  appleWebApp: {
    capable: true,
    title: 'MarketLens',
    statusBarStyle: 'black-translucent',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ecebe1' },
    { media: '(prefers-color-scheme: dark)', color: '#070b18' },
  ],
};

/** Applied before paint. Dark is the brand default when nothing is stored. */
const THEME_SCRIPT = `try{var t=localStorage.getItem('ml-theme');document.documentElement.dataset.theme=(t==='light'?'light':'dark')}catch(e){document.documentElement.dataset.theme='dark'}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={raleway.variable} data-theme="dark">
      <body className="min-h-full antialiased">
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <div className="pb-24">{children}</div>
        <FloatingActions />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
