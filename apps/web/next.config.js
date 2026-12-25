const path = require('node:path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // Required in this monorepo. Dependencies are hoisted to the workspace root,
  // so without a trace root Next only walks apps/web, finds no node_modules
  // there, and emits a standalone bundle containing server.js and NO
  // dependencies at all. The build succeeds and the image starts with
  // "Cannot find module 'next'".
  //
  // Pointing the trace root at the workspace root lets it follow the hoisted
  // packages. Note this changes the standalone LAYOUT -- output is nested as
  // standalone/apps/web/server.js with node_modules at standalone/ -- so
  // Dockerfile.web copies and invokes it accordingly.
  outputFileTracingRoot: path.join(__dirname, '../../'),
  reactStrictMode: true,
  transpilePackages: [
    '@aiopsxpert/api-client',
    '@aiopsxpert/api-contracts',
    '@aiopsxpert/domain',
    '@aiopsxpert/ui',
    'lucide-react'
  ],
  // `npm run lint` checks these files with the repository's suppressions, which the build does not read.
  eslint: { ignoreDuringBuilds: true },
  experimental: {
    externalDir: true
  },
};

module.exports = nextConfig;
