import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MarketLens',
    short_name: 'MarketLens',
    description:
      'Competitive intelligence for e-commerce: what your market ranks for, what it charges, and what changed this week.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#070b18',
    theme_color: '#070b18',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Confirm matches', short_name: 'Confirm', url: '/confirm' },
      { name: 'PriceLens', short_name: 'PriceLens', url: '/onboarding' },
      { name: 'Billing', short_name: 'Billing', url: '/billing' },
    ],
  };
}
