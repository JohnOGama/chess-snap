/**
 * Where /api/* is forwarded: the API's base URL, read when `next build` runs (rewrites are fixed at
 * build time). API_URL is the documented name; NEXT_PUBLIC_API_URL is accepted too. Never call the
 * API from browser code: the forwarding is what keeps the sign-in cookies first-party.
 * Stray quotes, spaces and a trailing slash are dropped; a value with no http:// or https:// stops
 * the build with a sentence saying so, instead of Next.js's "Invalid rewrite found".
 */
const raw = (process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001').trim();
const api = raw.replace(/^(['"])(.*)\1$/, '$2').trim().replace(/\/+$/, '');
if (!/^https?:\/\/[^/]/.test(api)) {
  throw new Error(
    `API_URL must be the API's address with http:// or https://, for example https://api.example.com (got "${api}").`,
  );
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The app used to live at /try; keep old links working.
  async redirects() {
    return [{ source: '/try', destination: '/play', permanent: true }];
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${api}/api/:path*` }];
  },
};

export default nextConfig;
