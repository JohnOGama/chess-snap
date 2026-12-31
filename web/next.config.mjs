/** @type {import('next').NextConfig} */
const nextConfig = {
  // The app used to live at /try; keep old links working.
  async redirects() {
    return [{ source: '/try', destination: '/play', permanent: true }];
  },
  async rewrites() {
    const api = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
    return [{ source: '/api/:path*', destination: `${api}/api/:path*` }];
  },
};

export default nextConfig;
