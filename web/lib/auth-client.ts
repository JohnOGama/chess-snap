import { polarClient } from '@polar-sh/better-auth/client';
import { magicLinkClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

/** Talks to Better Auth at /api/auth on this site (proxied to the API). */
export const authClient = createAuthClient({ plugins: [magicLinkClient(), polarClient()] });
