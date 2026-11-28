import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The repo root also has a lockfile; pin tracing to web/ so Next does not warn
  // or trace the wrong tree.
  outputFileTracingRoot: here,
};

export default nextConfig;
