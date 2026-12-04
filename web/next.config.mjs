import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The repo root also has a lockfile; pin tracing to web/ so Next does not warn
  // or trace the wrong tree.
  outputFileTracingRoot: here,
  experimental: {
    serverActions: {
      // The public host is getajira.online; Traefik forwards the sslip.io host.
      // Without both, Next aborts every Server Action (login, logout, onboarding).
      allowedOrigins: [
        'marketlens.getajira.online',
        'marketlens.178.18.246.145.sslip.io',
      ],
    },
  },
};

export default nextConfig;
