const path = require('node:path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    '@aiopsxpert/api-client',
    '@aiopsxpert/api-contracts',
    '@aiopsxpert/domain',
    '@aiopsxpert/ui',
    'lucide-react'
  ],
  experimental: {
    externalDir: true
  }
};

module.exports = nextConfig;
