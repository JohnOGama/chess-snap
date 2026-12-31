import { checkout, polar, portal, webhooks } from '@polar-sh/better-auth';
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { magicLink } from 'better-auth/plugins';
import { onOrderChanged, onStateChanged, polarClient } from '../account/pro.js';
import { migrate, pool } from '../db.js';
import { sendMagicLink } from './email.js';

const env = process.env;
const site = env.WEB_ORIGIN ?? 'http://localhost:3000';

/** Absolute: a relative URL would resolve against the API's host behind the Next proxy. */
export const successUrl = `${site}/account?checkout=success`;

const plugins: BetterAuthOptions['plugins'] = [
  magicLink({ sendMagicLink: ({ email, url }) => sendMagicLink(email, url) }),
];

if (polarClient) {
  plugins.push(
    polar({
      client: polarClient,
      createCustomerOnSignUp: true,
      use: [
        checkout({
          products: [
            // One-time ₱99 unlock; there is no subscription any more.
            { productId: env.POLAR_PRODUCT_LIFETIME_ID!, slug: 'unlock' },
          ],
          successUrl,
          authenticatedUsersOnly: true,
        }),
        portal({ returnUrl: `${site}/account` }),
        webhooks({
          secret: env.POLAR_WEBHOOK_SECRET!,
          onCustomerStateChanged: onStateChanged,
          onOrderPaid: onOrderChanged,
          onOrderRefunded: onOrderChanged,
        }),
      ],
    }),
  );
}

const options = {
  database: pool,
  baseURL: env.BETTER_AUTH_URL,
  basePath: '/api/auth',
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [site],
  socialProviders:
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
      : {},
  plugins,
} satisfies BetterAuthOptions;

export const auth = betterAuth(options);

/** Creates or updates Better Auth's tables, then ours. Runs on every boot. */
export async function setupDatabase(): Promise<void> {
  const { runMigrations } = await getMigrations(options);
  await runMigrations();
  await migrate();
}
