import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'kinopoiskapiunofficial.tech' },
      { protocol: 'https', hostname: 'yandex.net' },
      { protocol: 'https', hostname: '**.yandex.net' },
    ],
  },
};

export default nextConfig;
