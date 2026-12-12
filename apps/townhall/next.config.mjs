/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  transpilePackages: ['@legitblock/legitblock-utils', '@townhall/forum-core', '@townhall/types']
};

export default nextConfig;
